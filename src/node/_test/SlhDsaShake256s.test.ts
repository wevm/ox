import { SlhDsaShake256s as Core } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { createDefaults } from '../../core/internal/slhDsa.js'
import * as Wasm from '../../wasm/SlhDsaShake256s.js'
import * as SlhDsaShake256s from '../SlhDsaShake256s.js'

const defaults = createDefaults(Core.noble, 64)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(1, 2, 3)

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaShake256s.engine({ backend: 'node:crypto' }).then(
  () => true,
  () => false,
)

afterEach(() => SlhDsaShake256s.uninstall())

// Noble 0.4 takes minutes per SHAKE-256s signature, so signatures come from
// WASM and node:crypto and are verified across every engine. The SHA2-128s
// suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: every engine verifies every other engine', async () => {
    const node = await SlhDsaShake256s.engine({ backend: 'node:crypto' })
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
    const node = await SlhDsaShake256s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const secretKey = node.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 96)).secretKey).toEqual(secretKey)
  })
})

// fastslhdsa is an optional peer dependency (`pnpm fastslhdsa:setup`).
// `FASTSLHDSA=1`, set by its CI job, runs its tests even when it fails to load.
const fastslhdsa =
  process.env.FASTSLHDSA === '1' ||
  (await SlhDsaShake256s.engine({ backend: 'fastslhdsa' }).then(
    () => true,
    () => false,
  ))

describe.runIf(fastslhdsa)('engine: fastslhdsa', () => {
  test('behavior: matches the reference keys and deterministic signatures', async () => {
    const fast = await SlhDsaShake256s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
    const reference = wasm.keygen(seed)
    expect(fast.keygen!(seed)).toEqual(reference)

    const { secretKey } = reference
    const context = Uint8Array.of(1, 2, 3)
    for (const options of [
      { extraEntropy: false },
      { context, extraEntropy: false },
      { extraEntropy: false, prehash: 'sha256' },
      { context, extraEntropy: false, prehash: 'shake256' },
    ] as const)
      expect(fast.sign(payload, secretKey, options)).toEqual(
        wasm.sign(payload, secretKey, options),
      )
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const fast = await SlhDsaShake256s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(96).fill(1))
    const context = Uint8Array.of(1, 2, 3)
    const first = fast.sign(payload, secretKey, { context, extraEntropy: true })
    const second = fast.sign(payload, secretKey, {
      context,
      extraEntropy: true,
    })
    const prehashed = fast.sign(payload, secretKey, {
      extraEntropy: true,
      prehash: 'sha256',
    })
    const bad = first.slice()
    bad[29791]! ^= 1

    expect([
      first.length,
      Buffer.compare(first, second) !== 0,
      wasm.verify(first, payload, publicKey, { context }),
      fast.verify(first, payload, publicKey, { context }),
      fast.verify(first, payload, publicKey, {}),
      fast.verify(bad, payload, publicKey, { context }),
      fast.verify(first.slice(1), payload, publicKey, { context }),
      wasm.verify(prehashed, payload, publicKey, { prehash: 'sha256' }),
      fast.verify(prehashed, payload, publicKey, { prehash: 'sha256' }),
      fast.verify(prehashed, payload, publicKey, {}),
    ]).toEqual([
      Core.signatureSize,
      true,
      true,
      true,
      false,
      false,
      false,
      true,
      true,
      false,
    ])
  })

  test('behavior: random secret keys are valid', async () => {
    const fast = await SlhDsaShake256s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const secretKey = fast.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 96)).secretKey).toEqual(secretKey)
  })

  test('behavior: is the default and serves the public API', async () => {
    const engine = await SlhDsaShake256s.engine()
    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "keygen",
        "randomSecretKey",
        "sign",
        "signer",
        "verify",
      ]
    `)

    const wasm = await Wasm.engine()
    const { secretKey: privateKey } = wasm.keygen(new Uint8Array(96).fill(2))
    await SlhDsaShake256s.install()
    const signature = Core.sign({
      as: 'Bytes',
      extraEntropy: false,
      payload,
      privateKey,
    })

    expect(signature).toEqual(
      wasm.sign(payload, privateKey, { extraEntropy: false }),
    )
    expect(
      Core.verify({
        payload,
        publicKey: Core.getPublicKey({ privateKey }),
        signature,
      }),
    ).toBe(true)
  })
})

describe.runIf(!fastslhdsa)('engine: without fastslhdsa', () => {
  test('error: rejects the fastslhdsa backend', async () => {
    await expect(
      SlhDsaShake256s.engine({ backend: 'fastslhdsa' }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.UnsupportedError: fastslhdsa is not available for SLH-DSA-SHAKE-256s.

      Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:
      pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"]
    `)
  })
})
