import { slh_dsa_sha2_256s } from '@noble/post-quantum/slh-dsa.js'
import { Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaSha2_256s from '../SlhDsaSha2_256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = slh_dsa_sha2_256s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaSha2_256s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test('behavior: matches noble pure and HashSLH-DSA signing', async () => {
    const engine = await SlhDsaSha2_256s.engine()
    const context = Uint8Array.of(1, 2, 3)

    const pure = engine.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = engine.sign(payload, keys.secretKey, {
      extraEntropy: new Uint8Array(32).fill(9),
      prehash: 'sha512',
    })

    // SHA-256 of noble's signatures for the same inputs, precomputed because noble takes tens of
    // seconds per SHA2-256s signature.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x0f8402c4bc3c6733fc082c76be25ec8336f20f964d1726d745647551a75554fb',
      '0x18bef20ec445ae54e8e55d4f6c76f6942e655dcad878c6353cc57f92edb8eb39',
    ])
    expect(engine.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(engine.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      engine.verify(prehashed, payload, keys.publicKey, {
        prehash: 'sha512',
      }),
    ).toBe(true)
    expect(
      slh_dsa_sha2_256s.verify(pure, payload, keys.publicKey, { context }),
    ).toBe(true)
    const bad = pure.slice()
    bad[29_791]! ^= 1
    expect(engine.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })
})
