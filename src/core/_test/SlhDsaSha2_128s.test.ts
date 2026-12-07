import { Bytes, Hex, Mnemonic, SlhDsaSha2_128s } from 'ox'
import { describe, expect, test } from 'vitest'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaSha2_128s.fromSeed(seed)
const publicKey = SlhDsaSha2_128s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const keyPair = SlhDsaSha2_128s.createKeyPair()
    expect(Hex.size(keyPair.privateKey)).toBe(SlhDsaSha2_128s.privateKeySize)
    expect(Hex.size(keyPair.publicKey)).toBe(SlhDsaSha2_128s.publicKeySize)
    expect(
      SlhDsaSha2_128s.getPublicKey({ privateKey: keyPair.privateKey }),
    ).toBe(keyPair.publicKey)
  })

  test('behavior: as Bytes', () => {
    const keyPair = SlhDsaSha2_128s.createKeyPair({ as: 'Bytes' })
    expect(keyPair.privateKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.privateKey).toHaveLength(SlhDsaSha2_128s.privateKeySize)
    expect(keyPair.publicKey).toHaveLength(SlhDsaSha2_128s.publicKeySize)
  })
})

describe('fromPrf', () => {
  test('deterministic and validates size', () => {
    const key1 = SlhDsaSha2_128s.fromPrf(seed)
    const key2 = SlhDsaSha2_128s.fromPrf(Bytes.fromHex(seed))
    expect(key1).toBe(key2)
    expect(Hex.size(key1)).toBe(SlhDsaSha2_128s.privateKeySize)
    expect(key1).not.toBe(privateKey)
    expect(() => SlhDsaSha2_128s.fromPrf(new Uint8Array(31))).toThrow(
      SlhDsaSha2_128s.InvalidPrfSizeError,
    )
    expect(() => SlhDsaSha2_128s.fromPrf(new Uint8Array(33))).toThrow(
      SlhDsaSha2_128s.InvalidPrfSizeError,
    )
  })
})

describe('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  test('matches fromSeed(Mnemonic.toSeed)', () => {
    const key = SlhDsaSha2_128s.fromMnemonic(mnemonic)
    expect(key).toBe(SlhDsaSha2_128s.fromSeed(Mnemonic.toSeed(mnemonic)))
  })
})

describe('fromSeed', () => {
  test('error: seed too short', () => {
    expect(() => SlhDsaSha2_128s.fromSeed(new Uint8Array(31))).toThrow(
      SlhDsaSha2_128s.InvalidSeedSizeError,
    )
  })
})

describe('getPublicKey', () => {
  test('error: invalid private key size', () => {
    expect(() =>
      SlhDsaSha2_128s.getPublicKey({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaSha2_128s.InvalidPrivateKeySizeError)
  })
})

describe('sign & verify', () => {
  const pureSig = SlhDsaSha2_128s.sign({ payload, privateKey })
  const ctx = Bytes.fromString('tempo:tx:v1')
  const prehashSig = SlhDsaSha2_128s.sign({
    context: ctx,
    payload,
    prehash: true,
    privateKey,
  })

  test('pure mode round trip', () => {
    expect(Hex.size(pureSig)).toBe(SlhDsaSha2_128s.signatureSize)
    expect(
      SlhDsaSha2_128s.verify({ payload, publicKey, signature: pureSig }),
    ).toBe(true)
    expect(
      SlhDsaSha2_128s.verify({
        payload: '0xdeadbeee',
        publicKey,
        signature: pureSig,
      }),
    ).toBe(false)
    // Pure signature must not verify in prehash mode.
    expect(
      SlhDsaSha2_128s.verify({
        payload,
        prehash: true,
        publicKey,
        signature: pureSig,
      }),
    ).toBe(false)
  })

  test('HashSLH-DSA (SHA-256 prehash) round trip & domain separation', () => {
    expect(Hex.size(prehashSig)).toBe(SlhDsaSha2_128s.signatureSize)
    expect(
      SlhDsaSha2_128s.verify({
        context: ctx,
        payload,
        prehash: 'sha256',
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(true)
    expect(
      SlhDsaSha2_128s.verify({
        context: Bytes.fromString('tempo:message:v1'),
        payload,
        prehash: 'sha256',
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(false)
    expect(
      SlhDsaSha2_128s.verify({
        context: ctx,
        payload,
        prehash: false,
        publicKey,
        signature: prehashSig,
      }),
    ).toBe(false)
  })

  test(
    'deterministic by default & wrong lengths return false',
    { timeout: 60_000 },
    () => {
      expect(SlhDsaSha2_128s.sign({ payload, privateKey })).toBe(pureSig)
      expect(
        SlhDsaSha2_128s.verify({
          payload,
          publicKey: new Uint8Array(31),
          signature: pureSig,
        }),
      ).toBe(false)
      expect(
        SlhDsaSha2_128s.verify({
          payload,
          publicKey,
          signature: new Uint8Array(10),
        }),
      ).toBe(false)
    },
  )

  test('explicit extraEntropy is not mutated', { timeout: 60_000 }, () => {
    const extraEntropy = new Uint8Array(16).fill(9)
    const first = SlhDsaSha2_128s.sign({ extraEntropy, payload, privateKey })
    const second = SlhDsaSha2_128s.sign({ extraEntropy, payload, privateKey })

    expect(extraEntropy).toEqual(new Uint8Array(16).fill(9))
    expect(second).toBe(first)
  })

  test('error: context > 255 bytes & bad extraEntropy size', () => {
    expect(() =>
      SlhDsaSha2_128s.sign({
        context: new Uint8Array(256),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaSha2_128s.InvalidContextSizeError)
    expect(() =>
      SlhDsaSha2_128s.sign({
        extraEntropy: new Uint8Array(15),
        payload,
        privateKey,
      }),
    ).toThrow(SlhDsaSha2_128s.InvalidExtraEntropySizeError)
  })
})
