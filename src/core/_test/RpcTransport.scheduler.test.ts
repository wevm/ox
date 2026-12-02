import { fc } from '@fast-check/vitest'
import { RpcTransport } from 'ox'
import { describe, expect, test, vi } from 'vp/test'

/**
 * Concurrent `request` calls under many promise interleavings, chosen by
 * fast-check's scheduler, against the hostile node of the TLA+ model
 * `proofs/tla/RpcTransportHttp.tla`: per call the node may answer, fail, or
 * never answer the fetch and the body read, honour the abort signal or
 * ignore it, and send any status and body, including a well-formed response
 * carrying another call's id or `null`. Timers are scheduled tasks too, so a
 * timeout can land anywhere in the interleaving. Checks the model's
 * properties on the real transport: every call settles exactly once, resolves
 * only with its own exchange's result and id, and otherwise rejects with the
 * error the node's behaviour calls for.
 */

type Body =
  | { shape: 'empty' }
  | { shape: 'malformed' }
  | { shape: 'notRpc' }
  | { id: 'null' | 'other' | 'own'; kind: 'error' | 'result'; shape: 'rpc' }
type Timer = { fn: () => void; state: 'armed' | 'cleared' | 'fired' }

// Delay that marks the transport's own timer, so other timers stay real.
const timeout = 987_654

const call = fc.record({
  body: fc.oneof(
    fc.constantFrom<Body>(
      { shape: 'empty' },
      { shape: 'malformed' },
      { shape: 'notRpc' },
    ),
    fc.record({
      id: fc.constantFrom('null', 'other', 'own'),
      kind: fc.constantFrom('error', 'result'),
      shape: fc.constant('rpc'),
    }) as fc.Arbitrary<Body>,
  ),
  fetch: fc.constantFrom('never', 'reject', 'resolve'),
  honorsAbort: fc.boolean(),
  // `undefined`: the transport's counter. A number: a caller-built request.
  id: fc.option(fc.integer({ max: 2, min: 0 }), { nil: undefined }),
  status: fc.constantFrom(200, 500),
  text: fc.constantFrom('never', 'reject', 'resolve'),
  transport: fc.constantFrom(0, 1),
})

function drain() {
  return new Promise((resolve) => setImmediate(resolve))
}

function abortError() {
  return new DOMException('This operation was aborted', 'AbortError')
}

