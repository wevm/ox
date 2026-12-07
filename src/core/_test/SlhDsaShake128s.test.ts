import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hex, Mnemonic, SlhDsaShake128s } from 'ox'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Wasm from '../../wasm/SlhDsaShake128s.js'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaShake128s.fromSeed(seed)
const publicKey = SlhDsaShake128s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

// Pure-JS SLH-DSA-SHAKE-128s signing takes tens of seconds, so tests verify
// signatures precomputed with `SlhDsaShake128s.sign` for `seed` and `payload`.
const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../test/core/slhDsaShake128sSignature.json'),
    'utf8',
  ),
) as {
  context: string
  publicKey: Hex.Hex
  pureSignature: Hex.Hex
  prehashSignature: Hex.Hex
}

describe('createKeyPair', () => {
  test('default', { timeout: 120_000 }, () => {
    const keyPair = SlhDsaShake128s.createKeyPair()
    expect(Hex.size(keyPair.privateKey)).toBe(SlhDsaShake128s.privateKeySize)
    expect(Hex.size(keyPair.publicKey)).toBe(SlhDsaShake128s.publicKeySize)
    expect(
      SlhDsaShake128s.getPublicKey({ privateKey: keyPair.privateKey }),
    ).toBe(keyPair.publicKey)
  })

  test('behavior: as Bytes', { timeout: 120_000 }, () => {
    const keyPair = SlhDsaShake128s.createKeyPair({ as: 'Bytes' })
    expect(keyPair.privateKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.privateKey).toHaveLength(SlhDsaShake128s.privateKeySize)
    expect(keyPair.publicKey).toHaveLength(SlhDsaShake128s.publicKeySize)
  })
})

describe('fromPrf', () => {
  test('deterministic and validates size', { timeout: 120_000 }, () => {
    const key1 = SlhDsaShake128s.fromPrf(seed)
    const key2 = SlhDsaShake128s.fromPrf(Bytes.fromHex(seed))
    expect(key1).toBe(key2)
    expect(Hex.size(key1)).toBe(SlhDsaShake128s.privateKeySize)
    expect(key1).not.toBe(privateKey)
    expect(() => SlhDsaShake128s.fromPrf(new Uint8Array(31))).toThrow(
      SlhDsaShake128s.InvalidPrfSizeError,
    )
    expect(() => SlhDsaShake128s.fromPrf(new Uint8Array(33))).toThrow(
      SlhDsaShake128s.InvalidPrfSizeError,
    )
  })
})

describe('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  test('matches fromSeed(Mnemonic.toSeed)', { timeout: 120_000 }, () => {
    const key = SlhDsaShake128s.fromMnemonic(mnemonic)
    expect(key).toBe(SlhDsaShake128s.fromSeed(Mnemonic.toSeed(mnemonic)))
  })
})

describe('fromSeed', () => {
  test('error: seed too short', () => {
    expect(() => SlhDsaShake128s.fromSeed(new Uint8Array(31))).toThrow(
      SlhDsaShake128s.InvalidSeedSizeError,
    )
  })
})

describe('getPublicKey', () => {
  test('error: invalid private key size', () => {
    expect(() =>
      SlhDsaShake128s.getPublicKey({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaShake128s.InvalidPrivateKeySizeError)
  })
})

describe('sign & verify', () => {
  const pureSig = fixture.pureSignature
  const ctx = Bytes.fromString(fixture.context)
  const prehashSig = fixture.prehashSignature

  test('fixture public key matches seed', () => {
    expect(publicKey).toBe(fixture.publicKey)
  })

  test('pure mode round trip', () => {
    expect(Hex.size(pureSig)).toBe(SlhDsaShake128s.signatureSize)
    expect(
      SlhDsaShake128s.verify({ payload, publicKey, signature: pureSig }),
    ).toBe(true)
    expect(
      SlhDsaShake128s.verify({
        payload: '0xdeadbeee',
        publicKey,
        signature: pureSig,
      }),
    ).toBe(false)
    // Pure signature must not verify in prehash mode.
    expect(
      SlhDsaShake128s.verify({
        payload,
        prehash: true,
        publicKey,
        signature: pureSig,
      }),
    ).toBe(false)
  })

  test('HashSLH-DSA (SHAKE-256 prehash by default) round trip & domain separation', () => {
    expect(Hex.size(prehashSig)).toBe(SlhDsaShake128s.signatureSize)
    expect(
      SlhDsaShake128s.verify({
        context: ctx,
        payload,
        prehash: 'shake256',
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(true)
    expect(
      SlhDsaShake128s.verify({
        context: Bytes.fromString('tempo:message:v1'),
        payload,
        prehash: 'shake256',
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake128s.verify({
        context: ctx,
        payload,
        prehash: 'sha256',
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake128s.verify({
        context: ctx,
        payload,
        prehash: false,
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(false)
  })

  test('wrong lengths return false', () => {
    expect(
      SlhDsaShake128s.verify({
        payload,
        publicKey: new Uint8Array(31),
        signature: pureSig,
      }),
    ).toBe(false)
    expect(
      SlhDsaShake128s.verify({
        payload,
        publicKey,
        signature: new Uint8Array(10),
      }),
    ).toBe(false)
  })

  test('error: context > 255 bytes & bad extraEntropy size', () => {
    expect(() =>
      SlhDsaShake128s.sign({
        context: new Uint8Array(256),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaShake128s.InvalidContextSizeError)
    expect(() =>
      SlhDsaShake128s.sign({
        extraEntropy: new Uint8Array(15),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaShake128s.InvalidExtraEntropySizeError)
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
    const signer = SlhDsaShake128s.createSigner({ privateKey: buffer })
    const signature = signer.sign({ payload })
    signer.close()
    expect(Hex.fromBytes(buffer)).toBe(privateKey)

    const other = SlhDsaShake128s.createSigner({ privateKey: buffer })
    buffer.fill(0)
    expect(other.sign({ payload })).toBe(signature)
    other.close()
  })

  test('behavior: signs like sign, from a private key or its seed', () => {
    const fromKey = SlhDsaShake128s.createSigner({ privateKey })
    const fromSeed = SlhDsaShake128s.createSigner({ seed })
    expect(fromKey.publicKey).toBe(publicKey)
    expect(fromSeed.publicKey).toBe(publicKey)

    const context = Bytes.fromString('context')
    for (const options of [{}, { context, prehash: true }] as const) {
      const signature = SlhDsaShake128s.sign({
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
      SlhDsaShake128s.verify({ payload, publicKey, signature: hedged }),
    ).toBe(true)

    fromKey.close()
    fromSeed.close()
  })

  test('behavior: signing after close throws', () => {
    const signer = SlhDsaShake128s.createSigner({ privateKey })
    signer.close()
    signer.close()
    expect(() => signer.sign({ payload })).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsaShake128s.SignerClosedError: Signer is closed.]`,
    )
  })

  test('error: invalid inputs', () => {
    expect(() =>
      SlhDsaShake128s.createSigner({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaShake128s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaShake128s.createSigner({ seed: new Uint8Array(31) }),
    ).toThrow(SlhDsaShake128s.InvalidSeedSizeError)
    const signer = SlhDsaShake128s.createSigner({ privateKey })
    expect(() =>
      signer.sign({ context: new Uint8Array(256), payload }),
    ).toThrow(SlhDsaShake128s.InvalidContextSizeError)
    expect(() =>
      signer.sign({ extraEntropy: new Uint8Array(15), payload }),
    ).toThrow(SlhDsaShake128s.InvalidExtraEntropySizeError)
    signer.close()
  })
})
