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
  // Noble 0.4 takes minutes per SHAKE-256s signature on CI, so this signs only with WASM and
  // verifies through the noble default. The SHA2-128s suite compares signatures byte for byte.
  test(
    'behavior: signs signatures the noble default verifies',
    { timeout: 60_000 },
    async () => {
      const cases = [
        { context: Uint8Array.of(1, 2, 3), payload },
        { payload, prehash: 'shake256' },
      ] as const

      await SlhDsaShake256s.install()
      const signatures = cases.map((options) =>
        Core.sign({
          as: 'Bytes',
          extraEntropy: false,
          privateKey: keys.secretKey,
          ...options,
        }),
      )
      SlhDsaShake256s.uninstall()

      for (const [i, options] of cases.entries()) {
        const signature = signatures[i]!
        expect(
          Core.verify({ ...options, publicKey: keys.publicKey, signature }),
        ).toBe(true)
        const bad = signature.slice()
        bad[signature.length - 1]! ^= 1
        expect(
          Core.verify({
            ...options,
            publicKey: keys.publicKey,
            signature: bad,
          }),
        ).toBe(false)
      }
    },
  )
})
