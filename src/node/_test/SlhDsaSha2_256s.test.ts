import { slh_dsa_sha2_256s } from '@noble/post-quantum/slh-dsa.js'
import { Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import { verifyDefault } from '../../core/internal/slhDsaSha2_256s.js'
import * as Wasm from '../../wasm/SlhDsaSha2_256s.js'
import * as SlhDsaSha2_256s from '../SlhDsaSha2_256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = slh_dsa_sha2_256s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(1, 2, 3)

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaSha2_256s.engine().then(
  () => true,
  () => false,
)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: verifies the noble signature vectors', async () => {
    const node = await SlhDsaSha2_256s.engine()
    const wasm = await Wasm.engine()
    const pure = wasm.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = wasm.sign(payload, keys.secretKey, {
      extraEntropy: new Uint8Array(32).fill(9),
      prehash: 'sha512',
    })

    // SHA-256 of noble's signatures for the same inputs, from the `ox/wasm`
    // suite.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x0f8402c4bc3c6733fc082c76be25ec8336f20f964d1726d745647551a75554fb',
      '0x18bef20ec445ae54e8e55d4f6c76f6942e655dcad878c6353cc57f92edb8eb39',
    ])
    expect(node.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(node.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      node.verify(prehashed, payload, keys.publicKey, { prehash: 'sha512' }),
    ).toBe(true)
    const bad = pure.slice()
    bad[29_791]! ^= 1
    expect(node.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaSha2_256s.engine()
    const wasm = await Wasm.engine()
    // `false` still signs hedged: Node has no deterministic variant.
    const signature = node.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })

    expect(signature.length).toBe(SlhDsaSha2_256s.signatureSize)
    expect(verifyDefault(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, {})).toBe(false)
  })

  test('behavior: random secret keys are valid', async () => {
    const node = await SlhDsaSha2_256s.engine()
    const wasm = await Wasm.engine()
    const secretKey = node.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 96)).secretKey).toEqual(secretKey)
  })
})
