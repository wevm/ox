import { Bytes, Hash, Hex, MlDsa87, Mnemonic } from 'ox'
import { describe, expect, test } from 'vitest'
import { overrides } from '../internal/mlDsa.js'

const privateKey = Hex.fromBytes(new Uint8Array(32).fill(7))
const payload = '0xdeadbeef'

describe('createKeyPair', () => {
  test('default', () => {
    const keyPair = MlDsa87.createKeyPair()

    expect(keyPair).toHaveProperty('privateKey')
    expect(keyPair).toHaveProperty('publicKey')
    expect(keyPair.privateKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(keyPair.publicKey).toMatch(/^0x[0-9a-f]{5184}$/)
  })

  test('behavior: as Bytes', () => {
    const keyPair = MlDsa87.createKeyPair({ as: 'Bytes' })

    expect(keyPair.privateKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.publicKey).toBeInstanceOf(Uint8Array)
    expect(keyPair.privateKey).toHaveLength(MlDsa87.privateKeySize)
    expect(keyPair.publicKey).toHaveLength(MlDsa87.publicKeySize)
  })

  test('behavior: unique keys', () => {
    const keyPair1 = MlDsa87.createKeyPair()
    const keyPair2 = MlDsa87.createKeyPair()

    expect(keyPair1.privateKey).not.toBe(keyPair2.privateKey)
    expect(keyPair1.publicKey).not.toBe(keyPair2.publicKey)
  })

  test('behavior: public key is derivable from private key', () => {
    const { privateKey, publicKey } = MlDsa87.createKeyPair()

    expect(MlDsa87.getPublicKey({ privateKey })).toEqual(publicKey)
  })
})

describe('fromPrf', () => {
  test.each([
    {
      privateKey:
        '0x7c13567c9d698323f9706e6cee80ecc8c379cdbacbe9ed11a74ec9c305936214',
      prf: '0x0000000000000000000000000000000000000000000000000000000000000000',
    },
    {
      privateKey:
        '0xb4b7f46f03fe44b8e43c61d48d09446d41bd41b0554fccc856fee57b03edff65',
      prf: '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    },
  ] as const)('vector: $prf', ({ privateKey, prf }) => {
    expect(MlDsa87.fromPrf(prf)).toBe(privateKey)
  })

  test('value: Bytes', () => {
    const prf = Bytes.fromHex(
      '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    )
    expect(MlDsa87.fromPrf(prf)).toMatchInlineSnapshot(
      `"0xb4b7f46f03fe44b8e43c61d48d09446d41bd41b0554fccc856fee57b03edff65"`,
    )
  })

  test('options: as', () => {
    const privateKey = MlDsa87.fromPrf(
      '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
      { as: 'Bytes' },
    )
    expect(privateKey).toEqual(
      Bytes.fromHex(
        '0xb4b7f46f03fe44b8e43c61d48d09446d41bd41b0554fccc856fee57b03edff65',
      ),
    )
  })

  test('behavior: output signs and verifies', () => {
    const privateKey = MlDsa87.fromPrf(Bytes.random(32))
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: HMAC-SHA256 of versioned label and zero counter', () => {
    const prf = Bytes.random(32)
    const message = Bytes.concat(
      Bytes.fromString('ox.mldsa87.fromPrf.v1'),
      new Uint8Array(4),
    )

    expect(MlDsa87.fromPrf(prf)).toBe(Hash.hmac256(prf, message, { as: 'Hex' }))
  })

  test('error: PRF output is too short', () => {
    expect(() =>
      MlDsa87.fromPrf(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa87.InvalidPrfSizeError: PRF output must be exactly 32 bytes. Received 31 bytes.]
      `)
  })

  test('error: PRF output is too long', () => {
    expect(() =>
      MlDsa87.fromPrf(new Uint8Array(33)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa87.InvalidPrfSizeError: PRF output must be exactly 32 bytes. Received 33 bytes.]
      `)
  })
})

describe('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  test('default', () => {
    const privateKey = MlDsa87.fromMnemonic(mnemonic)

    expect(privateKey).toBe(MlDsa87.fromSeed(Mnemonic.toSeed(mnemonic)))
    expect(privateKey).toMatchInlineSnapshot(
      `"0xc610727b19c6594b49949d41bc4ecccca1227ea1f8de762b5776bc6716445b67"`,
    )
  })

  test('options: passphrase', () => {
    expect(
      MlDsa87.fromMnemonic(mnemonic, { passphrase: 'qwerty' }),
    ).toMatchInlineSnapshot(
      `"0x598d8be64174c9568764deff6918c507864de7d501acc3ab09ad52df8cb78368"`,
    )
  })

  test('options: as', () => {
    const privateKey = MlDsa87.fromMnemonic(mnemonic, { as: 'Bytes' })

    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(32)
  })
})

