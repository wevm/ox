import { Bytes, Engine, Hex, Mnemonic, SlhDsaShake128s } from 'ox'
import { describe, expect, test } from 'vp/test'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaShake128s.fromSeed(seed)
const publicKey = SlhDsaShake128s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const keyPair = SlhDsaShake128s.createKeyPair()
    expect(Hex.size(keyPair.privateKey)).toBe(SlhDsaShake128s.privateKeySize)
    expect(Hex.size(keyPair.publicKey)).toBe(SlhDsaShake128s.publicKeySize)
    expect(
      SlhDsaShake128s.getPublicKey({ privateKey: keyPair.privateKey }),
    ).toBe(keyPair.publicKey)
  })

  test('behavior: as Bytes', () => {
    const keyPair = SlhDsaShake128s.createKeyPair({ as: 'Bytes' })
    expect(keyPair.privateKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.privateKey).toHaveLength(SlhDsaShake128s.privateKeySize)
    expect(keyPair.publicKey).toHaveLength(SlhDsaShake128s.publicKeySize)
  })
})

describe('fromPrf', () => {
  test('deterministic and validates size', () => {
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

  test('matches fromSeed(Mnemonic.toSeed)', () => {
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
  const pureSig = SlhDsaShake128s.sign({ payload, privateKey })
  const ctx = Bytes.fromString('tempo:tx:v1')
  const prehashSig = SlhDsaShake128s.sign({
    context: ctx,
    payload,
    prehash: true,
    privateKey,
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

  test(
    'deterministic by default & wrong lengths return false',
    { timeout: 60_000 },
    () => {
      expect(SlhDsaShake128s.sign({ payload, privateKey })).toBe(pureSig)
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
    },
  )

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

  test('engine override', () => {
    const mockSig = new Uint8Array(SlhDsaShake128s.signatureSize).fill(0xaa)
    const sig = Engine.with({ SlhDsaShake128s: { sign: () => mockSig } }, () =>
      SlhDsaShake128s.sign({ as: 'Bytes', payload, privateKey }),
    )
    expect(sig).toBe(mockSig)
  })
})
