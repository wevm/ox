import { readFileSync } from 'node:fs'
import { RpcTransport } from 'ox'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vp/test'

/**
 * Replays behaviours of the TLA+ model `proofs/tla/RpcTransportHttp.tla`
 * against the real `RpcTransport.fromHttp`. TLC simulated them
 * (`proofs/tla/gen-traces.sh`); each holds the order of macrotask events
 * (calls, network events, timer firings) and the model's outcome per call.
 * The test drives a fake `fetchFn` and fake timers in that order, drains the
 * microtask queue after every event as the event loop does, and checks the
 * real outcome, the number of handler calls, the id sent, and whether the
 * timer is still armed against the model.
 */

type Body = { id: number; kind: string; shape: string }
type Event = { body?: Body; ev: string; r: string; status?: number }
type Request = {
  armed: boolean
  callbacks: number
  id: number
  outcome: string
  r: string
  resultId: number
  source: number
  transport: string
}
type Trace = {
  config: string
  events: readonly Event[]
  requests: readonly Request[]
  timeout: boolean
}
type Timer = { fn: () => void; state: 'armed' | 'cleared' | 'fired' }
type Exchange = {
  body: { id: number }
  callbacks: number
  fetch: Deferred<Response>
  result?: { error: unknown } | { value: unknown } | undefined
  signal: AbortSignal | null | undefined
  text?: Deferred<string> | undefined
  timer?: Timer | undefined
}
type Deferred<value> = {
  promise: Promise<value>
  reject: (error: unknown) => void
  resolve: (value: value) => void
}

const all: readonly Trace[] = JSON.parse(
  readFileSync(
    new URL(
      '../../../test/vectors/tla/rpc-transport-traces.json',
      import.meta.url,
    ),
    'utf8',
  ),
)
const counter = -1
const nullId = -2
// Delay that marks the transport's own timer, so other timers stay real.
const timeout = 987_654

const classes: Record<string, string> = {
  'Promise.TimeoutError': 'Timeout',
  'RpcResponse.InternalError': 'Rpc',
  'RpcResponse.ParseError': 'Parse',
  'RpcTransport.HttpError': 'Http',
  'RpcTransport.MalformedResponseError': 'Malformed',
  'RpcTransport.ResponseIdMismatchError': 'IdMismatch',
  TypeError: 'Network',
}

let timers: Timer[] = []

beforeEach(() => {
  const { clearTimeout, setTimeout } = globalThis
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((
    fn: () => void,
    ms?: number,
  ) => {
    if (ms !== timeout) return setTimeout(fn, ms)
    const timer: Timer = { fn, state: 'armed' }
    timers.push(timer)
    return timer
  }) as never)
  vi.spyOn(globalThis, 'clearTimeout').mockImplementation(((
    handle: unknown,
  ) => {
    const timer = timers.find((t) => t === handle)
    if (!timer) return clearTimeout(handle as never)
    if (timer.state === 'armed') timer.state = 'cleared'
  }) as never)
})

afterEach(() => {
  vi.restoreAllMocks()
  timers = []
})

function deferred<value>(): Deferred<value> {
  let resolve!: (value: value) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<value>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, reject, resolve }
}

function drain() {
  return new Promise((resolve) => setImmediate(resolve))
}

function toText(body: Body, r: string) {
  if (body.shape === 'empty') return ''
  if (body.shape === 'malformed') return 'bad'
  if (body.shape === 'notRpc') return '{}'
  const id = body.id === nullId ? null : body.id
  return JSON.stringify(
    body.kind === 'error'
      ? { error: { code: -32603, message: r }, id, jsonrpc: '2.0' }
      : { id, jsonrpc: '2.0', result: r },
  )
}

