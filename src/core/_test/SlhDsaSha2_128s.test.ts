import { Bytes, Hex, Mnemonic, SlhDsaSha2_128s } from 'ox'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Wasm from '../../wasm/SlhDsaSha2_128s.js'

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
  test('behavior: copies the public key out of a Buffer', () => {
    // A Buffer, whose `slice` shares memory with the original.
    const key = Buffer.from(Bytes.from(privateKey))
    const publicKey = SlhDsaSha2_128s.getPublicKey({
      as: 'Bytes',
      privateKey: key,
    })
    const expected = Uint8Array.from(publicKey)
    key.fill(0)

    expect(publicKey).toEqual(expected)
  })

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

  test('explicit extraEntropy is not mutated', { timeout: 120_000 }, () => {
    // A Buffer, whose `slice` shares memory with the original.
    const extraEntropy = Buffer.alloc(16, 9)
    SlhDsaSha2_128s.sign({ extraEntropy, payload, privateKey })

    expect(extraEntropy).toEqual(Buffer.alloc(16, 9))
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

// Signers wrap the installed engine, so these tests sign through ox/wasm.
describe('createSigner', () => {
  beforeAll(async () => {
    await Wasm.install()
  })
  afterAll(() => Wasm.uninstall())

  test('behavior: holds its own copy of a Buffer private key', () => {
    const buffer = Buffer.from(Hex.toBytes(privateKey))
    const signer = SlhDsaSha2_128s.createSigner({ privateKey: buffer })
    const signature = signer.sign({ payload })
    signer.close()
    expect(Hex.fromBytes(buffer)).toBe(privateKey)

    const other = SlhDsaSha2_128s.createSigner({ privateKey: buffer })
    buffer.fill(0)
    expect(other.sign({ payload })).toBe(signature)
    other.close()
  })

  test('behavior: signs like sign, from a private key or its seed', () => {
    const fromKey = SlhDsaSha2_128s.createSigner({ privateKey })
    const fromSeed = SlhDsaSha2_128s.createSigner({ seed })
    expect(fromKey.publicKey).toBe(publicKey)
    expect(fromSeed.publicKey).toBe(publicKey)

    const context = Bytes.fromString('context')
    for (const options of [{}, { context, prehash: true }] as const) {
      const signature = SlhDsaSha2_128s.sign({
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
      SlhDsaSha2_128s.verify({ payload, publicKey, signature: hedged }),
    ).toBe(true)

    fromKey.close()
    fromSeed.close()
  })

  test('behavior: signing after close throws', () => {
    const signer = SlhDsaSha2_128s.createSigner({ privateKey })
    signer.close()
    signer.close()
    expect(() => signer.sign({ payload })).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsaSha2_128s.SignerClosedError: Signer is closed.]`,
    )
  })

  test('error: invalid inputs', () => {
    expect(() =>
      SlhDsaSha2_128s.createSigner({ privateKey: new Uint8Array(63) }),
    ).toThrow(SlhDsaSha2_128s.InvalidPrivateKeySizeError)
    expect(() =>
      SlhDsaSha2_128s.createSigner({ seed: new Uint8Array(31) }),
    ).toThrow(SlhDsaSha2_128s.InvalidSeedSizeError)
    const signer = SlhDsaSha2_128s.createSigner({ privateKey })
    expect(() =>
      signer.sign({ context: new Uint8Array(256), payload }),
    ).toThrow(SlhDsaSha2_128s.InvalidContextSizeError)
    expect(() =>
      signer.sign({ extraEntropy: new Uint8Array(15), payload }),
    ).toThrow(SlhDsaSha2_128s.InvalidExtraEntropySizeError)
    signer.close()
  })
})

describe('input handling', () => {
  test('behavior: noble keygen leaves a caller-owned Buffer seed intact', () => {
    const bytes = Uint8Array.from({ length: 48 }, (_, i) => i)
    const buffer = Buffer.from(bytes)
    const keys = SlhDsaSha2_128s.noble.keygen(buffer)

    expect(Uint8Array.from(buffer)).toEqual(bytes)
    expect(keys).toEqual(SlhDsaSha2_128s.noble.keygen(bytes))
  })

  test('behavior: deterministic sign leaves a caller-owned Buffer key intact', () => {
    const bytes = Hex.toBytes(privateKey)
    const buffer = Buffer.from(bytes)
    const signature = SlhDsaSha2_128s.sign({ payload, privateKey: buffer })

    expect(Uint8Array.from(buffer)).toEqual(bytes)
    expect(signature).toBe(SlhDsaSha2_128s.sign({ payload, privateKey }))
    expect(SlhDsaSha2_128s.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('error: rejects unknown prehash names', () => {
    expect(() =>
      SlhDsaSha2_128s.sign({ payload, prehash: 'md5' as never, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "md5" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
    expect(() =>
      SlhDsaSha2_128s.verify({
        payload,
        prehash: 'toString' as never,
        publicKey,
        signature: SlhDsaSha2_128s.sign({ payload, privateKey }),
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "toString" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
  })
})
