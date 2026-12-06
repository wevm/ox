import { SlhDsaShake256s as Core } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { createDefaults } from '../../core/internal/slhDsa.js'
import * as Wasm from '../../wasm/SlhDsaShake256s.js'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const defaults = createDefaults(Core.noble, 64)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(1, 2, 3)

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaShake256s.engine().then(
  () => true,
  () => false,
)

afterEach(() => SlhDsaShake256s.uninstall())

// Noble 0.4 takes minutes per SHAKE-256s signature, so signatures come from
// WASM and node:crypto and are verified across every engine. The SHA2-128s
// suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: every engine verifies every other engine', async () => {
    const node = await SlhDsaShake256s.engine()
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(96).fill(1))
    const fromWasm = wasm.sign(payload, secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = wasm.sign(payload, secretKey, {
      extraEntropy: false,
      prehash: 'shake256',
    })
    const fromNode = node.sign(payload, secretKey, {
      context,
      // `false` still signs hedged: Node has no deterministic variant.
      extraEntropy: false,
    })

    for (const signature of [fromWasm, fromNode]) {
      expect(signature.length).toBe(Core.signatureSize)
      expect(defaults.verify(signature, payload, publicKey, { context })).toBe(
        true,
      )
      expect(wasm.verify(signature, payload, publicKey, { context })).toBe(true)
      expect(node.verify(signature, payload, publicKey, { context })).toBe(true)
      expect(node.verify(signature, payload, publicKey, {})).toBe(false)
    }
    expect(
      node.verify(prehashed, payload, publicKey, { prehash: 'shake256' }),
    ).toBe(true)
    const bad = fromWasm.slice()
    bad[29_791]! ^= 1
    expect(node.verify(bad, payload, publicKey, { context })).toBe(false)
  })

  test('behavior: random secret keys are valid', async () => {
    const node = await SlhDsaShake256s.engine()
    const wasm = await Wasm.engine()
    const secretKey = node.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 96)).secretKey).toEqual(secretKey)
  })
})
