import { SlhDsaSha2_128s as Core, Hash } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { createDefaults, overrides } from '../../core/internal/slhDsa.js'
import * as Wasm from '../../wasm/SlhDsaSha2_128s.js'
import * as slhDsa from '../internal/slhDsa.js'
import * as SlhDsaSha2_128s from '../SlhDsaSha2_128s.js'

const defaults = createDefaults(Core.noble, 32)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
// The inputs, and SHA-256 of the noble default's deterministic signatures for
// them, from the `ox/wasm` suite. WASM reproduces those signatures in
// milliseconds. A function, because noble 0.4 zeroes the caller's entropy.
const vectors = () =>
  [
    { payload: new Uint8Array(0) },
    { payload: new Uint8Array(1000).fill(3) },
    { context: Uint8Array.of(1, 2, 3), payload },
    { context: new Uint8Array(255).fill(5), payload },
    { extraEntropy: new Uint8Array(16).fill(9), payload },
    { context: Uint8Array.of(7), payload, prehash: 'sha256' },
    { payload, prehash: 'sha512' },
    { payload, prehash: 'shake128' },
    { payload, prehash: 'shake256' },
  ] as const
const digests = [
  '0xdc98381c721e9abd44c1ab20e742ef0e066fa9854231e229cc39d031dda286bc',
  '0xfdadaf8d843ab60188c6c4154b3008e40f2bd31acb1cb17b5567c286dbf3f8d5',
  '0xa2fab097f4cbf1f671ee62c1facde44ea110318680f42487c796206e14cd5dda',
  '0xd7e569bc6b839cc88180248c06c259094ab63a587a744556d3cb70fc8af8d32f',
  '0xbf94c554b53a0501f78fcaf16cb763f27aac922fe14d8efb28ced6c5b868a9aa',
  '0x81b28a79883f0cd9f2a110cf5682b65d98422308fa499c5614524287d59aeef1',
  '0xd3af3abb12a57e1a208aa3fc006aad866808b8a7fbaee80a9d689ca58cb28125',
  '0x4e9dac618c90b96871981add73d409a53d9c77c91bc37260696c6864ab73217e',
  '0x1c36544a93d3d2d583f2bd68f28b0d77ea8da2621743544f3977688cc5d3eb52',
]

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' }).then(
  () => true,
  () => false,
)

afterEach(() => {
  SlhDsaSha2_128s.uninstall()
  Wasm.uninstall()
})

async function signVectors() {
  await Wasm.install()
  const privateKey = Core.fromPrf(new Uint8Array(32).fill(1), { as: 'Bytes' })
  const signatures = vectors().map((options) =>
    Core.sign({ as: 'Bytes', extraEntropy: false, privateKey, ...options }),
  )
  Wasm.uninstall()
  return { privateKey, signatures }
}

