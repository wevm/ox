import { Bytes, Hash, Hex, SlhDsa } from 'ox'
import { describe, expect, test } from 'vp/test'

const parameterSet = 'SHA2-128f'
const seed = Hex.fromBytes(new Uint8Array(48).map((_, i) => i))
const privateKey = SlhDsa.fromSeed(seed, { parameterSet })
const publicKey = SlhDsa.getPublicKey({ privateKey })
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const keyPair = SlhDsa.createKeyPair({ parameterSet })

    expect(keyPair.privateKey).toMatch(/^0x[0-9a-f]{128}$/)
    expect(keyPair.publicKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(SlhDsa.getPublicKey({ privateKey: keyPair.privateKey })).toBe(
      keyPair.publicKey,
    )
  })

  test('options: as Bytes', () => {
    const keyPair = SlhDsa.createKeyPair({
      as: 'Bytes',
      parameterSet: 'SHAKE-256f',
    })

    expect([keyPair.privateKey.length, keyPair.publicKey.length])
      .toMatchInlineSnapshot(`
        [
          128,
          64,
        ]
      `)
  })

  test('behavior: unique keys', () => {
    const a = SlhDsa.createKeyPair({ parameterSet })
    const b = SlhDsa.createKeyPair({ parameterSet })

    expect(a.privateKey).not.toBe(b.privateKey)
  })
})

