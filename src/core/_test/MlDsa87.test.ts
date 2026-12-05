import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hex, MlDsa87, Mnemonic } from 'ox'
import { describe, expect, test } from 'vitest'

const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../test/core/mlDsa87Signature.json'),
    'utf8',
  ),
) as {
  context: string
  payload: Hex.Hex
  privateKey: Hex.Hex
  publicKey: Hex.Hex
  signature: Hex.Hex
}

const privateKey = fixture.privateKey
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const { privateKey, publicKey } = MlDsa87.createKeyPair()
    expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(Hex.size(publicKey)).toBe(MlDsa87.publicKeySize)
    expect(MlDsa87.getPublicKey({ privateKey })).toBe(publicKey)
  })

  test('options: as', () => {
    const { privateKey, publicKey } = MlDsa87.createKeyPair({ as: 'Bytes' })
    expect(privateKey).toHaveLength(MlDsa87.privateKeySize)
    expect(publicKey).toHaveLength(MlDsa87.publicKeySize)
  })
})

describe('fromPrf', () => {
  test('default', () => {
    const prf =
      '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
    const privateKey = MlDsa87.fromPrf(prf)
    expect(Hex.size(privateKey)).toBe(32)
    expect(MlDsa87.fromPrf(prf)).toBe(privateKey)
    expect(MlDsa87.fromPrf(prf, { as: 'Bytes' })).toEqual(
      Bytes.fromHex(privateKey),
    )
  })

  test('error: invalid size', () => {
    expect(() =>
      MlDsa87.fromPrf(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidPrfSizeError: PRF output must be exactly 32 bytes. Received 31 bytes.]`,
    )
  })
})

describe('fromSeed', () => {
  test('default', () => {
    const seed = Bytes.fromHex(`0x${'01'.repeat(64)}`)
    const privateKey = MlDsa87.fromSeed(seed)
    expect(Hex.size(privateKey)).toBe(32)
    expect(MlDsa87.fromSeed(seed)).toBe(privateKey)
    expect(MlDsa87.fromPrf(Bytes.slice(seed, 0, 32))).not.toBe(privateKey)
  })

  test('error: invalid size', () => {
    expect(() =>
      MlDsa87.fromSeed(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidSeedSizeError: Seed must contain at least 32 bytes. Received 31 bytes.]`,
    )
  })
})

describe('fromMnemonic', () => {
  test('default', () => {
    const mnemonic =
      'test test test test test test test test test test test junk'
    expect(MlDsa87.fromMnemonic(mnemonic)).toBe(
      MlDsa87.fromSeed(Mnemonic.toSeed(mnemonic)),
    )
    expect(MlDsa87.fromMnemonic(mnemonic, { passphrase: 'x' })).not.toBe(
      MlDsa87.fromMnemonic(mnemonic),
    )
  })
})

describe('getPublicKey', () => {
  test('vector: FIPS 204 key generation from seed', () => {
    expect(MlDsa87.getPublicKey({ privateKey })).toBe(fixture.publicKey)
  })

  test('error: invalid private key size', () => {
    expect(() =>
      MlDsa87.getPublicKey({ privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('sign', () => {
  test('vector: deterministic signature with context', () => {
    const signature = MlDsa87.sign({
      context: Bytes.fromString(fixture.context),
      payload: fixture.payload,
      privateKey,
    })
    expect(signature).toBe(fixture.signature)
  })

  test('behavior: deterministic by default', () => {
    const a = MlDsa87.sign({ payload, privateKey })
    const b = MlDsa87.sign({ payload, privateKey })
    expect(a).toBe(b)
    expect(Hex.size(a)).toBe(MlDsa87.signatureSize)
  })

  test('options: extraEntropy', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const a = MlDsa87.sign({ extraEntropy: true, payload, privateKey })
    const b = MlDsa87.sign({ extraEntropy: true, payload, privateKey })
    expect(a).not.toBe(b)
    expect(MlDsa87.verify({ payload, publicKey, signature: a })).toBe(true)
    expect(MlDsa87.verify({ payload, publicKey, signature: b })).toBe(true)
    const c = MlDsa87.sign({
      extraEntropy: `0x${'11'.repeat(32)}`,
      payload,
      privateKey,
    })
    expect(MlDsa87.verify({ payload, publicKey, signature: c })).toBe(true)
  })

  test('options: as', () => {
    const signature = MlDsa87.sign({ as: 'Bytes', payload, privateKey })
    expect(signature).toHaveLength(MlDsa87.signatureSize)
  })

  test('error: invalid extra entropy', () => {
    expect(() =>
      MlDsa87.sign({ extraEntropy: '0x01', payload, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidExtraEntropySizeError: Extra entropy must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })

  test('error: context too large', () => {
    expect(() =>
      MlDsa87.sign({ context: new Uint8Array(256), payload, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })
})

describe('verify', () => {
  const context = Bytes.fromString(fixture.context)
  const { publicKey, signature } = fixture

  test('vector: verifies an independently generated signature', () => {
    expect(
      MlDsa87.verify({
        context,
        payload: fixture.payload,
        publicKey,
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: context is bound', () => {
    expect(
      MlDsa87.verify({ payload: fixture.payload, publicKey, signature }),
    ).toBe(false)
    expect(
      MlDsa87.verify({
        context: Bytes.fromString('tempo:tx:v1'),
        payload: fixture.payload,
        publicKey,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: rejects tampered payload and wrong sizes', () => {
    expect(
      MlDsa87.verify({ context, payload: '0xdeadbeee', publicKey, signature }),
    ).toBe(false)
    expect(
      MlDsa87.verify({
        context,
        payload: fixture.payload,
        publicKey: Hex.slice(publicKey, 1),
        signature,
      }),
    ).toBe(false)
    expect(
      MlDsa87.verify({
        context,
        payload: fixture.payload,
        publicKey,
        signature: Hex.slice(signature, 1),
      }),
    ).toBe(false)
  })
})
