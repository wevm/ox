import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { Engine, Hash, SlhDsaSha2_128s as Core } from 'ox'
import { describe, expect, test } from 'vp/test'
import {
  signDefault,
  verifyDefault,
} from '../../core/internal/slhDsaSha2_128s.js'
import * as Wasm from '../../wasm/SlhDsaSha2_128s.js'
import * as slhDsa from '../internal/slhDsa.js'
import * as SlhDsaSha2_128s from '../SlhDsaSha2_128s.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
const keys = slh_dsa_sha2_128s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
const context = Uint8Array.of(7)

// The inputs, and SHA-256 of noble's deterministic signatures for them, from
// the `ox/wasm` suite. WASM reproduces those signatures in milliseconds.
const vectors = [
  [new Uint8Array(0), {}],
  [new Uint8Array(1000).fill(3), {}],
  [payload, { context: Uint8Array.of(1, 2, 3) }],
  [payload, { context: new Uint8Array(255).fill(5) }],
  [payload, { extraEntropy: new Uint8Array(16).fill(9) }],
  [payload, { context, prehash: 'sha256' }],
  [payload, { context, prehash: 'sha512' }],
  [payload, { context, prehash: 'shake128' }],
  [payload, { context, prehash: 'shake256' }],
] as const
const digests = [
  '0x4ab4571baffaa314211ff751bc123c522c23150f566aa02bdda3a25fffe04fb4',
  '0xb52b8c129c31a4b4506c89fcba49565709246d90034b296183c56b71d192d6b7',
  '0x41d6205cbd17d08885052efec233b0bf1b5a2e26a0f9f3a3fb19c72b465a0e36',
  '0xe21ec36ad8ff5d4e2d2399cdfa8fe904f5e16cc0f920620733950fb954cf6348',
  '0x4eeac53f2954508a5233c481ed3c389083152b045ccea1a0251f1fa23864fbd2',
  '0x0fa0faf230fd8d2a19215652911f9fe1a6ab01fae3be0157efd62c77c436905f',
  '0x05fb8e8cc233bcc20b824a10ce38c1adc7102433f76a8856390dbaaeca0d4768',
  '0x39449304ac636975ac64ee0152da44d5d2d70b84886f266f3bc61d90d137a889',
  '0x923c4837f956a7b582bd4d1cca19f344df765cc7552abf6572dd0d3e805c1c5f',
]

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' }).then(
  () => true,
  () => false,
)

