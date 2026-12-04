import * as fs from 'node:fs'
import { Bytes, Engine, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as WasmLeanSphincs from '../../wasm/LeanSphincs.js'

/**
 * Two sources, both EIP-8504's leanSPHINCS (EthLib `c4474ed`):
 *
 * - `test/vectors/lean/lean-sphincs.json`, computed by `lake exe vectors` with
 *   the EthLib Lean specification vendored in `proofs/lean/vendor/ethlib`: the
 *   public keys of 4 seeds, and 3 signatures with EthLib's verdict on each
 *   with one bit flipped per region, in the payload and in the public key, and
 *   at the wrong length.
 * - `test/vectors/lean-sphincs/`, EthLib's own test cases, vendored verbatim:
 *   4 `key_gen`, 5 `sign` and 26 `verify`. The known-answer cases come from an
 *   independent implementation (leanVM's `lean_sphincs` crate).
 *
 * A `null` output is EthLib's rejection of an input of the wrong length:
 * `getPublicKey` and `sign` throw, and `verify` returns `false`.
 *
 * Every vector runs twice: on the default TypeScript implementation, and with
 * the `ox/wasm` C engine installed.
 */

type Case = {
  field?: 'payload' | 'publicKey' | 'signature' | undefined
  mask?: number | undefined
  name: string
  offset?: number | undefined
  signatureLength?: number | undefined
  valid: boolean | null
}

type Vector =
  | { privateKey: Hex.Hex; publicKey: Hex.Hex; type: 'key_gen' }
  | {
      cases: readonly Case[]
      payload: Hex.Hex
      privateKey: Hex.Hex
      publicKey: Hex.Hex
      signature: Hex.Hex
      type: 'sign'
    }

/** Key generation and signing take seconds each; a loaded CI runner needs more than the default. */
const timeout = 60_000

const root = new URL('../../../test/vectors/', import.meta.url)

const vectors = JSON.parse(
  fs.readFileSync(new URL('lean/lean-sphincs.json', root), 'utf8'),
) as readonly Vector[]

/** The `input` fields and `output` of one EthLib `data.yaml`. */
function ethlib(kind: 'key_gen' | 'sign' | 'verify') {
  const dir = new URL(`lean-sphincs/${kind}/`, root)
  return fs
    .readdirSync(dir)
    .filter((name) => !name.endsWith('.md'))
    .sort()
    .map((name) => {
      const text = fs.readFileSync(new URL(`${name}/data.yaml`, dir), 'utf8')
      const field = (key: string) =>
        text.match(
          new RegExp(`^  ${key}: '(0x[0-9a-f]*)'$`, 'm'),
        )?.[1] as Hex.Hex
      const output = text.match(/^output: '?([^'\n]*)'?$/m)![1]!
      return { field, name, output }
    })
}

function flip(hex: Hex.Hex, offset: number, mask: number) {
  const bytes = Bytes.fromHex(hex)
  bytes[offset]! ^= mask
  return Hex.fromBytes(bytes)
}

/** The engines every vector runs on: `undefined` is Ox's default. */
const engines = {
  default: undefined,
  wasm: { LeanSphincs: await WasmLeanSphincs.engine() },
} as const

for (const [name, engine] of Object.entries(engines)) {
  /** Runs `fn` with the engine installed. */
  const run = <result>(fn: () => result) =>
    engine ? Engine.with(engine, fn) : fn()

  describe(`${name}: lean model`, () => {
    for (const vector of vectors) {
      if (vector.type === 'key_gen')
        test(
          `getPublicKey ${vector.privateKey}`,
          () => {
            expect(
              run(() =>
                LeanSphincs.getPublicKey({ privateKey: vector.privateKey }),
              ),
            ).toBe(vector.publicKey)
          },
          timeout,
        )
      else
        describe(`sign ${vector.privateKey}`, () => {
          const { payload, privateKey, publicKey, signature } = vector

          test(
            'sign',
            () => {
              expect(run(() => LeanSphincs.sign({ payload, privateKey }))).toBe(
                signature,
              )
            },
            timeout,
          )

          for (const c of vector.cases)
            test(`verify: ${c.name}`, () => {
              const input = { payload, publicKey, signature }
              if (c.field)
                input[c.field] = flip(input[c.field], c.offset!, c.mask!)
              if (c.signatureLength !== undefined) {
                // Dropped bytes or appended zero bytes, as the model resizes.
                const resized = new Uint8Array(c.signatureLength)
                resized.set(
                  Bytes.fromHex(signature).subarray(0, c.signatureLength),
                )
                input.signature = Hex.fromBytes(resized)
              }
              expect(run(() => LeanSphincs.verify(input))).toBe(
                c.valid ?? false,
              )
            })
        })
    }
  })

  describe(`${name}: ethlib`, () => {
    for (const { field, name, output } of ethlib('key_gen'))
      test(
        name,
        () => {
          const privateKey = field('seed')
          if (output === 'null')
            expect(() =>
              run(() => LeanSphincs.getPublicKey({ privateKey })),
            ).toThrow(LeanSphincs.InvalidPrivateKeySizeError)
          else
            expect(run(() => LeanSphincs.getPublicKey({ privateKey }))).toBe(
              output,
            )
        },
        timeout,
      )

    for (const { field, name, output } of ethlib('sign'))
      test(
        name,
        () => {
          const options = {
            payload: field('message'),
            privateKey: field('seed'),
          }
          if (output === 'null')
            expect(() => run(() => LeanSphincs.sign(options))).toThrow()
          else expect(run(() => LeanSphincs.sign(options))).toBe(output)
        },
        timeout,
      )

    for (const { field, name, output } of ethlib('verify'))
      test(name, () => {
        expect(
          run(() =>
            LeanSphincs.verify({
              payload: field('message'),
              publicKey: field('public_key'),
              signature: field('signature'),
            }),
          ),
        ).toBe(output === 'true')
      })
  })
}

test('the lean model reproduces the known answer', () => {
  const known = ethlib('sign').find((c) => c.name === 'sign_known_answer')!
  const vector = vectors.find(
    (v) => v.type === 'sign' && v.privateKey === known.field('seed'),
  )
  expect(vector?.type === 'sign' && vector.signature).toBe(known.output)
})
