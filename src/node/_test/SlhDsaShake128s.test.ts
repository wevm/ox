import { slh_dsa_shake_128s } from '@noble/post-quantum/slh-dsa.js'
import { Engine, Hash } from 'ox'
import { describe, expect, test } from 'vp/test'
import { verifyDefault } from '../../core/internal/slhDsaShake128s.js'
import * as Wasm from '../../wasm/SlhDsaShake128s.js'
import * as SlhDsaShake128s from '../SlhDsaShake128s.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
const keys = slh_dsa_shake_128s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(1, 2, 3)

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaShake128s.engine({ backend: 'node:crypto' }).then(
  () => true,
  () => false,
)

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: verifies the noble signature vectors', async () => {
    const node = await SlhDsaShake128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const pure = wasm.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })
    const prehashed = wasm.sign(payload, keys.secretKey, {
      extraEntropy: new Uint8Array(16).fill(9),
      prehash: 'shake256',
    })

    // SHA-256 of noble's signatures for the same inputs, from the `ox/wasm`
    // suite.
    expect([
      Hash.sha256(pure, { as: 'Hex' }),
      Hash.sha256(prehashed, { as: 'Hex' }),
    ]).toEqual([
      '0x07dbd99dd8df61c33bbef8b405cc62a52bfccf24f34b171416d5b246c678394a',
      '0xd2b4f1790af4f8946e0493bd2e059cf83c5864514dfb47dcbdd69fa74cbd695e',
    ])
    expect(node.verify(pure, payload, keys.publicKey, { context })).toBe(true)
    expect(node.verify(pure, payload, keys.publicKey, {})).toBe(false)
    expect(
      node.verify(prehashed, payload, keys.publicKey, { prehash: 'shake256' }),
    ).toBe(true)
    const bad = pure.slice()
    bad[7_855]! ^= 1
    expect(node.verify(bad, payload, keys.publicKey, { context })).toBe(false)
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaShake128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    // `false` still signs hedged: Node has no deterministic variant.
    const signature = node.sign(payload, keys.secretKey, {
      context,
      extraEntropy: false,
    })

    expect(signature.length).toBe(SlhDsaShake128s.signatureSize)
    expect(verifyDefault(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, keys.publicKey, {})).toBe(false)
  })

  test('behavior: random secret keys are valid', async () => {
    const node = await SlhDsaShake128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const secretKey = node.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 48)).secretKey).toEqual(secretKey)
  })
})

// fastslhdsa is an optional peer dependency (`pnpm fastslhdsa:setup`).
// `FASTSLHDSA=1`, set by its CI job, runs its tests even when it fails to load.
const fastslhdsa =
  process.env.FASTSLHDSA === '1' ||
  (await SlhDsaShake128s.engine({ backend: 'fastslhdsa' }).then(
    () => true,
    () => false,
  ))

describe.runIf(fastslhdsa)('engine: fastslhdsa', () => {
  test('behavior: matches the reference keys and deterministic signatures', async () => {
    const fast = await SlhDsaShake128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
    const reference = wasm.keygen(seed)
    expect(fast.keygen!(seed)).toEqual(reference)

    const { secretKey } = reference
    for (const options of [
      { extraEntropy: false },
      { context, extraEntropy: false },
      { extraEntropy: false, prehash: 'shake256' },
      { context, extraEntropy: false, prehash: 'shake256' },
    ] as const)
      expect(fast.sign(payload, secretKey, options)).toEqual(
        wasm.sign(payload, secretKey, options),
      )
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const fast = await SlhDsaShake128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(1))
    const first = fast.sign(payload, secretKey, { context, extraEntropy: true })
    const second = fast.sign(payload, secretKey, {
      context,
      extraEntropy: true,
    })
    const prehashed = fast.sign(payload, secretKey, {
      extraEntropy: true,
      prehash: 'shake256',
    })
    const bad = first.slice()
    bad[7_855]! ^= 1

    expect([
      first.length,
      Buffer.compare(first, second) !== 0,
      verifyDefault(first, payload, publicKey, { context }),
      wasm.verify(first, payload, publicKey, { context }),
      fast.verify(first, payload, publicKey, { context }),
      fast.verify(first, payload, publicKey, {}),
      fast.verify(bad, payload, publicKey, { context }),
      fast.verify(first.slice(1), payload, publicKey, { context }),
      wasm.verify(prehashed, payload, publicKey, { prehash: 'shake256' }),
      fast.verify(prehashed, payload, publicKey, { prehash: 'shake256' }),
      fast.verify(prehashed, payload, publicKey, {}),
    ]).toEqual([
      SlhDsaShake128s.signatureSize,
      true,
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
    const fast = await SlhDsaShake128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const secretKey = fast.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 48)).secretKey).toEqual(secretKey)
  })

  test('behavior: signers match the reference keys and signatures', async () => {
    const fast = await SlhDsaShake128s.engine({
      backend: 'fastslhdsa',
      threads: 2,
    })
    const wasm = await Wasm.engine()
    const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
    const { publicKey, secretKey } = wasm.keygen(seed)
    const context = Uint8Array.of(1, 2, 3)

    for (const signer of [
      fast.signer!({ seed }),
      fast.signer!({ privateKey: secretKey }),
    ]) {
      expect(signer.publicKey).toEqual(publicKey)
      for (const options of [
        { extraEntropy: false },
        { extraEntropy: false },
        { context, extraEntropy: false, prehash: 'shake256' },
      ] as const)
        expect(signer.sign(payload, options)).toEqual(
          wasm.sign(payload, secretKey, options),
        )
      const hedged = signer.sign(payload, { context, extraEntropy: true })
      expect(wasm.verify(hedged, payload, publicKey, { context })).toBe(true)

      signer.close()
      expect(() => signer.sign(payload, { extraEntropy: false })).toThrow()
    }
  })

  test('error: signers check the private key against PK.root', async () => {
    const fast = await SlhDsaShake128s.engine({ backend: 'fastslhdsa' })
    const tampered = keys.secretKey.slice()
    tampered[63]! ^= 1

    expect(() => fast.signer!({ privateKey: tampered })).toThrow()
  })

  test('behavior: serves createSigner through the public API', async () => {
    Engine.set({
      SlhDsaShake128s: await SlhDsaShake128s.engine({ threads: 2 }),
    })
    const seed = new Uint8Array(32).fill(3)
    const privateKey = SlhDsaShake128s.fromSeed(seed)
    const signer = SlhDsaShake128s.createSigner({ seed })
    const signature = signer.sign({ extraEntropy: false, payload })

    expect(signer.publicKey).toBe(SlhDsaShake128s.getPublicKey({ privateKey }))
    expect(signature).toBe(
      SlhDsaShake128s.sign({ extraEntropy: false, payload, privateKey }),
    )
    expect(signer.sign({ extraEntropy: false, payload })).toBe(signature)
    signer.close()
    expect(() => signer.sign({ payload })).toThrow(
      SlhDsaShake128s.SignerClosedError,
    )
    Engine.reset('SlhDsaShake128s')
  })

  test('behavior: is the default when installed', async () => {
    const engine = await SlhDsaShake128s.engine()

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "keygen",
        "randomSecretKey",
        "sign",
        "signer",
        "verify",
      ]
    `)
  })
})