describe('fromHttp', () => {
  test('concurrent requests settle once with their own response', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        fc.array(call, { maxLength: 4, minLength: 1 }),
        async (s, calls) => {
          const timers: Timer[] = []
          const { clearTimeout, setTimeout } = globalThis
          const setSpy = vi
            .spyOn(globalThis, 'setTimeout')
            .mockImplementation(((fn: () => void, ms?: number) => {
              if (ms !== timeout) return setTimeout(fn, ms)
              const timer: Timer = { fn, state: 'armed' }
              timers.push(timer)
              void s
                .schedule(Promise.resolve(), `timer ${timers.length - 1}`)
                .then(() => {
                  if (timer.state !== 'armed') return
                  timer.state = 'fired'
                  fn()
                })
              return timer
            }) as never)
          const clearSpy = vi
            .spyOn(globalThis, 'clearTimeout')
            .mockImplementation(((handle: unknown) => {
              const timer = timers.find((t) => t === handle)
              if (!timer) return clearTimeout(handle as never)
              if (timer.state === 'armed') timer.state = 'cleared'
            }) as never)

          const sent: number[] = []
          // The id in call k's response body: its own, another call's (or
          // one nobody sent), or `null`.
          const responseId = (k: number) => {
            const { body } = calls[k]!
            if (body.shape !== 'rpc') return undefined
            if (body.id === 'null') return null
            if (body.id === 'own') return sent[k]!
            return sent.find((_, j) => j !== k) ?? sent[k]! + 100
          }
          const fetchFn = (_url: unknown, init: RequestInit) => {
            const k = sent.length
            const { body, fetch, honorsAbort, status, text } = calls[k]!
            const { signal } = init
            sent.push(JSON.parse(init.body as string).id)
            const toText = () => {
              if (body.shape === 'empty') return ''
              if (body.shape === 'malformed') return 'bad'
              if (body.shape === 'notRpc') return '{}'
              const id = responseId(k)
              return JSON.stringify(
                body.kind === 'error'
                  ? {
                      error: { code: -32603, message: `${k}` },
                      id,
                      jsonrpc: '2.0',
                    }
                  : { id, jsonrpc: '2.0', result: `result ${k}` },
              )
            }
            return new Promise<Response>((resolve, reject) => {
              if (honorsAbort)
                signal?.addEventListener('abort', () => reject(abortError()))
              if (fetch === 'never') return
              void s.schedule(Promise.resolve(), `fetch ${k}`).then(() => {
                if (fetch === 'reject')
                  return reject(new TypeError('fetch failed'))
                resolve({
                  ok: status === 200,
                  status,
                  statusText: status === 200 ? 'OK' : 'Internal Server Error',
                  text: () =>
                    new Promise<string>((resolve, reject) => {
                      if (honorsAbort) {
                        if (signal?.aborted) return reject(abortError())
                        signal?.addEventListener('abort', () =>
                          reject(abortError()),
                        )
                      }
                      if (text === 'never') return
                      void s
                        .schedule(Promise.resolve(), `text ${k}`)
                        .then(() =>
                          text === 'reject'
                            ? reject(new TypeError('terminated'))
                            : resolve(toText()),
                        )
                    }),
                } as Response)
              })
            })
          }

          const transports = [0, 1].map(() =>
            RpcTransport.fromHttp('https://example.com', {
              fetchFn: fetchFn as never,
              timeout,
            }),
          )
          const outcomes = calls.map(() => ({
            callbacks: 0,
            result: undefined as
              | { error: Error }
              | { value: unknown }
              | undefined,
          }))
          try {
            for (const [k, { id, transport }] of calls.entries())
              transports[transport]!.request(
                id === undefined
                  ? { method: 'eth_blockNumber' }
                  : ({
                      id,
                      jsonrpc: '2.0',
                      method: 'eth_blockNumber',
                    } as never),
              ).then(
                (value) => {
                  outcomes[k]!.callbacks++
                  outcomes[k]!.result = { value }
                },
                (error) => {
                  outcomes[k]!.callbacks++
                  outcomes[k]!.result = { error }
                },
              )
            do {
              await drain()
              await s.waitAll()
              await drain()
            } while (s.count() > 0)
          } finally {
            setSpy.mockRestore()
            clearSpy.mockRestore()
          }

          for (const [k, c] of calls.entries()) {
            // The id each call sent: its own, or the next one of its
            // transport's counter.
            const counted = calls
              .slice(0, k)
              .filter((x) => x.transport === c.transport && x.id === undefined)
            expect(sent[k]).toBe(c.id ?? counted.length)

            const expected = (() => {
              if (timers[k]!.state === 'fired') return 'Promise.TimeoutError'
              if (c.fetch === 'reject' || c.text === 'reject')
                return 'TypeError'
              if (c.body.shape === 'empty' || c.body.shape === 'malformed')
                return c.status === 200
                  ? 'RpcTransport.MalformedResponseError'
                  : 'RpcTransport.HttpError'
              if (c.status !== 200) return 'RpcTransport.HttpError'
              if (c.body.shape === 'notRpc') return 'RpcResponse.ParseError'
              const id = responseId(k)
              if (id !== sent[k] && !(id === null && c.body.kind === 'error'))
                return 'RpcTransport.ResponseIdMismatchError'
              if (c.body.kind === 'error') return 'RpcResponse.InternalError'
              return `result ${k}`
            })()
            const { callbacks, result } = outcomes[k]!
            expect({
              callbacks,
              outcome:
                result &&
                ('value' in result ? result.value : result.error.name),
            }).toEqual({ callbacks: 1, outcome: expected })
          }
        },
      ),
      { numRuns: 300 },
    )
  })
})
