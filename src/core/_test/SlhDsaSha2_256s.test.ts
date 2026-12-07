import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hex, SlhDsaSha2_256s } from 'ox'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Wasm from '../../wasm/SlhDsaSha2_256s.js'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaSha2_256s.fromSeed(seed)
const publicKey = SlhDsaSha2_256s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../test/core/slhDsaSha2_256sSignature.json'),
    'utf8',
  ),
) as {
  context: string
  payload: Hex.Hex
  publicKey: Hex.Hex
  pureSignature: Hex.Hex
  signature: Hex.Hex
}

describe('SlhDsaSha2_256s', () => {
  test('key sizes & derivation', { timeout: 60_000 }, () => {
    expect(Hex.size(privateKey)).toBe(SlhDsaSha2_256s.privateKeySize)
    expect(Hex.size(publicKey)).toBe(SlhDsaSha2_256s.publicKeySize)
    expect(publicKey).toBe(fixture.publicKey)
    expect(SlhDsaSha2_256s.fromPrf(seed)).not.toBe(privateKey)
    expect(() => SlhDsaSha2_256s.fromPrf(new Uint8Array(31))).toThrow(
      SlhDsaSha2_256s.InvalidPrfSizeError,
    )
    expect(() => SlhDsaSha2_256s.fromSeed(new Uint8Array(31))).toThrow(
      SlhDsaSha2_256s.InvalidSeedSizeError,
    )
  })

  test('HashSLH-DSA (SHA2-512 prehash) verification', () => {
    const ctx = Bytes.fromString(fixture.context)
    const { signature } = fixture
    expect(Hex.size(signature)).toBe(SlhDsaSha2_256s.signatureSize)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'sha512',
        publicKey,
        signature,
      }),
    ).toBe(true)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: '0xdeadbeee',
        prehash: 'sha512',
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaSha2_256s.verify({
        context: Bytes.fromString('tempo:message:v1'),
        payload: fixture.payload,
        prehash: 'sha512',
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: false,
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'sha512',
        publicKey: new Uint8Array(63),
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'sha512',
        publicKey,
        signature: new Uint8Array(10),
      }),
    ).toBe(false)
  })

  test('verifies a pure SLH-DSA signature from OpenSSL', () => {
    const ctx = Bytes.fromString(fixture.context)
    const { pureSignature } = fixture
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        publicKey,
        signature: pureSignature,
      }),
    ).toBe(true)
    expect(
      SlhDsaSha2_256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'sha512',
        publicKey,
        signature: pureSignature,
      }),
    ).toBe(false)
  })

  test('sign input validation', () => {
    expect(() =>
      SlhDsaSha2_256s.sign({
        payload,
        privateKey: new Uint8Array(127),
      }),
    ).toThrow(SlhDsaSha2_256s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaSha2_256s.sign({
        context: new Uint8Array(256),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaSha2_256s.InvalidContextSizeError)
    expect(() =>
      SlhDsaSha2_256s.sign({
        extraEntropy: new Uint8Array(31),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaSha2_256s.InvalidExtraEntropySizeError)
  })
})

// Signers wrap the installed engine, so these tests sign through ox/wasm.
describe('createSigner', () => {
  beforeAll(async () => {
    await Wasm.install()
  })
  afterAll(() => Wasm.uninstall())

  test('behavior: holds its own copy of a Buffer private key', () => {
    const buffer = Buffer.from(Hex.toBytes(privateKey))
    const signer = SlhDsaSha2_256s.createSigner({ privateKey: buffer })
    const signature = signer.sign({ payload })
    signer.close()
    expect(Hex.fromBytes(buffer)).toBe(privateKey)

    const other = SlhDsaSha2_256s.createSigner({ privateKey: buffer })
    buffer.fill(0)
    expect(other.sign({ payload })).toBe(signature)
    other.close()
  })

  test('behavior: signs like sign, from a private key or its seed', () => {
    const fromKey = SlhDsaSha2_256s.createSigner({ privateKey })
    const fromSeed = SlhDsaSha2_256s.createSigner({ seed })
    expect(fromKey.publicKey).toBe(publicKey)
    expect(fromSeed.publicKey).toBe(publicKey)

    const context = Bytes.fromString('context')
    for (const options of [{}, { context, prehash: true }] as const) {
      const signature = SlhDsaSha2_256s.sign({
        ...options,
        payload,
        privateKey,
      })
      expect(fromKey.sign({ ...options, payload })).toBe(signature)
      expect(fromSeed.sign({ ...options, as: 'Bytes', payload })).toEqual(
        Hex.toBytes(signature),
      )
    }
    const hedged = fromKey.sign({ extraEntropy: true, payload })
    expect(
      SlhDsaSha2_256s.verify({ payload, publicKey, signature: hedged }),
    ).toBe(true)

    fromKey.close()
    fromSeed.close()
  })

  test('behavior: signing after close throws', () => {
    const signer = SlhDsaSha2_256s.createSigner({ privateKey })
    signer.close()
    signer.close()
    expect(() => signer.sign({ payload })).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsaSha2_256s.SignerClosedError: Signer is closed.]`,
    )
  })

  test('error: invalid inputs', () => {
    expect(() =>
      SlhDsaSha2_256s.createSigner({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaSha2_256s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaSha2_256s.createSigner({ seed: new Uint8Array(31) }),
    ).toThrow(SlhDsaSha2_256s.InvalidSeedSizeError)
    const signer = SlhDsaSha2_256s.createSigner({ privateKey })
    expect(() =>
      signer.sign({ context: new Uint8Array(256), payload }),
    ).toThrow(SlhDsaSha2_256s.InvalidContextSizeError)
    expect(() =>
      signer.sign({ extraEntropy: new Uint8Array(15), payload }),
    ).toThrow(SlhDsaSha2_256s.InvalidExtraEntropySizeError)
    signer.close()
  })
})
