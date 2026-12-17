import { slh_dsa_shake_256s } from '@noble/post-quantum/slh-dsa.js'
import { Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = slh_dsa_shake_256s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaShake256s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test('behavior: matches noble pure and HashSLH-DSA signing', async () => {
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

    // SHA-256 of noble's signatures for the same inputs, precomputed because noble takes tens of
    // seconds per SHAKE-256s signature.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x69613b10d4471d5ebb4c27491f2af212a4ff07103a033ac66d12d2e364352da3',
      '0x9bd6e7b8f2946f0dd8f5bc2a81efac6df137eedfc87681319aee1f1212d4b0f3',
    ])
    expect(engine.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(engine.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      engine.verify(prehashed, payload, keys.publicKey, {
        prehash: 'shake256',
      }),
    ).toBe(true)
    expect(
      slh_dsa_shake_256s.verify(pure, payload, keys.publicKey, { context }),
    ).toBe(true)
    const bad = pure.slice()
    bad[29_791]! ^= 1
    expect(engine.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })
})
