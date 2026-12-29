import { Bytes, Hash, Hex, MlDsa65, Mnemonic } from 'ox'
import { describe, expect, test } from 'vitest'
import { overrides } from '../internal/mlDsa.js'

const privateKey = Hex.fromBytes(new Uint8Array(32).fill(7))
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const keyPair = MlDsa65.createKeyPair()

    expect(keyPair).toHaveProperty('privateKey')
    expect(keyPair).toHaveProperty('publicKey')
    expect(keyPair.privateKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(keyPair.publicKey).toMatch(/^0x[0-9a-f]{3904}$/)
  })

  test('behavior: as Bytes', () => {
    const keyPair = MlDsa65.createKeyPair({ as: 'Bytes' })

    expect(keyPair.privateKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.privateKey).toHaveLength(MlDsa65.privateKeySize)
    expect(keyPair.publicKey).toHaveLength(MlDsa65.publicKeySize)
  })

  test('behavior: unique keys', () => {
    const keyPair1 = MlDsa65.createKeyPair()
    const keyPair2 = MlDsa65.createKeyPair()

    expect(keyPair1.privateKey).not.toBe(keyPair2.privateKey)
    expect(keyPair1.publicKey).not.toBe(keyPair2.publicKey)
  })

  test('behavior: public key is derivable from private key', () => {
    const { privateKey, publicKey } = MlDsa65.createKeyPair()

    expect(MlDsa65.getPublicKey({ privateKey })).toEqual(publicKey)
  })
})

describe('fromPrf', () => {
  test.each([
    {
      privateKey:
        '0xe3b8012a17153f49e66245f3d188e0f1ba698b6c8f1992f6b532cabe619b8886',
      prf: '0x0000000000000000000000000000000000000000000000000000000000000000',
    },
    {
      privateKey:
        '0xd3ddf6e0c50366503b1be818d3d5f63a2b03b324f36097f6bf613256380576a5',
      prf: '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    },
  ] as const)('vector: $prf', ({ privateKey, prf }) => {
    expect(MlDsa65.fromPrf(prf)).toBe(privateKey)
  })

  test('value: Bytes', () => {
    const prf = Bytes.fromHex(
      '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    )
    expect(MlDsa65.fromPrf(prf)).toMatchInlineSnapshot(
      `"0xd3ddf6e0c50366503b1be818d3d5f63a2b03b324f36097f6bf613256380576a5"`,
    )
  })

  test('options: as', () => {
    const privateKey = MlDsa65.fromPrf(
      '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
      { as: 'Bytes' },
    )
    expect(privateKey).toEqual(
      Bytes.fromHex(
        '0xd3ddf6e0c50366503b1be818d3d5f63a2b03b324f36097f6bf613256380576a5',
      ),
    )
  })

  test('behavior: output signs and verifies', () => {
    const privateKey = MlDsa65.fromPrf(Bytes.random(32))
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: HMAC-SHA256 of versioned label and zero counter', () => {
    const prf = Bytes.random(32)
    const message = Bytes.concat(
      Bytes.fromString('ox.mldsa65.fromPrf.v1'),
      new Uint8Array(4),
    )

    expect(MlDsa65.fromPrf(prf)).toBe(Hash.hmac256(prf, message, { as: 'Hex' }))
  })

  test('error: PRF output is too short', () => {
    expect(() =>
      MlDsa65.fromPrf(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa65.InvalidPrfSizeError: PRF output must be exactly 32 bytes. Received 31 bytes.]
      `)
  })

  test('error: PRF output is too long', () => {
    expect(() =>
      MlDsa65.fromPrf(new Uint8Array(33)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa65.InvalidPrfSizeError: PRF output must be exactly 32 bytes. Received 33 bytes.]
      `)
  })
})

describe('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  test('default', () => {
    const privateKey = MlDsa65.fromMnemonic(mnemonic)

    expect(privateKey).toBe(MlDsa65.fromSeed(Mnemonic.toSeed(mnemonic)))
    expect(privateKey).toMatchInlineSnapshot(
      `"0x997e5eb882a9967cc5fb330e9c214b7290a98002e1a8c11c8e3a2e61d1d5a078"`,
    )
  })

  test('options: passphrase', () => {
    expect(
      MlDsa65.fromMnemonic(mnemonic, { passphrase: 'qwerty' }),
    ).toMatchInlineSnapshot(
      `"0x1168f9e57538e1c2a51cec1beef27a976d8aa3643cd9404a94eb3c971b10270c"`,
    )
  })

  test('options: as', () => {
    const privateKey = MlDsa65.fromMnemonic(mnemonic, { as: 'Bytes' })

    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(32)
  })
})

