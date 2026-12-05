import { SlhDsaShake128s as Core, Hash, Hex } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { overrides } from '../../core/internal/slhDsa.js'
import * as SlhDsaShake128s from '../SlhDsaShake128s.js'

const seed = Uint8Array.from({ length: 48 }, (_, i) => i)
// Noble keygen output for `seed`, precomputed because noble takes seconds per key.
const keys = {
  publicKey: Hex.toBytes(
    '0x202122232425262728292a2b2c2d2e2f89fd81fdbb5b94129b14761bdc6bf682',
  ),
  secretKey: Hex.toBytes(
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f89fd81fdbb5b94129b14761bdc6bf682',
  ),
}
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

afterEach(() => SlhDsaShake128s.uninstall())

describe('engine', () => {
  test('behavior: exposes the expensive primitives', async () => {
    const engine = await SlhDsaShake128s.engine()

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
    const engine = await SlhDsaShake128s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })

  test('behavior: random secret keys are valid and distinct', async () => {
    const engine = await SlhDsaShake128s.engine()
    const a = engine.randomSecretKey()
    const b = engine.randomSecretKey()

    expect(a).not.toEqual(b)
    expect(engine.keygen(a.slice(0, 48)).secretKey).toEqual(a)
  })

  test('error: rejects invalid input sizes', async () => {
    const engine = await SlhDsaShake128s.engine()

    expect(() =>
      engine.keygen(new Uint8Array(47)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHAKE-128s seed must be 48 bytes, got 47]`,
    )
    expect(() =>
      engine.sign(payload, keys.secretKey, {
        extraEntropy: new Uint8Array(32),
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: SLH-DSA-SHAKE-128s extra entropy must be 16 bytes, got 32]`,
    )
  })
})

describe('install', () => {
  test('behavior: matches the noble default through the public API', async () => {
    // `Core.fromPrf` of 32 `0x01` bytes on the noble default engine, precomputed.
    const privateKey = Hex.toBytes(
      '0x9f9284cb2c08af86c15a04d6c0a88d4c060b8637c6b2d1ac05988aeed519b76cfbf57d6ef23a1eb5d80fd77267fed57faa353f68ede76bf5f28aa348e89a19cf',
    )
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

    await SlhDsaShake128s.install()

    expect(Core.fromPrf(new Uint8Array(32).fill(1), { as: 'Bytes' })).toEqual(
      privateKey,
    )
    const signatures = cases().map((options) =>
      Core.sign({ as: 'Bytes', extraEntropy: false, privateKey, ...options }),
    )
    // SHA-256 of each signature from the noble default engine for the same inputs, precomputed
    // because noble takes seconds per signature.
    expect(
      signatures.map((signature) => Hash.sha256(signature, { as: 'Hex' })),
    ).toEqual([
      '0xeb552b9fca1e10850981313fb4ba719de34e86f3cb6d31b891390cca4e65d890',
      '0xca55c22018cb0c4357796c0617e962ca05aa97b1f27662a9b12a4c91923f0150',
      '0x51bcd7897261ef5fc409e2600f42f4c208c23d455dedbcdf66ca9c2c192c9642',
      '0xf12a0a202e98cb9a316e149e427224f39c984ea11dbfe83754bc25d1ef452f79',
      '0xa148463c468499b9a87b7ada36a4565f64247150faf72d3531b64e3dea49b0b9',
      '0x4a5b72302801464316d844e774628dc783bd115fa25d7190fa40fd827c5a5353',
      '0xffea3cc0c6d94f88d94387054d6d416fd92d7109f5788514572182184290f19d',
      '0x308f52ee010a252a76447de1acc58b1d4d141a2b620db371ba2e2e4ac6886a2b',
      '0x915d374e5acd7d6442fcc99a3b518cb63be09faac67bda79f061d67d83bd702c',
    ])
    const publicKey = Core.getPublicKey({ privateKey })
    for (const [i, options] of cases().entries()) {
      const signature = signatures[i]!
      expect(Core.verify({ ...options, publicKey, signature })).toBe(true)
      const bad = signature.slice()
      bad[signature.length - 1]! ^= 1
      expect(Core.verify({ ...options, publicKey, signature: bad })).toBe(false)
    }
  })

  test('behavior: uninstall restores the default', async () => {
    await SlhDsaShake128s.install()
    expect(overrides.SlhDsaShake128s).toBeDefined()

    SlhDsaShake128s.uninstall()

    expect(overrides.SlhDsaShake128s).toBeUndefined()
  })
})
