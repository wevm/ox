import { SlhDsaShake128s as Core, Hash, Hex } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { createDefaults } from '../../core/internal/slhDsa.js'
import * as Wasm from '../../wasm/SlhDsaShake128s.js'
import * as SlhDsaShake128s from '../SlhDsaShake128s.js'

const defaults = createDefaults(Core.noble, 32)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
// `Core.fromPrf` of 32 `0x01` bytes, and SHA-256 of the noble default's
// deterministic signatures for these inputs, from the `ox/wasm` suite.
const privateKey = Hex.toBytes(
  '0x9f9284cb2c08af86c15a04d6c0a88d4c060b8637c6b2d1ac05988aeed519b76cfbf57d6ef23a1eb5d80fd77267fed57faa353f68ede76bf5f28aa348e89a19cf',
)
const publicKey = privateKey.slice(32)
const vectors = () =>
  [
    { payload: new Uint8Array(0) },
    { context: Uint8Array.of(1, 2, 3), payload },
    { context: Uint8Array.of(7), payload, prehash: 'sha256' },
  ] as const
const digests = [
  '0xeb552b9fca1e10850981313fb4ba719de34e86f3cb6d31b891390cca4e65d890',
  '0x51bcd7897261ef5fc409e2600f42f4c208c23d455dedbcdf66ca9c2c192c9642',
  '0x4a5b72302801464316d844e774628dc783bd115fa25d7190fa40fd827c5a5353',
]

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaShake128s.engine({ backend: 'node:crypto' }).then(
  () => true,
  () => false,
)

afterEach(() => SlhDsaShake128s.uninstall())

// The SHA2-128s suite covers the shared wrapper paths exhaustively.
describe.runIf(supported)('engine', () => {
  test('behavior: verifies the noble signature vectors', async () => {
    const node = await SlhDsaShake128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const signatures = vectors().map(({ payload, ...options }) =>
      wasm.sign(payload, privateKey, { extraEntropy: false, ...options }),
    )

    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual(digests)
    for (const [i, { payload, ...options }] of vectors().entries()) {
      const signature = signatures[i]!
      expect(node.verify(signature, payload, publicKey, options)).toBe(true)
      const bad = signature.slice()
      bad[7855]! ^= 1
      expect(node.verify(bad, payload, publicKey, options)).toBe(false)
    }
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaShake128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const context = Uint8Array.of(1, 2, 3)
    const signature = node.sign(payload, privateKey, {
      context,
      // `false` still signs hedged: Node has no deterministic variant.
      extraEntropy: false,
    })

    expect(signature.length).toBe(Core.signatureSize)
    expect(defaults.verify(signature, payload, publicKey, { context })).toBe(
      true,
    )
    expect(wasm.verify(signature, payload, publicKey, { context })).toBe(true)
    expect(wasm.verify(signature, payload, publicKey, {})).toBe(false)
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
    const fast = await SlhDsaShake128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(1))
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
    bad[7855]! ^= 1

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
    const tampered = privateKey.slice()
    tampered[63]! ^= 1

    expect(() => fast.signer!({ privateKey: tampered })).toThrow()
  })

  test('behavior: serves createSigner through the public API', async () => {
    await SlhDsaShake128s.install({ threads: 2 })
    const seed = new Uint8Array(32).fill(3)
    const privateKey = Core.fromSeed(seed)
    const signer = Core.createSigner({ seed })
    const signature = signer.sign({ extraEntropy: false, payload })

    expect(signer.publicKey).toBe(Core.getPublicKey({ privateKey }))
    expect(signature).toBe(
      Core.sign({ extraEntropy: false, payload, privateKey }),
    )
    expect(signer.sign({ extraEntropy: false, payload })).toBe(signature)
    signer.close()
    expect(() => signer.sign({ payload })).toThrow(Core.SignerClosedError)
  })

  test('behavior: is the default and serves the public API', async () => {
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

    const wasm = await Wasm.engine()
    const { secretKey: privateKey } = wasm.keygen(new Uint8Array(48).fill(2))
    await SlhDsaShake128s.install()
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
      SlhDsaShake128s.engine({ backend: 'fastslhdsa' }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.UnsupportedError: fastslhdsa is not available for SLH-DSA-SHAKE-128s.

      Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:
      pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"]
    `)
  })
})