describe.runIf(supported)('engine', () => {
  test('behavior: exposes the primitives node:crypto implements', async () => {
    const engine = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "randomSecretKey",
        "sign",
        "verify",
      ]
    `)
  })

  test('behavior: verifies the noble signature vectors', async () => {
    const { privateKey, signatures } = await signVectors()
    const publicKey = Core.getPublicKey({ privateKey })

    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual(digests)
    await SlhDsaSha2_128s.install({ backend: 'node:crypto' })
    for (const [i, options] of vectors().entries()) {
      const signature = signatures[i]!
      expect(Core.verify({ ...options, publicKey, signature })).toBe(true)
      expect(
        Core.verify({ ...options, context: '0xff', publicKey, signature }),
      ).toBe(false)
      const bad = signature.slice()
      bad[i * 800]! ^= 1
      expect(Core.verify({ ...options, publicKey, signature: bad })).toBe(false)
    }
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(1))

    for (const [i, { context, payload }] of (
      vectors().slice(0, 4) as readonly {
        context?: Uint8Array
        payload: Uint8Array
      }[]
    ).entries()) {
      // `false` asks for the deterministic variant, which Node cannot produce,
      // so the engine signs hedged either way.
      const extraEntropy = i % 2 === 0
      const signature = node.sign(payload, secretKey, { context, extraEntropy })

      expect(signature.length).toBe(Core.signatureSize)
      expect(
        node.sign(payload, secretKey, { context, extraEntropy }),
      ).not.toEqual(signature)
      expect(defaults.verify(signature, payload, publicKey, { context })).toBe(
        true,
      )
      expect(wasm.verify(signature, payload, publicKey, { context })).toBe(true)
      expect(node.verify(signature, payload, publicKey, { context })).toBe(true)
    }
  })

  test(
    'behavior: signs with explicit entropy on the default implementation',
    { timeout: 120_000 },
    async () => {
      const { privateKey } = await signVectors()
      const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })

      expect(
        Hash.sha256(
          node.sign(payload, privateKey, {
            extraEntropy: new Uint8Array(16).fill(9),
          }),
          { as: 'Hex' },
        ),
      ).toBe(digests[4])
    },
  )

  test('behavior: random secret keys are valid and distinct', async () => {
    const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const a = node.randomSecretKey()
    const b = node.randomSecretKey()

    expect(a).not.toEqual(b)
    expect(wasm.keygen(a.slice(0, 48)).secretKey).toEqual(a)
  })

  test('behavior: install routes the public API and uninstall restores it', async () => {
    await SlhDsaSha2_128s.install({ backend: 'node:crypto' })
    const privateKey = Core.randomPrivateKey({ as: 'Bytes' })
    const publicKey = Core.getPublicKey({ privateKey })
    const a = Core.sign({ payload, privateKey })
    const b = Core.sign({ payload, privateKey })

    expect(overrides.SlhDsaSha2_128s).toBeDefined()
    expect(a).not.toBe(b)
    expect(Core.verify({ payload, publicKey, signature: a })).toBe(true)
    expect(Core.verify({ payload, publicKey, signature: b })).toBe(true)

    SlhDsaSha2_128s.uninstall()

    expect(overrides.SlhDsaSha2_128s).toBeUndefined()
  })

  test('error: rejects invalid key sizes', async () => {
    const engine = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })

    expect(() =>
      engine.sign(payload, new Uint8Array(63), { extraEntropy: true }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s private key must be 64 bytes, got 63]`,
    )
    expect(() =>
      engine.verify(new Uint8Array(7856), payload, new Uint8Array(31), {}),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s public key must be 32 bytes, got 31]`,
    )
  })
})

describe('unsupported runtimes', () => {
  test('error: rejects a parameter set node:crypto does not recognize', async () => {
    await expect(
      slhDsa.engine({
        fallback: defaults,
        n: 16,
        name: 'SLH-DSA-SHA2-128s',
        oid: 0x14,
        signatureSize: 7856,
        type: 'slh-dsa-sha2-999s',
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.UnsupportedError: node:crypto in this runtime does not support SLH-DSA-SHA2-128s.

      SLH-DSA needs Node.js 24.8 or later, built with OpenSSL 3.5 or later, or the optional fastslhdsa peer dependency.]
    `)
  })

  test.runIf(!supported)(
    'error: install rejects and keeps the default',
    async () => {
      await expect(
        SlhDsaSha2_128s.install({ backend: 'node:crypto' }),
      ).rejects.toThrow(SlhDsaSha2_128s.UnsupportedError)
      expect(overrides.SlhDsaSha2_128s).toBeUndefined()
    },
  )
})

// fastslhdsa is an optional peer dependency (`pnpm fastslhdsa:setup`).
// `FASTSLHDSA=1`, set by its CI job, runs its tests even when it fails to load.
const fastslhdsa =
  process.env.FASTSLHDSA === '1' ||
  (await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' }).then(
    () => true,
    () => false,
  ))

describe.runIf(fastslhdsa)('engine: fastslhdsa', () => {
  test('behavior: matches the reference keys and deterministic signatures', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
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
    // Explicit entropy falls back to the default and gives its exact bytes.
    // A function, because noble 0.4 zeroes the caller's entropy.
    const extraEntropy = () => new Uint8Array(16).fill(9)
    expect(
      fast.sign(payload, secretKey, { extraEntropy: extraEntropy() }),
    ).toEqual(wasm.sign(payload, secretKey, { extraEntropy: extraEntropy() }))
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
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

  test('behavior: threaded signatures match the reference', async () => {
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(3))
    const context = Uint8Array.of(1, 2, 3)
    const deterministic = [
      { extraEntropy: false },
      { context, extraEntropy: false, prehash: 'sha256' },
    ] as const

    for (const threads of [4, 'auto'] as const) {
      const fast = await SlhDsaSha2_128s.engine({ threads })
      for (const options of deterministic)
        expect(fast.sign(payload, secretKey, options)).toEqual(
          wasm.sign(payload, secretKey, options),
        )
      const hedged = fast.sign(payload, secretKey, { extraEntropy: true })
      const prehashed = fast.sign(payload, secretKey, {
        extraEntropy: true,
        prehash: 'sha256',
      })
      expect([
        wasm.verify(hedged, payload, publicKey, {}),
        wasm.verify(prehashed, payload, publicKey, { prehash: 'sha256' }),
      ]).toEqual([true, true])
    }
    // @ts-expect-error node:crypto signs on one thread.
    SlhDsaSha2_128s.engine({ backend: 'node:crypto', threads: 4 }).catch(
      () => {},
    )
  })

  test('behavior: random secret keys are valid', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const secretKey = fast.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 48)).secretKey).toEqual(secretKey)
  })

  test('behavior: is the default and serves the public API', async () => {
    const engine = await SlhDsaSha2_128s.engine()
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
    await SlhDsaSha2_128s.install()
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
      SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.UnsupportedError: fastslhdsa is not available for SLH-DSA-SHA2-128s.

      Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:
      pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"]
    `)
  })
})
