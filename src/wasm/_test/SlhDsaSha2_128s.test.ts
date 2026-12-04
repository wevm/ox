import { SlhDsaSha2_128s as Core } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { overrides } from '../../core/internal/slhDsa.js'
import * as SlhDsaSha2_128s from '../SlhDsaSha2_128s.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
const keys = Core.noble.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

afterEach(() => SlhDsaSha2_128s.uninstall())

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
    expect(Core.noble.keygen(a.slice(0, 48)).secretKey).toEqual(a)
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
        extraEntropy: new Uint8Array(32),
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHA2-128s extra entropy must be 16 bytes, got 32]`,
    )
  })
})

describe('install', () => {
  test(
    'behavior: matches the noble default through the public API',
    { timeout: 300_000 },
    async () => {
      const privateKey = Core.fromPrf(new Uint8Array(32).fill(1), {
        as: 'Bytes',
      })
      // A function, because noble 0.4 zeroes the caller's entropy after signing.
      const cases = () =>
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
      const sign = () =>
        cases().map((options) =>
          Core.sign({
            as: 'Bytes',
            extraEntropy: false,
            privateKey,
            ...options,
          }),
        )
      const noble = sign()

      await SlhDsaSha2_128s.install()

      expect(Core.fromPrf(new Uint8Array(32).fill(1), { as: 'Bytes' })).toEqual(
        privateKey,
      )
      const wasm = sign()
      expect(wasm).toEqual(noble)
      const publicKey = Core.getPublicKey({ privateKey })
      for (const [i, options] of cases().entries()) {
        const signature = wasm[i]!
        expect(Core.verify({ ...options, publicKey, signature })).toBe(true)
        const bad = signature.slice()
        bad[signature.length - 1]! ^= 1
        expect(Core.verify({ ...options, publicKey, signature: bad })).toBe(
          false,
        )
      }
    },
  )

  test('behavior: uninstall restores the default', async () => {
    await SlhDsaSha2_128s.install()
    expect(overrides.SlhDsaSha2_128s).toBeDefined()

    SlhDsaSha2_128s.uninstall()

    expect(overrides.SlhDsaSha2_128s).toBeUndefined()
  })
})
