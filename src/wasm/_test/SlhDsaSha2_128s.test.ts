import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { Engine, SlhDsaSha2_128s as Core } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as SlhDsaSha2_128s from '../SlhDsaSha2_128s.js'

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

  test(
    'behavior: matches noble pure signing across payloads and contexts',
    { timeout: 120_000 },
    async () => {
      const engine = await SlhDsaSha2_128s.engine()
      const entropy = new Uint8Array(16).fill(9)

      for (const [message, options] of [
        [new Uint8Array(0), {}],
        [new Uint8Array(1000).fill(3), {}],
        [payload, { context: Uint8Array.of(1, 2, 3) }],
        [payload, { context: new Uint8Array(255).fill(5) }],
        [payload, { extraEntropy: entropy }],
      ] as const) {
        const signature = engine.sign(message, keys.secretKey, {
          extraEntropy: false,
          ...options,
        })

        expect(signature).toEqual(
          slh_dsa_sha2_128s.sign(message, keys.secretKey, {
            extraEntropy: false,
            ...options,
          }),
        )
        expect(
          engine.verify(signature, message, keys.publicKey, {
            context: options.context,
          }),
        ).toBe(true)
      }
    },
  )

  test(
    'behavior: matches noble HashSLH-DSA for every prehash',
    { timeout: 120_000 },
    async () => {
      const engine = await SlhDsaSha2_128s.engine()
      const context = Uint8Array.of(7)

      for (const prehash of [
        'sha256',
        'sha512',
        'shake128',
        'shake256',
      ] as const) {
        const signature = engine.sign(payload, keys.secretKey, {
          context,
          extraEntropy: false,
          prehash,
        })

        // The default engine is noble, so this compares against noble's
        // HashSLH-DSA, including its OID and digest framing.
        expect(signature).toEqual(
          Core.sign({
            as: 'Bytes',
            context,
            extraEntropy: false,
            payload,
            prehash,
            privateKey: keys.secretKey,
          }),
        )
        expect(
          engine.verify(signature, payload, keys.publicKey, {
            context,
            prehash,
          }),
        ).toBe(true)
        expect(
          engine.verify(signature, payload, keys.publicKey, { context }),
        ).toBe(false)
      }
    },
  )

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

  test(
    'behavior: installs through Engine and serves the public API',
    { timeout: 120_000 },
    async () => {
      const wasm = await SlhDsaSha2_128s.engine()
      const privateKey = Core.fromPrf(new Uint8Array(32), { as: 'Bytes' })

      const signature = Engine.with({ SlhDsaSha2_128s: wasm }, () =>
        Core.sign({ as: 'Bytes', extraEntropy: false, payload, privateKey }),
      )

      expect(signature).toEqual(
        Core.sign({ as: 'Bytes', extraEntropy: false, payload, privateKey }),
      )
      expect(
        Engine.with({ SlhDsaSha2_128s: wasm }, () =>
          Core.fromPrf(new Uint8Array(32), { as: 'Bytes' }),
        ),
      ).toEqual(privateKey)
    },
  )
})
