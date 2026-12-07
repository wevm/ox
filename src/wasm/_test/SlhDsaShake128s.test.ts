import { slh_dsa_shake_128s } from '@noble/post-quantum/slh-dsa.js'
import { Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaShake128s from '../SlhDsaShake128s.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
const keys = slh_dsa_shake_128s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaShake128s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test('behavior: matches noble pure and HashSLH-DSA signing', async () => {
    const engine = await SlhDsaShake128s.engine()
    const context = Uint8Array.of(1, 2, 3)

    const pure = engine.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = engine.sign(payload, keys.secretKey, {
      extraEntropy: new Uint8Array(16).fill(9),
      prehash: 'shake256',
    })

    // SHA-256 of noble's signatures for the same inputs, precomputed because noble takes tens of
    // seconds per SHAKE-128s signature.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x07dbd99dd8df61c33bbef8b405cc62a52bfccf24f34b171416d5b246c678394a',
      '0xd2b4f1790af4f8946e0493bd2e059cf83c5864514dfb47dcbdd69fa74cbd695e',
    ])
    expect(engine.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(engine.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      engine.verify(prehashed, payload, keys.publicKey, {
        prehash: 'shake256',
      }),
    ).toBe(true)
    expect(
      slh_dsa_shake_128s.verify(pure, payload, keys.publicKey, { context }),
    ).toBe(true)
    const bad = pure.slice()
    bad[7_855]! ^= 1
    expect(engine.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })
})
