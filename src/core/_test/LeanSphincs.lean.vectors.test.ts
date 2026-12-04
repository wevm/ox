import * as fs from 'node:fs'
import { Bytes, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vitest'

/**
 * Two sources, both EIP-8504's leanSPHINCS (EthLib `c4474ed`):
 *
 * - `test/vectors/lean/lean-sphincs.json`, computed by `lake exe vectors` with
 *   the EthLib Lean specification vendored in `proofs/lean/vendor/ethlib` on
 *   ox's `main` branch: the
 *   public keys of 4 seeds, and 3 signatures with EthLib's verdict on each
 *   with one bit flipped per region, in the payload and in the public key, and
 *   at the wrong length.
 * - `test/vectors/lean-sphincs/`, EthLib's own test cases, vendored verbatim:
 *   4 `key_gen`, 5 `sign` and 26 `verify`. The known-answer cases come from an
 *   independent implementation (leanVM's `lean_sphincs` crate).
 *
 * Every vector runs twice: on the TypeScript functions, and on the
 * WebAssembly ones `LeanSphincs.wasm` returns.
 *
 * A `null` output is EthLib's rejection of an input of the wrong length:
 * `getPublicKey` and `sign` throw, and `verify` returns `false`.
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
const timeout = 120_000

const root = new URL('../../../test/vectors/', import.meta.url)

const vectors = JSON.parse(
  fs.readFileSync(new URL('lean/lean-sphincs.json', root), 'utf8'),
) as readonly Vector[]

/**
 * The `input` fields and `output` of one EthLib `data.yaml`.
 *
 * @internal
 */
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

/** Every vector runs on the TypeScript functions and on `LeanSphincs.wasm`. */
const apis = {
  typescript: LeanSphincs,
  wasm: await LeanSphincs.wasm(),
} as const

for (const [name, api] of Object.entries(apis)) {
  describe(`${name}: lean model`, () => {
    for (const vector of vectors) {
      if (vector.type === 'key_gen')
        test(
          `getPublicKey ${vector.privateKey}`,
          () => {
            expect(api.getPublicKey({ privateKey: vector.privateKey })).toBe(
              vector.publicKey,
            )
          },
          timeout,
        )
      else
        describe(`sign ${vector.privateKey}`, () => {
          const { payload, privateKey, publicKey, signature } = vector

          test(
            'sign',
            () => {
              expect(api.sign({ payload, privateKey })).toBe(signature)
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
              expect(api.verify(input)).toBe(c.valid ?? false)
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
            expect(() => api.getPublicKey({ privateKey })).toThrow(
              LeanSphincs.InvalidPrivateKeySizeError,
            )
          else expect(api.getPublicKey({ privateKey })).toBe(output)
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
          if (output === 'null') expect(() => api.sign(options)).toThrow()
          else expect(api.sign(options)).toBe(output)
        },
        timeout,
      )

    for (const { field, name, output } of ethlib('verify'))
      test(name, () => {
        expect(
          api.verify({
            payload: field('message'),
            publicKey: field('public_key'),
            signature: field('signature'),
          }),
        ).toBe(output === 'true')
      })

    test('the lean model reproduces the known answer', () => {
      const known = ethlib('sign').find((c) => c.name === 'sign_known_answer')!
      const vector = vectors.find(
        (v) => v.type === 'sign' && v.privateKey === known.field('seed'),
      )
      expect(vector?.type === 'sign' && vector.signature).toBe(known.output)
    })
  })
}
