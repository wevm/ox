import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hex, SlhDsaShake256s } from 'ox'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Wasm from '../../wasm/SlhDsaShake256s.js'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaShake256s.fromSeed(seed)
const publicKey = SlhDsaShake256s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../test/core/slhDsaShake256sSignature.json'),
    'utf8',
  ),
) as {
  context: string
  payload: Hex.Hex
  publicKey: Hex.Hex
  signature: Hex.Hex
}

describe('SlhDsaShake256s', () => {
  test('key sizes & derivation', { timeout: 60_000 }, () => {
    expect(Hex.size(privateKey)).toBe(SlhDsaShake256s.privateKeySize)
    expect(Hex.size(publicKey)).toBe(SlhDsaShake256s.publicKeySize)
    expect(publicKey).toBe(fixture.publicKey)
    expect(SlhDsaShake256s.fromPrf(seed)).not.toBe(privateKey)
    expect(() => SlhDsaShake256s.fromPrf(new Uint8Array(31))).toThrow(
      SlhDsaShake256s.InvalidPrfSizeError,
    )
    expect(() => SlhDsaShake256s.fromSeed(new Uint8Array(31))).toThrow(
      SlhDsaShake256s.InvalidSeedSizeError,
    )
  })

  test('HashSLH-DSA (SHAKE256-512 prehash) verification', () => {
    const ctx = Bytes.fromString(fixture.context)
    const { signature } = fixture
    expect(Hex.size(signature)).toBe(SlhDsaShake256s.signatureSize)
    expect(
      SlhDsaShake256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'shake256',
        publicKey,
        signature,
      }),
    ).toBe(true)
    expect(
      SlhDsaShake256s.verify({
        context: ctx,
        payload: '0xdeadbeee',
        prehash: 'shake256',
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake256s.verify({
        context: Bytes.fromString('tempo:message:v1'),
        payload: fixture.payload,
        prehash: 'shake256',
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: false,
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'shake256',
        publicKey: new Uint8Array(63),
        signature,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake256s.verify({
        context: ctx,
        payload: fixture.payload,
        prehash: 'shake256',
        publicKey,
        signature: new Uint8Array(10),
      }),
    ).toBe(false)
  })

  test('sign input validation', () => {
    expect(() =>
      SlhDsaShake256s.sign({
        payload,
        privateKey: new Uint8Array(127),
      }),
    ).toThrow(SlhDsaShake256s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaShake256s.sign({
        context: new Uint8Array(256),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaShake256s.InvalidContextSizeError)
    expect(() =>
      SlhDsaShake256s.sign({
        extraEntropy: new Uint8Array(31),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaShake256s.InvalidExtraEntropySizeError)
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
    const signer = SlhDsaShake256s.createSigner({ privateKey: buffer })
    const signature = signer.sign({ payload })
    signer.close()
    expect(Hex.fromBytes(buffer)).toBe(privateKey)

    const other = SlhDsaShake256s.createSigner({ privateKey: buffer })
    buffer.fill(0)
    expect(other.sign({ payload })).toBe(signature)
    other.close()
  })

  test('behavior: signs like sign, from a private key or its seed', () => {
    const fromKey = SlhDsaShake256s.createSigner({ privateKey })
    const fromSeed = SlhDsaShake256s.createSigner({ seed })
    expect(fromKey.publicKey).toBe(publicKey)
    expect(fromSeed.publicKey).toBe(publicKey)

    const context = Bytes.fromString('context')
    for (const options of [{}, { context, prehash: true }] as const) {
      const signature = SlhDsaShake256s.sign({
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
      SlhDsaShake256s.verify({ payload, publicKey, signature: hedged }),
    ).toBe(true)

    fromKey.close()
    fromSeed.close()
  })

  test('behavior: signing after close throws', () => {
    const signer = SlhDsaShake256s.createSigner({ privateKey })
    signer.close()
    signer.close()
    expect(() => signer.sign({ payload })).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsaShake256s.SignerClosedError: Signer is closed.]`,
    )
  })

  test('error: invalid inputs', () => {
    expect(() =>
      SlhDsaShake256s.createSigner({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaShake256s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaShake256s.createSigner({ seed: new Uint8Array(31) }),
    ).toThrow(SlhDsaShake256s.InvalidSeedSizeError)
    const signer = SlhDsaShake256s.createSigner({ privateKey })
    expect(() =>
      signer.sign({ context: new Uint8Array(256), payload }),
    ).toThrow(SlhDsaShake256s.InvalidContextSizeError)
    expect(() =>
      signer.sign({ extraEntropy: new Uint8Array(15), payload }),
    ).toThrow(SlhDsaShake256s.InvalidExtraEntropySizeError)
    signer.close()
  })
})
