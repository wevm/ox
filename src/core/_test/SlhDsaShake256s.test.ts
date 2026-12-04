import { Bytes, Engine, Hex, SlhDsaShake256s } from 'ox'
import { describe, expect, test } from 'vp/test'

const seed =
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const privateKey = SlhDsaShake256s.fromSeed(seed)
const publicKey = SlhDsaShake256s.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

describe('SlhDsaShake256s', () => {
  test('key sizes & derivation', { timeout: 60_000 }, () => {
    expect(Hex.size(privateKey)).toBe(SlhDsaShake256s.privateKeySize)
    expect(Hex.size(publicKey)).toBe(SlhDsaShake256s.publicKeySize)
    expect(SlhDsaShake256s.fromPrf(seed)).not.toBe(privateKey)
    expect(() => SlhDsaShake256s.fromPrf(new Uint8Array(31))).toThrow(
      SlhDsaShake256s.InvalidPrfSizeError,
    )
    expect(() => SlhDsaShake256s.fromSeed(new Uint8Array(31))).toThrow(
      SlhDsaShake256s.InvalidSeedSizeError,
    )
  })

  test(
    'HashSLH-DSA (SHAKE256-512 prehash) round trip',
    { timeout: 300_000 },
    () => {
      const ctx = Bytes.fromString('tempo:configurable-account:tx:v1')
      const signature = SlhDsaShake256s.sign({
        context: ctx,
        payload,
        prehash: true,
        privateKey,
      })
      expect(Hex.size(signature)).toBe(SlhDsaShake256s.signatureSize)
      expect(
        SlhDsaShake256s.verify({
          context: ctx,
          payload,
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
          context: ctx,
          payload,
          prehash: false,
          publicKey,
          signature,
        }),
      ).toBe(false)
    },
  )

  test('engine override', () => {
    const mockSig = new Uint8Array(SlhDsaShake256s.signatureSize).fill(0xbb)
    const sig = Engine.with({ SlhDsaShake256s: { sign: () => mockSig } }, () =>
      SlhDsaShake256s.sign({ as: 'Bytes', payload, privateKey }),
    )
    expect(sig).toBe(mockSig)
  })
})
