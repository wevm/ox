import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, MlDsa87 as Core, type Hex } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import { overrides } from '../../core/internal/mlDsa87.js'
import * as MlDsa87 from '../MlDsa87.js'

const vector = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../test/core/mlDsa87Signature.json'),
    'utf8',
  ),
) as {
  context: Hex.Hex | string
  payload: Hex.Hex
  privateKey: Hex.Hex
  publicKey: Hex.Hex
  signature: Hex.Hex
}

const seed = Uint8Array.from({ length: 32 }, (_, i) => i)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

afterEach(() => MlDsa87.uninstall())

describe('engine', () => {
  test('behavior: exposes the expensive primitives', async () => {
    const engine = await MlDsa87.engine()

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "getPublicKey",
        "sign",
        "verify",
      ]
    `)
  })

  test('behavior: matches noble keygen', async () => {
    const engine = await MlDsa87.engine()

    expect(engine.getPublicKey(seed)).toEqual(Core.noble.keygen(seed).publicKey)
  })

  test('error: rejects invalid input sizes', async () => {
    const engine = await MlDsa87.engine()

    expect(() =>
      engine.getPublicKey(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: ML-DSA-87 private key must be 32 bytes, got 31]`,
    )
    expect(() =>
      engine.sign(payload, seed, { extraEntropy: new Uint8Array(16) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: ML-DSA-87 extra entropy must be 32 bytes, got 16]`,
    )
    expect(() =>
      engine.sign(payload, seed, {
        context: new Uint8Array(256),
        extraEntropy: false,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: ML-DSA-87 context must be at most 255 bytes, got 256]`,
    )
  })

  test('behavior: a malformed signature does not verify', async () => {
    const engine = await MlDsa87.engine()
    const publicKey = engine.getPublicKey(seed)

    expect(engine.verify(new Uint8Array(4626), payload, publicKey, {})).toBe(
      false,
    )
  })
})

describe('install', () => {
  test('behavior: matches the noble default through the public API', async () => {
    const privateKey = Core.fromPrf(new Uint8Array(32).fill(1), {
      as: 'Bytes',
    })
    // A function, so each run gets fresh entropy buffers.
    const cases = () =>
      [
        { payload: new Uint8Array(0) },
        { payload: new Uint8Array(1000).fill(3) },
        { context: Uint8Array.of(1, 2, 3), payload },
        { context: new Uint8Array(255).fill(5), payload },
        { extraEntropy: new Uint8Array(32).fill(9), payload },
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
    const noblePublicKey = Core.getPublicKey({ privateKey })
    const noble = sign()

    await MlDsa87.install()

    expect(Core.getPublicKey({ privateKey })).toEqual(noblePublicKey)
    const wasm = sign()
    expect(wasm).toEqual(noble)
    for (const [i, options] of cases().entries()) {
      const signature = wasm[i]!
      expect(
        Core.verify({ ...options, publicKey: noblePublicKey, signature }),
      ).toBe(true)
      const bad = signature.slice()
      bad[signature.length - 1]! ^= 1
      expect(
        Core.verify({ ...options, publicKey: noblePublicKey, signature: bad }),
      ).toBe(false)
    }
  })

  test('behavior: matches the cross-implementation vector', async () => {
    await MlDsa87.install()

    const context = Bytes.fromString(vector.context)
    expect(Core.getPublicKey({ privateKey: vector.privateKey })).toBe(
      vector.publicKey,
    )
    expect(
      Core.sign({
        context,
        extraEntropy: false,
        payload: vector.payload,
        privateKey: vector.privateKey,
      }),
    ).toBe(vector.signature)
    expect(
      Core.verify({
        context,
        payload: vector.payload,
        publicKey: vector.publicKey,
        signature: vector.signature,
      }),
    ).toBe(true)
  })

  test('behavior: hedged signatures verify under both implementations', async () => {
    const privateKey = Core.randomPrivateKey()
    const publicKey = Core.getPublicKey({ privateKey })

    await MlDsa87.install()
    const signature = Core.sign({ extraEntropy: true, payload, privateKey })
    expect(Core.verify({ payload, publicKey, signature })).toBe(true)

    MlDsa87.uninstall()
    expect(Core.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: uninstall restores the default', async () => {
    await MlDsa87.install()
    expect(overrides.MlDsa87).toBeDefined()

    MlDsa87.uninstall()

    expect(overrides.MlDsa87).toBeUndefined()
  })
})