type Options = {
  context?: Uint8Array | undefined
  prehash?: 'sha256' | 'sha512' | 'shake128' | 'shake256' | undefined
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
    const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()
    const signatures = vectors.map(([message, options]) =>
      wasm.sign(message, keys.secretKey, { extraEntropy: false, ...options }),
    )

    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual(digests)
    for (const [i, [message, options]] of vectors.entries()) {
      const signature = signatures[i]!
      const { context, prehash } = options as Options
      expect(
        node.verify(signature, message, keys.publicKey, { context, prehash }),
      ).toBe(true)
      expect(
        node.verify(signature, message, keys.publicKey, {
          context: Uint8Array.of(0xff),
          prehash,
        }),
      ).toBe(false)
      const bad = signature.slice()
      bad[i * 800]! ^= 1
      expect(
        node.verify(bad, message, keys.publicKey, { context, prehash }),
      ).toBe(false)
    }
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
    const wasm = await Wasm.engine()

    for (const [i, [message, options]] of vectors.slice(0, 4).entries()) {
      const { context } = options as Options
      // `false` asks for the deterministic variant, which Node cannot produce,
      // so the engine signs hedged either way.
      const extraEntropy = i % 2 === 0
      const signature = node.sign(message, keys.secretKey, {
        context,
        extraEntropy,
      })

      expect(signature.length).toBe(Core.signatureSize)
      expect(
        node.sign(message, keys.secretKey, { context, extraEntropy }),
      ).not.toEqual(signature)
      expect(
        verifyDefault(signature, message, keys.publicKey, { context }),
      ).toBe(true)
      expect(wasm.verify(signature, message, keys.publicKey, { context })).toBe(
        true,
      )
      expect(node.verify(signature, message, keys.publicKey, { context })).toBe(
        true,
      )
    }
  })

  test(
    'behavior: signs with explicit entropy on the default implementation',
    { timeout: 60_000 },
    async () => {
      const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
      const options = { extraEntropy: new Uint8Array(16).fill(9) }

      expect(
        Hash.sha256(node.sign(payload, keys.secretKey, options), { as: 'Hex' }),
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

  test('behavior: installs through Engine and serves the public API', async () => {
    const node = await SlhDsaSha2_128s.engine({ backend: 'node:crypto' })
    const privateKey = Core.fromPrf(new Uint8Array(32), { as: 'Bytes' })
    const publicKey = Core.getPublicKey({ privateKey })

    const [a, b] = Engine.with({ SlhDsaSha2_128s: node }, () => [
      Core.sign({ as: 'Bytes', payload, privateKey }),
      Core.sign({ as: 'Bytes', payload, privateKey }),
    ])

    expect(a).not.toEqual(b)
    expect(Core.verify({ payload, publicKey, signature: a })).toBe(true)
    expect(Core.verify({ payload, publicKey, signature: b })).toBe(true)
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
        fallback: { sign: signDefault, verify: verifyDefault },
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
  test('behavior: signs and verifies the noble signature vectors', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
    const signatures = vectors.map(([message, options]) =>
      fast.sign(message, keys.secretKey, { extraEntropy: false, ...options }),
    )

    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual(digests)
    for (const [i, [message, options]] of vectors.entries()) {
      const { context, prehash } = options as Options
      expect(
        fast.verify(signatures[i]!, message, keys.publicKey, {
          context,
          prehash,
        }),
      ).toBe(true)
    }
  })

  test('behavior: matches the reference keys and deterministic signatures', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
    const reference = wasm.keygen(seed)
    expect(fast.keygen!(seed)).toEqual(reference)

    const { secretKey } = reference
    for (const options of [
      { extraEntropy: false },
      { context, extraEntropy: false },
      { extraEntropy: false, prehash: 'sha256' },
      { context, extraEntropy: false, prehash: 'sha256' },
    ] as const)
      expect(fast.sign(payload, secretKey, options)).toEqual(
        wasm.sign(payload, secretKey, options),
      )
    // Explicit entropy falls back to the default and gives its exact bytes.
    const extraEntropy = new Uint8Array(16).fill(9)
    expect(fast.sign(payload, secretKey, { extraEntropy })).toEqual(
      wasm.sign(payload, secretKey, { extraEntropy }),
    )
  })

  test('behavior: hedged signatures verify under every engine', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(1))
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
      wasm.verify(prehashed, payload, publicKey, { prehash: 'sha256' }),
      fast.verify(prehashed, payload, publicKey, { prehash: 'sha256' }),
      fast.verify(prehashed, payload, publicKey, {}),
    ]).toEqual([
      SlhDsaSha2_128s.signatureSize,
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

  test('behavior: threaded signatures match the reference', async () => {
    const wasm = await Wasm.engine()
    const { publicKey, secretKey } = wasm.keygen(new Uint8Array(48).fill(3))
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
  })

  test('behavior: random secret keys are valid', async () => {
    const fast = await SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })
    const wasm = await Wasm.engine()
    const secretKey = fast.randomSecretKey()

    expect(wasm.keygen(secretKey.slice(0, 48)).secretKey).toEqual(secretKey)
  })

  test('behavior: is the default when installed', async () => {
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
  })
})

describe.runIf(!fastslhdsa)('engine: without fastslhdsa', () => {
  test('error: rejects the fastslhdsa backend', async () => {
    await expect(SlhDsaSha2_128s.engine({ backend: 'fastslhdsa' })).rejects
      .toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.UnsupportedError: fastslhdsa is not available for SLH-DSA-SHA2-128s.

      Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:
      pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"]
    `)
  })
})
