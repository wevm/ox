import { slh_dsa_shake_256s } from '@noble/post-quantum/slh-dsa.js'
import { SlhDsaShake256s as Core } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = slh_dsa_shake_256s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

// Noble takes seconds per SHAKE-256s signature, so this suite checks one pure
// and one HashSLH-DSA signature; the SHA2-128s suite covers the shared wrapper
// paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaShake256s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test(
    'behavior: matches noble pure and HashSLH-DSA signing',
    { timeout: 300_000 },
    async () => {
      const engine = await SlhDsaShake256s.engine()
      const context = Uint8Array.of(1, 2, 3)

      const pure = engine.sign(payload, keys.secretKey, {
        context,
        extraEntropy: false,
      })
      const prehashed = engine.sign(payload, keys.secretKey, {
        extraEntropy: new Uint8Array(32).fill(9),
        prehash: 'shake256',
      })

      expect(pure).toEqual(
        slh_dsa_shake_256s.sign(payload, keys.secretKey, {
          context,
          extraEntropy: false,
        }),
      )
      expect(prehashed).toEqual(
        Core.sign({
          as: 'Bytes',
          extraEntropy: new Uint8Array(32).fill(9),
          payload,
          prehash: 'shake256',
          privateKey: keys.secretKey,
        }),
      )
      expect(engine.verify(pure, payload, keys.publicKey, { context })).toBe(
        true,
      )
      expect(engine.verify(pure, payload, keys.publicKey, {})).toBe(false)
      expect(
        engine.verify(prehashed, payload, keys.publicKey, {
          prehash: 'shake256',
        }),
      ).toBe(true)
      const bad = pure.slice()
      bad[29_791]! ^= 1
      expect(engine.verify(bad, payload, keys.publicKey, { context })).toBe(
        false,
      )
    },
  )
})