async function replay(trace: Trace) {
  const exchanges = new Map<string, Exchange>()
  let current: Exchange | undefined
  const fetchFn = (_url: unknown, init: RequestInit) => {
    current = {
      body: JSON.parse(init.body as string),
      callbacks: 0,
      fetch: deferred<Response>(),
      signal: init.signal,
    }
    return current.fetch.promise
  }
  const transports = new Map<string, RpcTransport.Http>()
  const mismatches: string[] = []

  for (const { body, ev, r, status } of trace.events) {
    const request = trace.requests.find((x) => x.r === r)!
    if (ev === 'call') {
      if (!transports.has(request.transport))
        transports.set(
          request.transport,
          RpcTransport.fromHttp('https://example.com', {
            fetchFn: fetchFn as never,
            timeout: trace.timeout ? timeout : 0,
          }),
        )
      const transport = transports.get(request.transport)!
      const armed = timers.length
      const promise = transport.request(
        request.source === counter
          ? { method: 'eth_blockNumber' }
          : // A caller-built request: `create` forwards it with its own id.
            ({
              id: request.source,
              jsonrpc: '2.0',
              method: 'eth_blockNumber',
            } as never),
      )
      // `request` reaches `setTimeout` and `fetchFn` synchronously.
      const exchange = current!
      exchange.timer = timers[armed]
      exchanges.set(r, exchange)
      promise.then(
        (value) => {
          exchange.callbacks++
          exchange.result = { value }
        },
        (error) => {
          exchange.callbacks++
          exchange.result = { error }
        },
      )
      if (exchange.body.id !== request.id)
        mismatches.push(
          `${r}: sent id ${exchange.body.id}, model ${request.id}`,
        )
    } else {
      const exchange = exchanges.get(r)!
      if (ev === 'fetchResolve') {
        exchange.text = deferred<string>()
        const text = exchange.text.promise
        exchange.fetch.resolve({
          ok: status === 200,
          status: status!,
          statusText: status === 200 ? 'OK' : 'Internal Server Error',
          text: () => text,
        } as Response)
      } else if (ev === 'fetchReject')
        exchange.fetch.reject(new TypeError('fetch failed'))
      else if (ev === 'textResolve') exchange.text!.resolve(toText(body!, r))
      else if (ev === 'textReject')
        exchange.text!.reject(new TypeError('terminated'))
      else if (ev === 'fetchAbort' || ev === 'textAbort') {
        if (!exchange.signal?.aborted)
          mismatches.push(`${r}: ${ev} but the signal is not aborted`)
        const error = new DOMException(
          'This operation was aborted',
          'AbortError',
        )
        if (ev === 'fetchAbort') exchange.fetch.reject(error)
        else exchange.text!.reject(error)
      } else if (ev === 'timer') {
        if (exchange.timer?.state !== 'armed')
          mismatches.push(`${r}: timer fires but is ${exchange.timer?.state}`)
        else {
          exchange.timer.state = 'fired'
          exchange.timer.fn()
        }
      }
    }
    await drain()
  }

  for (const request of trace.requests) {
    const { callbacks, result, timer } = exchanges.get(request.r)!
    const outcome = (() => {
      if (!result) return 'pending'
      if ('value' in result)
        return result.value === request.r ? 'ok' : `value ${result.value}`
      const { name } = result.error as Error
      return classes[name] ?? name
    })()
    const real = { armed: timer?.state === 'armed', callbacks, outcome }
    const model = {
      armed: request.armed,
      callbacks: request.callbacks,
      outcome: request.outcome,
    }
    if (JSON.stringify(real) !== JSON.stringify(model))
      mismatches.push(
        `${request.r}: real ${JSON.stringify(real)}, model ${JSON.stringify(model)}`,
      )
  }
  return mismatches
}

describe('fromHttp', () => {
  test(`matches the TLA+ model on ${all.length} traces`, async () => {
    const failures: string[] = []
    for (const [index, trace] of all.entries())
      for (const mismatch of await replay(trace))
        failures.push(`trace ${index} (${trace.config}): ${mismatch}`)
    expect(failures).toEqual([])
  })
})