describe('fromSeed', () => {
  const seed =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  test('vector', () => {
    expect(MlDsa65.fromSeed(seed)).toMatchInlineSnapshot(
      `"0xf9fe7eab5289cd4df03cdf16fd3cd0215274b78296d821dec53942a591d6ae0b"`,
    )
  })

  test('value: Bytes', () => {
    expect(MlDsa65.fromSeed(Bytes.fromHex(seed))).toMatchInlineSnapshot(
      `"0xf9fe7eab5289cd4df03cdf16fd3cd0215274b78296d821dec53942a591d6ae0b"`,
    )
  })

  test('options: as', () => {
    expect(MlDsa65.fromSeed(seed, { as: 'Bytes' })).toEqual(
      Bytes.fromHex(
        '0xf9fe7eab5289cd4df03cdf16fd3cd0215274b78296d821dec53942a591d6ae0b',
      ),
    )
  })

  test('behavior: output signs and verifies', () => {
    const privateKey = MlDsa65.fromSeed(new Uint8Array(64))
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: HMAC-SHA256 of versioned label and zero counter', () => {
    const seed = Bytes.random(64)
    const message = Bytes.concat(
      Bytes.fromString('ox.mldsa65.fromSeed.v1'),
      new Uint8Array(4),
    )

    expect(MlDsa65.fromSeed(seed)).toBe(
      Hash.hmac256(seed, message, { as: 'Hex' }),
    )
  })

  test('error: seed is too short', () => {
    expect(() =>
      MlDsa65.fromSeed(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa65.InvalidSeedSizeError: Seed must contain at least 32 bytes. Received 31 bytes.]
      `)
  })
})

describe('getPublicKey', () => {
  test('default', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })

    expect(Hex.size(publicKey)).toBe(MlDsa65.publicKeySize)
    expect(Hash.keccak256(publicKey)).toMatchInlineSnapshot(
      `"0xbe210bfd8691cea81a1f3960179ba192743fa6b40eb9052fce6038472d762282"`,
    )
  })

  test('behavior: as Bytes', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey, as: 'Bytes' })

    expect(publicKey).toBeInstanceOf(Uint8Array)
    expect(publicKey).toHaveLength(MlDsa65.publicKeySize)
  })

  test('error: invalid private key size', () => {
    expect(() =>
      MlDsa65.getPublicKey({ privateKey: new Uint8Array(31) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa65.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 31 bytes.]`,
    )
  })
})

describe('randomPrivateKey', () => {
  test('default', () => {
    const privateKey = MlDsa65.randomPrivateKey()

    expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
  })

  test('behavior: as Bytes', () => {
    const privateKey = MlDsa65.randomPrivateKey({ as: 'Bytes' })

    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(MlDsa65.privateKeySize)
  })
})

