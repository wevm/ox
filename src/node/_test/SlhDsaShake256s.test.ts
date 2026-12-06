import { slh_dsa_shake_256s } from '@noble/post-quantum/slh-dsa.js'
import { Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import { verifyDefault } from '../../core/internal/slhDsaShake256s.js'
import * as Wasm from '../../wasm/SlhDsaShake256s.js'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = slh_dsa_shake_256s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(1, 2, 3)

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaShake256s.engine().then(
  () => true,
  () => false,
)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: verifies the noble signature vectors', async () => {
    const node = await SlhDsaShake256s.engine()
    const wasm = await Wasm.engine()
    const pure = wasm.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = wasm.sign(payload, keys.secretKey, {
      extraEntropy: new Uint8Array(32).fill(9),
      prehash: 'shake256',
    })

    // SHA-256 of noble's signatures for the same inputs, from the `ox/wasm`
    // suite.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x69613b10d4471d5ebb4c27491f2af212a4ff07103a033ac66d12d2e364352da3',
      '0x9bd6e7b8f2946f0dd8f5bc2a81efac6df137eedfc87681319aee1f1212d4b0f3',
    ])
    expect(node.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(node.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      node.verify(prehashed, payload, keys.publicKey, { prehash: 'shake256' }),
    ).toBe(true)
    const bad = pure.slice()
    bad[29_791]! ^= 1
    expect(node.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaShake256s.engine()
    const wasm = await Wasm.engine()
    // `false` still signs hedged: Node has no deterministic variant.
    const signature = node.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })

    expect(signature.length).toBe(SlhDsaShake256s.signatureSize)
    expect(verifyDefault(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, {})).toBe(false)
  })

  test('behavior: random secret keys are valid', async () => {
    const node = await SlhDsaShake256s.engine()
    const wasm = await Wasm.engine()
    const secretKey = node.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 96)).secretKey).toEqual(secretKey)
  })
})
