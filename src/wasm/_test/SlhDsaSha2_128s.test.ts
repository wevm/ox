import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { Engine, Hash, SlhDsaSha2_128s as Core } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaSha2_128s from '../SlhDsaSha2_128s.js'
import { load } from '../internal/slhdsa.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
const keys = slh_dsa_sha2_128s.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

describe('engine', () => {
  test('behavior: exposes the expensive primitives', async () => {
    const engine = await SlhDsaSha2_128s.engine()

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "keygen",
        "randomSecretKey",
        "sign",
        "verify",
      ]
    `)
  })

  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaSha2_128s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test('behavior: random secret keys are valid and distinct', async () => {
    const engine = await SlhDsaSha2_128s.engine()
    const a = engine.randomSecretKey()
    const b = engine.randomSecretKey()

    expect(a).not.toEqual(b)
    expect(slh_dsa_sha2_128s.keygen(a.slice(0, 48)).secretKey).toEqual(a)
  })

  test('behavior: matches noble signatures for every input shape', async () => {
    const engine = await SlhDsaSha2_128s.engine()
    const context = Uint8Array.of(7)
    const cases = [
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

    const signatures = cases.map(([message, options]) =>
      engine.sign(message, keys.secretKey, { extraEntropy: false, ...options }),
    )

    // SHA-256 of each signature from `@noble/post-quantum` 0.6.1 (through Ox's default engine),
    // precomputed because noble takes seconds per signature.
    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual([
      '0x4ab4571baffaa314211ff751bc123c522c23150f566aa02bdda3a25fffe04fb4',
      '0xb52b8c129c31a4b4506c89fcba49565709246d90034b296183c56b71d192d6b7',
      '0x41d6205cbd17d08885052efec233b0bf1b5a2e26a0f9f3a3fb19c72b465a0e36',
      '0xe21ec36ad8ff5d4e2d2399cdfa8fe904f5e16cc0f920620733950fb954cf6348',
      '0x4eeac53f2954508a5233c481ed3c389083152b045ccea1a0251f1fa23864fbd2',
      '0x0fa0faf230fd8d2a19215652911f9fe1a6ab01fae3be0157efd62c77c436905f',
      '0x05fb8e8cc233bcc20b824a10ce38c1adc7102433f76a8856390dbaaeca0d4768',
      '0x39449304ac636975ac64ee0152da44d5d2d70b84886f266f3bc61d90d137a889',
      '0x923c4837f956a7b582bd4d1cca19f344df765cc7552abf6572dd0d3e805c1c5f',
    ])
    for (const [i, [message, options]] of cases.entries()) {
      const signature = signatures[i]!
      const { context, prehash } = options as {
        context?: Uint8Array
        prehash?: 'sha256' | 'sha512' | 'shake128' | 'shake256'
      }
      expect(
        engine.verify(signature, message, keys.publicKey, { context, prehash }),
      ).toBe(true)
      if (prehash)
        expect(
          engine.verify(signature, message, keys.publicKey, { context }),
        ).toBe(false)
    }
  })

  test('behavior: rejects corrupted signatures, wrong contexts, and wrong keys', async () => {
    const engine = await SlhDsaSha2_128s.engine()
    const signature = engine.sign(payload, keys.secretKey, {
      extraEntropy: true,
    })
    const other = slh_dsa_sha2_128s.keygen(new Uint8Array(48).fill(1))

    expect(slh_dsa_sha2_128s.verify(signature, payload, keys.publicKey)).toBe(
      true,
    )
    for (const index of [0, 15, 16, 4000, 7855]) {
      const bad = signature.slice()
      bad[index]! ^= 1
      expect(engine.verify(bad, payload, keys.publicKey, {})).toBe(false)
    }
    expect(
      engine.verify(signature, payload, keys.publicKey, {
        context: Uint8Array.of(1),
      }),
    ).toBe(false)
    expect(engine.verify(signature, payload, other.publicKey, {})).toBe(false)
    expect(engine.verify(signature.slice(1), payload, keys.publicKey, {})).toBe(
      false,
    )
  })

  test('error: rejects invalid input sizes', async () => {
    const engine = await SlhDsaSha2_128s.engine()

    expect(() =>
      engine.keygen(new Uint8Array(47)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s seed must be 48 bytes, got 47]`,
    )
    expect(() =>
      engine.sign(payload, keys.secretKey, {
        context: new Uint8Array(256),
        extraEntropy: false,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s context must be at most 255 bytes, got 256]`,
    )
    expect(() =>
      engine.sign(payload, keys.secretKey, {
        extraEntropy: new Uint8Array(32),
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s extra entropy must be 16 bytes, got 32]`,
    )
  })

  test('error: rejects unknown prehash names', async () => {
    const engine = await SlhDsaSha2_128s.engine()
    const signature = engine.sign(payload, keys.secretKey, {
      extraEntropy: false,
    })

    expect(() =>
      engine.sign(payload, keys.secretKey, {
        extraEntropy: false,
        prehash: 'md5' as never,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "md5" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
    expect(() =>
      engine.verify(signature, payload, keys.publicKey, {
        prehash: 'toString' as never,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "toString" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
  })

  test('behavior: runs payloads above the WASM limit on the default implementation', async () => {
    const engine = await SlhDsaSha2_128s.engine()
    const { exports } = (await load()) as unknown as {
      exports: { memory: WebAssembly.Memory }
    }
    const before = exports.memory.buffer.byteLength
    // Larger than both the 1 MiB limit and the memory already reserved, so a copy
    // into WASM would have to grow it.
    const large = new Uint8Array(Math.max(2 ** 20, before) + 1).fill(3)

    const signature = engine.sign(large, keys.secretKey, {
      extraEntropy: false,
      prehash: 'sha256',
    })

    expect(signature).toEqual(
      Core.sign({
        as: 'Bytes',
        extraEntropy: false,
        payload: large,
        prehash: 'sha256',
        privateKey: keys.secretKey,
      }),
    )
    expect(
      engine.verify(signature, large, keys.publicKey, { prehash: 'sha256' }),
    ).toBe(true)
    expect(exports.memory.buffer.byteLength).toBe(before)
  }, 60_000)

  test('behavior: installs through Engine and serves the public API', async () => {
    const wasm = await SlhDsaSha2_128s.engine()
    const privateKey = Core.fromPrf(new Uint8Array(32), { as: 'Bytes' })

    const [derived, signature] = Engine.with({ SlhDsaSha2_128s: wasm }, () => [
      Core.fromPrf(new Uint8Array(32), { as: 'Bytes' }),
      Core.sign({ as: 'Bytes', extraEntropy: false, payload, privateKey }),
    ])

    expect(derived).toEqual(privateKey)
    // SHA-256 of noble's signature for the same inputs, precomputed.
    expect(Hash.sha256(signature, { as: 'Hex' })).toBe(
      '0xc9c7711f92b36521c2a32033bc6fd7baba638340b03a28597675394fda458c39',
    )
  })
})