describe('sign', () => {
  test('default', () => {
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(Hex.size(signature)).toBe(MlDsa65.signatureSize)
    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0x6e52375adb266321cfb6adee7365d9b5f4813797eedc696dcbb22539d8003de1"`,
    )
  })

  test('behavior: deterministic by default', () => {
    expect(MlDsa65.sign({ payload, privateKey })).toBe(
      MlDsa65.sign({ payload, privateKey }),
    )
  })

  test('behavior: as Bytes', () => {
    const signature = MlDsa65.sign({ payload, privateKey, as: 'Bytes' })

    expect(signature).toBeInstanceOf(Uint8Array)
    expect(signature).toHaveLength(MlDsa65.signatureSize)
  })

  test('behavior: Bytes payload and private key', () => {
    const signature = MlDsa65.sign({
      payload: Bytes.fromHex(payload),
      privateKey: Bytes.fromHex(privateKey),
    })

    expect(signature).toBe(MlDsa65.sign({ payload, privateKey }))
  })

  test('behavior: context changes the signature', () => {
    const signature = MlDsa65.sign({ payload, privateKey, context: '0x0102' })

    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0x6e2108b7a88b4d0836e5fe97f961823fe21de25cb4cd91071446c385105b5a60"`,
    )
    expect(signature).not.toBe(MlDsa65.sign({ payload, privateKey }))
  })

  test('behavior: extra entropy', () => {
    const entropy = Hex.fromBytes(new Uint8Array(32).fill(9))
    const signature = MlDsa65.sign({
      payload,
      privateKey,
      extraEntropy: entropy,
    })

    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0x9737c68bfd1af812cb28b109bcbf0e3661c331dbb6ab07cd7080b05dc4ffb5e3"`,
    )

    const hedged1 = MlDsa65.sign({ payload, privateKey, extraEntropy: true })
    const hedged2 = MlDsa65.sign({ payload, privateKey, extraEntropy: true })
    expect(hedged1).not.toBe(hedged2)

    const publicKey = MlDsa65.getPublicKey({ privateKey })
    expect(MlDsa65.verify({ payload, publicKey, signature: hedged1 })).toBe(
      true,
    )
    expect(MlDsa65.verify({ payload, publicKey, signature: hedged2 })).toBe(
      true,
    )
  })

  test('error: context too large', () => {
    expect(() =>
      MlDsa65.sign({ payload, privateKey, context: new Uint8Array(256) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa65.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })

  test('error: invalid extra entropy size', () => {
    expect(() =>
      MlDsa65.sign({ extraEntropy: '0x01', payload, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa65.InvalidExtraEntropySizeError: Extra entropy must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })

  test('error: invalid private key size', () => {
    expect(() =>
      MlDsa65.sign({ payload, privateKey: new Uint8Array(33) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa65.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 33 bytes.]`,
    )
  })
})

describe('verify', () => {
  test('default', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: rejects wrong payload', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(
      MlDsa65.verify({ payload: '0xbeefdead', publicKey, signature }),
    ).toBe(false)
  })

  test('behavior: rejects corrupted signature', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey, as: 'Bytes' })
    signature[0]! ^= 1

    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(false)
  })

  test('behavior: rejects malformed signature', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })

    expect(
      MlDsa65.verify({ payload, publicKey, signature: '0xdeadbeef' }),
    ).toBe(false)
  })

  test('behavior: rejects malformed public key', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(
      MlDsa65.verify({
        payload,
        publicKey: Hex.slice(publicKey, 1),
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: rejects wrong public key', () => {
    const signature = MlDsa65.sign({ payload, privateKey })
    const { publicKey } = MlDsa65.createKeyPair()

    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(false)
  })

  test('behavior: context must match', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey, context: '0x0102' })

    expect(
      MlDsa65.verify({ payload, publicKey, signature, context: '0x0102' }),
    ).toBe(true)
    expect(MlDsa65.verify({ payload, publicKey, signature })).toBe(false)
    expect(
      MlDsa65.verify({ payload, publicKey, signature, context: '0x0103' }),
    ).toBe(false)
  })

  test('error: context too large', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey })
    const signature = MlDsa65.sign({ payload, privateKey })

    expect(() =>
      MlDsa65.verify({
        payload,
        publicKey,
        signature,
        context: new Uint8Array(256),
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa65.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })
})

describe('overrides', () => {
  test('behavior: routes through installed overrides', () => {
    const calls: string[] = []
    const signature = new Uint8Array(MlDsa65.signatureSize).fill(1)

    overrides.MlDsa65 = {
      sign: (payload, privateKey) => {
        calls.push(`sign:${payload.length}:${privateKey.length}`)
        return signature
      },
      verify: () => {
        calls.push('verify')
        return true
      },
    }
    try {
      const signed = MlDsa65.sign({ payload, privateKey, as: 'Bytes' })
      const verified = MlDsa65.verify({
        payload,
        publicKey: new Uint8Array(MlDsa65.publicKeySize),
        signature: signed,
      })

      expect(calls).toEqual(['sign:4:32', 'verify'])
      expect(signed).toEqual(signature)
      expect(verified).toBe(true)
    } finally {
      delete overrides.MlDsa65
    }
  })

  test('behavior: falls back to the default once removed', () => {
    overrides.MlDsa65 = {
      getPublicKey: () => new Uint8Array(MlDsa65.publicKeySize),
    }
    try {
      expect(MlDsa65.getPublicKey({ privateKey })).toBe(
        Hex.fromBytes(new Uint8Array(MlDsa65.publicKeySize)),
      )
    } finally {
      delete overrides.MlDsa65
    }
    expect(Hash.keccak256(MlDsa65.getPublicKey({ privateKey }))).toBe(
      '0xbe210bfd8691cea81a1f3960179ba192743fa6b40eb9052fce6038472d762282',
    )
  })
})

describe('constants', () => {
  test('sizes', () => {
    expect(MlDsa65.privateKeySize).toBe(32)
    expect(MlDsa65.publicKeySize).toBe(1952)
    expect(MlDsa65.signatureSize).toBe(3309)
  })
})