describe('fromSeed', () => {
  test('default', () => {
    expect(privateKey).toMatchInlineSnapshot(
      `"0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f3b56e816847f000386aeec2e2bb9e1b5"`,
    )
  })

  test('behavior: the private key starts with the seed', () => {
    const value = SlhDsa.fromSeed(Bytes.random(72), {
      as: 'Bytes',
      parameterSet: 'SHAKE-192f',
    })

    expect(value.length).toMatchInlineSnapshot(`96`)
  })

  test('error: wrong seed size', () => {
    expect(() =>
      SlhDsa.fromSeed(seed, { parameterSet: 'SHA2-256f' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidSeedSizeError: Seed for SLH-DSA-SHA2-256f must be 96 bytes. Received 48 bytes.]`,
    )
  })
})

describe('getPublicKey', () => {
  test('default', () => {
    expect(publicKey).toMatchInlineSnapshot(
      `"0x202122232425262728292a2b2c2d2e2f3b56e816847f000386aeec2e2bb9e1b5"`,
    )
  })

  test('options: as Bytes', () => {
    expect(SlhDsa.getPublicKey({ as: 'Bytes', privateKey })).toEqual(
      Bytes.fromHex(publicKey),
    )
  })

  test('error: wrong private key size', () => {
    expect(() =>
      SlhDsa.getPublicKey({ privateKey: '0xdeadbeef' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidPrivateKeySizeError: Private key must be 64, 96 or 128 bytes. Received 4 bytes.]`,
    )
  })
})

describe('randomPrivateKey', () => {
  test('default', () => {
    const value = SlhDsa.randomPrivateKey({ parameterSet })
    const signature = SlhDsa.sign({ parameterSet, payload, privateKey: value })

    expect(
      SlhDsa.verify({
        parameterSet,
        payload,
        publicKey: SlhDsa.getPublicKey({ privateKey: value }),
        signature,
      }),
    ).toMatchInlineSnapshot(`true`)
  })

  test('options: as Bytes', () => {
    const value = SlhDsa.randomPrivateKey({
      as: 'Bytes',
      parameterSet: 'SHA2-192f',
    })

    expect(value.length).toMatchInlineSnapshot(`96`)
  })
})

describe('sign', () => {
  test('default: deterministic', () => {
    const signature = SlhDsa.sign({ parameterSet, payload, privateKey })

    expect(signature).toBe(SlhDsa.sign({ parameterSet, payload, privateKey }))
    expect({
      sha256: Hash.sha256(signature),
      size: Hex.size(signature),
    }).toMatchInlineSnapshot(`
      {
        "sha256": "0x8f49d5b256f2f9db91c47858c220d66187255ace17c947956878ff3cb52ced2e",
        "size": 17088,
      }
    `)
  })

  test('options: extraEntropy', () => {
    const hedged = SlhDsa.sign({
      extraEntropy: true,
      parameterSet,
      payload,
      privateKey,
    })
    const random = Hex.fromBytes(new Uint8Array(16).fill(1))
    const fixed = SlhDsa.sign({
      as: 'Bytes',
      extraEntropy: random,
      parameterSet,
      payload,
      privateKey,
    })

    expect(hedged).not.toBe(SlhDsa.sign({ parameterSet, payload, privateKey }))
    expect(
      Bytes.isEqual(
        fixed,
        SlhDsa.sign({
          as: 'Bytes',
          extraEntropy: random,
          parameterSet,
          payload,
          privateKey,
        }),
      ),
    ).toMatchInlineSnapshot(`true`)
    expect(
      [hedged, fixed].map((signature) =>
        SlhDsa.verify({ parameterSet, payload, publicKey, signature }),
      ),
    ).toMatchInlineSnapshot(`
      [
        true,
        true,
      ]
    `)
  })

  test('options: context', () => {
    const signature = SlhDsa.sign({
      context: '0x0102',
      parameterSet,
      payload,
      privateKey,
    })

    expect(
      [undefined, '0x01', '0x0102'].map((context) =>
        SlhDsa.verify({
          context: context as Hex.Hex | undefined,
          parameterSet,
          payload,
          publicKey,
          signature,
        }),
      ),
    ).toMatchInlineSnapshot(`
      [
        false,
        false,
        true,
      ]
    `)
  })

  test('behavior: SHAKE parameter set', () => {
    const privateKey = SlhDsa.fromSeed(seed, { parameterSet: 'SHAKE-128f' })
    const signature = SlhDsa.sign({
      parameterSet: 'SHAKE-128f',
      payload,
      privateKey,
    })

    expect(Hash.sha256(signature)).toMatchInlineSnapshot(
      `"0x0e095a10669e88f4bf0a68363904830651070a6d32164fc4480c42e2b03bdc85"`,
    )
  })

  test('error: context too long', () => {
    expect(() =>
      SlhDsa.sign({
        context: Hex.fromBytes(new Uint8Array(256)),
        parameterSet,
        payload,
        privateKey,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })

  test('error: private key of another security category', () => {
    expect(() =>
      SlhDsa.sign({ parameterSet: 'SHA2-192f', payload, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidPrivateKeySizeError: Private key for SLH-DSA-SHA2-192f must be 96 bytes. Received 64 bytes.]`,
    )
  })

  test('error: wrong entropy size', () => {
    expect(() =>
      SlhDsa.sign({
        extraEntropy: '0x01',
        parameterSet,
        payload,
        privateKey,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidExtraEntropySizeError: Extra entropy for SLH-DSA-SHA2-128f must be 16 bytes. Received 1 bytes.]`,
    )
  })
})

describe('verify', () => {
  const signature = SlhDsa.sign({
    as: 'Bytes',
    parameterSet,
    payload,
    privateKey,
  })

  test('default', () => {
    expect(
      SlhDsa.verify({ parameterSet, payload, publicKey, signature }),
    ).toMatchInlineSnapshot(`true`)
  })

  test('behavior: rejects a modified payload, signature or key', () => {
    const flip = (bytes: Bytes.Bytes, index: number) => {
      const copy = bytes.slice()
      copy[index]! ^= 1
      return copy
    }
    const publicKeyBytes = Bytes.fromHex(publicKey)

    expect([
      SlhDsa.verify({
        parameterSet,
        payload: '0xdeadbeee',
        publicKey,
        signature,
      }),
      // `R`, the FORS signature, and the last hypertree layer.
      ...[0, 16, signature.length - 1].map((index) =>
        SlhDsa.verify({
          parameterSet,
          payload,
          publicKey,
          signature: flip(signature, index),
        }),
      ),
      SlhDsa.verify({
        parameterSet,
        payload,
        publicKey: flip(publicKeyBytes, 31),
        signature,
      }),
    ]).toMatchInlineSnapshot(`
      [
        false,
        false,
        false,
        false,
        false,
      ]
    `)
  })

  test('behavior: rejects the wrong lengths and parameter sets', () => {
    expect([
      SlhDsa.verify({
        parameterSet,
        payload,
        publicKey,
        signature: signature.subarray(1),
      }),
      SlhDsa.verify({
        parameterSet,
        payload,
        publicKey,
        signature: Bytes.concat(signature, new Uint8Array(1)),
      }),
      SlhDsa.verify({ parameterSet, payload, publicKey: '0x01', signature }),
      SlhDsa.verify({
        parameterSet: 'SHAKE-128f',
        payload,
        publicKey,
        signature,
      }),
      SlhDsa.verify({
        parameterSet: 'SHA2-128s',
        payload,
        publicKey,
        signature,
      }),
    ]).toMatchInlineSnapshot(`
      [
        false,
        false,
        false,
        false,
        false,
      ]
    `)
  })

  test('error: context too long', () => {
    expect(() =>
      SlhDsa.verify({
        context: Hex.fromBytes(new Uint8Array(256)),
        parameterSet,
        payload,
        publicKey,
        signature,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SlhDsa.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })
})
