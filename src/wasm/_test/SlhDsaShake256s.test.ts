import { SlhDsaShake256s as Core } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = Core.noble.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

afterEach(() => SlhDsaShake256s.uninstall())

// Noble takes seconds per SHAKE-256s signature, so this suite checks one pure
// and one HashSLH-DSA signature; the SHA2-128s suite covers the shared wrapper
// paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaShake256s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })
})

describe('install', () => {
  test(
    'behavior: matches the noble default through the public API',
    { timeout: 300_000 },
    async () => {
      // A function, because noble 0.4 zeroes the caller's entropy after signing.
      const cases = () =>
        [
          { context: Uint8Array.of(1, 2, 3), payload },
          {
            extraEntropy: new Uint8Array(32).fill(9),
            payload,
            prehash: 'shake256',
          },
        ] as const
      const sign = () =>
        cases().map((options) =>
          Core.sign({
            as: 'Bytes',
            extraEntropy: false,
            privateKey: keys.secretKey,
            ...options,
          }),
        )
      const noble = sign()

      await SlhDsaShake256s.install()

      const wasm = sign()
      expect(wasm).toEqual(noble)
      for (const [i, options] of cases().entries())
        expect(
          Core.verify({
            ...options,
            publicKey: keys.publicKey,
            signature: wasm[i]!,
          }),
        ).toBe(true)
    },
  )
})
