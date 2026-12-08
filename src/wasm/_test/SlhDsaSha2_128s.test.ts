import { SlhDsaSha2_128s as Core, Hash, Hex } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { overrides } from '../../core/internal/slhDsa.js'
import { load } from '../internal/slhdsa.js'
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

    expect(Hex.fromBytes(signature)).toBe(
      Core.sign({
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
})

describe('install', () => {
  test('behavior: matches the noble default through the public API', async () => {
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

    await SlhDsaSha2_128s.install()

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
      '0xdc98381c721e9abd44c1ab20e742ef0e066fa9854231e229cc39d031dda286bc',
      '0xfdadaf8d843ab60188c6c4154b3008e40f2bd31acb1cb17b5567c286dbf3f8d5',
      '0xa2fab097f4cbf1f671ee62c1facde44ea110318680f42487c796206e14cd5dda',
      '0xd7e569bc6b839cc88180248c06c259094ab63a587a744556d3cb70fc8af8d32f',
      '0xbf94c554b53a0501f78fcaf16cb763f27aac922fe14d8efb28ced6c5b868a9aa',
      '0x81b28a79883f0cd9f2a110cf5682b65d98422308fa499c5614524287d59aeef1',
      '0xd3af3abb12a57e1a208aa3fc006aad866808b8a7fbaee80a9d689ca58cb28125',
      '0x4e9dac618c90b96871981add73d409a53d9c77c91bc37260696c6864ab73217e',
      '0x1c36544a93d3d2d583f2bd68f28b0d77ea8da2621743544f3977688cc5d3eb52',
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
    await SlhDsaSha2_128s.install()
    expect(overrides.SlhDsaSha2_128s).toBeDefined()

    SlhDsaSha2_128s.uninstall()

    expect(overrides.SlhDsaSha2_128s).toBeUndefined()
  })
})