describe('fromSeed', () => {
  const seed =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  test('vector', () => {
    expect(MlDsa87.fromSeed(seed)).toMatchInlineSnapshot(
      `"0xe4998662f15d02653470ff62ac2f3ef4f1f1be0290ac94d3914dafffd41887fd"`,
    )
  })

  test('value: Bytes', () => {
    expect(MlDsa87.fromSeed(Bytes.fromHex(seed))).toMatchInlineSnapshot(
      `"0xe4998662f15d02653470ff62ac2f3ef4f1f1be0290ac94d3914dafffd41887fd"`,
    )
  })

  test('options: as', () => {
    expect(MlDsa87.fromSeed(seed, { as: 'Bytes' })).toEqual(
      Bytes.fromHex(
        '0xe4998662f15d02653470ff62ac2f3ef4f1f1be0290ac94d3914dafffd41887fd',
      ),
    )
  })

  test('behavior: output signs and verifies', () => {
    const privateKey = MlDsa87.fromSeed(new Uint8Array(64))
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: HMAC-SHA256 of versioned label and zero counter', () => {
    const seed = Bytes.random(64)
    const message = Bytes.concat(
      Bytes.fromString('ox.mldsa87.fromSeed.v1'),
      new Uint8Array(4),
    )

    expect(MlDsa87.fromSeed(seed)).toBe(
      Hash.hmac256(seed, message, { as: 'Hex' }),
    )
  })

  test('error: seed is too short', () => {
    expect(() =>
      MlDsa87.fromSeed(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(`
        [MlDsa87.InvalidSeedSizeError: Seed must contain at least 32 bytes. Received 31 bytes.]
      `)
  })
})

describe('getPublicKey', () => {
  test('default', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })

    expect(Hex.size(publicKey)).toBe(MlDsa87.publicKeySize)
    expect(Hash.keccak256(publicKey)).toMatchInlineSnapshot(
      `"0x4b72337c3cdab2a62802433c2603637ec8bff3ef96cf53f9874d15b7809fce49"`,
    )
  })

  test('behavior: as Bytes', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey, as: 'Bytes' })

    expect(publicKey).toBeInstanceOf(Uint8Array)
    expect(publicKey).toHaveLength(MlDsa87.publicKeySize)
  })

  test('error: invalid private key size', () => {
    expect(() =>
      MlDsa87.getPublicKey({ privateKey: new Uint8Array(31) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 31 bytes.]`,
    )
  })
})

describe('randomPrivateKey', () => {
  test('default', () => {
    const privateKey = MlDsa87.randomPrivateKey()

    expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
  })

  test('behavior: as Bytes', () => {
    const privateKey = MlDsa87.randomPrivateKey({ as: 'Bytes' })

    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(MlDsa87.privateKeySize)
  })
})

describe('sign', () => {
  test('default', () => {
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(Hex.size(signature)).toBe(MlDsa87.signatureSize)
    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0x8152e2348d94a73f4ad293bfcfa2c3dbf4d6cf5648801de2a73bac3030c27ff6"`,
    )
  })

  test('behavior: deterministic by default', () => {
    expect(MlDsa87.sign({ payload, privateKey })).toBe(
      MlDsa87.sign({ payload, privateKey }),
    )
  })

  test('behavior: as Bytes', () => {
    const signature = MlDsa87.sign({ payload, privateKey, as: 'Bytes' })

    expect(signature).toBeInstanceOf(Uint8Array)
    expect(signature).toHaveLength(MlDsa87.signatureSize)
  })

  test('behavior: Bytes payload and private key', () => {
    const signature = MlDsa87.sign({
      payload: Bytes.fromHex(payload),
      privateKey: Bytes.fromHex(privateKey),
    })

    expect(signature).toBe(MlDsa87.sign({ payload, privateKey }))
  })

  test('behavior: context changes the signature', () => {
    const signature = MlDsa87.sign({ payload, privateKey, context: '0x0102' })

    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0xe1d85d10e1ca09ff643934f36c1c6842f425371b6e0c17170fba7d79871ea00a"`,
    )
    expect(signature).not.toBe(MlDsa87.sign({ payload, privateKey }))
  })

  test('behavior: extra entropy', () => {
    const entropy = Hex.fromBytes(new Uint8Array(32).fill(9))
    const signature = MlDsa87.sign({
      payload,
      privateKey,
      extraEntropy: entropy,
    })

    expect(Hash.keccak256(signature)).toMatchInlineSnapshot(
      `"0xa6183ee881a9720bb142c06c42fb265a46dc2758b00f4ef26840286fb562d22e"`,
    )

    const hedged1 = MlDsa87.sign({ payload, privateKey, extraEntropy: true })
    const hedged2 = MlDsa87.sign({ payload, privateKey, extraEntropy: true })
    expect(hedged1).not.toBe(hedged2)

    const publicKey = MlDsa87.getPublicKey({ privateKey })
    expect(MlDsa87.verify({ payload, publicKey, signature: hedged1 })).toBe(
      true,
    )
    expect(MlDsa87.verify({ payload, publicKey, signature: hedged2 })).toBe(
      true,
    )
  })

  test('error: context too large', () => {
    expect(() =>
      MlDsa87.sign({ payload, privateKey, context: new Uint8Array(256) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })

  test('error: invalid extra entropy size', () => {
    expect(() =>
      MlDsa87.sign({ extraEntropy: '0x01', payload, privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidExtraEntropySizeError: Extra entropy must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })

  test('error: invalid private key size', () => {
    expect(() =>
      MlDsa87.sign({ payload, privateKey: new Uint8Array(33) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 33 bytes.]`,
    )
  })
})

describe('verify', () => {
  test('default', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('behavior: rejects wrong payload', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(
      MlDsa87.verify({ payload: '0xbeefdead', publicKey, signature }),
    ).toBe(false)
  })

  test('behavior: rejects corrupted signature', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey, as: 'Bytes' })
    signature[0]! ^= 1

    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(false)
  })

  test('behavior: rejects malformed signature', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })

    expect(
      MlDsa87.verify({ payload, publicKey, signature: '0xdeadbeef' }),
    ).toBe(false)
  })

  test('behavior: rejects malformed public key', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(
      MlDsa87.verify({
        payload,
        publicKey: Hex.slice(publicKey, 1),
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: rejects wrong public key', () => {
    const signature = MlDsa87.sign({ payload, privateKey })
    const { publicKey } = MlDsa87.createKeyPair()

    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(false)
  })

  test('behavior: context must match', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey, context: '0x0102' })

    expect(
      MlDsa87.verify({ payload, publicKey, signature, context: '0x0102' }),
    ).toBe(true)
    expect(MlDsa87.verify({ payload, publicKey, signature })).toBe(false)
    expect(
      MlDsa87.verify({ payload, publicKey, signature, context: '0x0103' }),
    ).toBe(false)
  })

  test('error: context too large', () => {
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const signature = MlDsa87.sign({ payload, privateKey })

    expect(() =>
      MlDsa87.verify({
        payload,
        publicKey,
        signature,
        context: new Uint8Array(256),
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[MlDsa87.InvalidContextSizeError: Context must be at most 255 bytes. Received 256 bytes.]`,
    )
  })
})

describe('overrides', () => {
  test('behavior: routes through installed overrides', () => {
    const calls: string[] = []
    const signature = new Uint8Array(MlDsa87.signatureSize).fill(1)

    overrides.MlDsa87 = {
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
      const signed = MlDsa87.sign({ payload, privateKey, as: 'Bytes' })
      const verified = MlDsa87.verify({
        payload,
        publicKey: new Uint8Array(MlDsa87.publicKeySize),
        signature: signed,
      })

      expect(calls).toEqual(['sign:4:32', 'verify'])
      expect(signed).toEqual(signature)
      expect(verified).toBe(true)
    } finally {
      delete overrides.MlDsa87
    }
  })

  test('behavior: falls back to the default once removed', () => {
    overrides.MlDsa87 = {
      getPublicKey: () => new Uint8Array(MlDsa87.publicKeySize),
    }
    try {
      expect(MlDsa87.getPublicKey({ privateKey })).toBe(
        Hex.fromBytes(new Uint8Array(MlDsa87.publicKeySize)),
      )
    } finally {
      delete overrides.MlDsa87
    }
    expect(Hash.keccak256(MlDsa87.getPublicKey({ privateKey }))).toBe(
      '0x4b72337c3cdab2a62802433c2603637ec8bff3ef96cf53f9874d15b7809fce49',
    )
  })
})

describe('constants', () => {
  test('sizes', () => {
    expect(MlDsa87.privateKeySize).toBe(32)
    expect(MlDsa87.publicKeySize).toBe(2592)
    expect(MlDsa87.signatureSize).toBe(4627)
  })
})
