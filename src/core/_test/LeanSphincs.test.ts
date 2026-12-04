import { Bytes, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vitest'

const privateKey = Hex.fromBytes(new Uint8Array(32).fill(7))
const payload = Hex.fromBytes(new Uint8Array(32).fill(1))
const publicKey = LeanSphincs.getPublicKey({ privateKey })
const signature = LeanSphincs.sign({ payload, privateKey })

/** Key generation takes seconds; a loaded CI runner needs more than the default. */
const timeout = 60_000

describe('constants', () => {
  test('default', () => {
    expect({
      payloadSize: LeanSphincs.payloadSize,
      privateKeySize: LeanSphincs.privateKeySize,
      publicKeySize: LeanSphincs.publicKeySize,
      signatureLimit: LeanSphincs.signatureLimit,
      signatureSize: LeanSphincs.signatureSize,
    }).toMatchInlineSnapshot(`
      {
        "payloadSize": 32,
        "privateKeySize": 32,
        "publicKeySize": 32,
        "signatureLimit": 1073741824,
        "signatureSize": 7740,
      }
    `)
  })
})

describe('randomPrivateKey', () => {
  test('default', () => {
    expect(LeanSphincs.randomPrivateKey()).toMatch(/^0x[0-9a-f]{64}$/)
  })

  test('options: as', () => {
    const privateKey = LeanSphincs.randomPrivateKey({ as: 'Bytes' })
    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(LeanSphincs.privateKeySize)
  })
})

describe('createKeyPair', () => {
  test(
    'default',
    () => {
      const { privateKey, publicKey } = LeanSphincs.createKeyPair()
      expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
      expect(publicKey).toMatch(/^0x[0-9a-f]{64}$/)
    },
    timeout,
  )
})

describe('getPublicKey', () => {
  test('default', () => {
    expect(publicKey).toMatchInlineSnapshot(
      `"0x94432d993a41e34326a119a6694f1700689dd0c5434a4cfec0da0cc01501e5ca"`,
    )
  })

  test(
    'options: as',
    () => {
      expect(
        LeanSphincs.getPublicKey({ as: 'Bytes', privateKey }),
      ).toStrictEqual(Bytes.fromHex(publicKey))
    },
    timeout,
  )

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.getPublicKey({ privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('sign', () => {
  test('default', () => {
    expect(Hex.size(signature)).toBe(LeanSphincs.signatureSize)
    expect(LeanSphincs.verify({ payload, publicKey, signature })).toBe(true)
  })

  test('error: payload size', () => {
    expect(() =>
      LeanSphincs.sign({ payload: '0xdeadbeef', privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPayloadSizeError: Payload must be exactly 32 bytes. Received 4 bytes.]`,
    )
  })

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.sign({ payload, privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('verify', () => {
  test('behavior: another payload', () => {
    expect(
      LeanSphincs.verify({
        payload: Hex.fromBytes(new Uint8Array(32).fill(2)),
        publicKey,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: sizes', () => {
    expect(LeanSphincs.verify({ payload: '0x01', publicKey, signature })).toBe(
      false,
    )
    expect(LeanSphincs.verify({ payload, publicKey: '0x01', signature })).toBe(
      false,
    )
    expect(
      LeanSphincs.verify({
        payload,
        publicKey,
        signature: Hex.concat(signature, '0x00'),
      }),
    ).toBe(false)
  })
})

describe('wasm', () => {
  test(
    'behavior: matches the TypeScript functions',
    async () => {
      const leanSphincs = await LeanSphincs.wasm()
      expect(leanSphincs.getPublicKey({ privateKey })).toBe(publicKey)
      expect(leanSphincs.sign({ payload, privateKey })).toBe(signature)
      expect(leanSphincs.verify({ payload, publicKey, signature })).toBe(true)
      expect(
        leanSphincs.getPublicKey({ as: 'Bytes', privateKey }),
      ).toStrictEqual(Bytes.fromHex(publicKey))
    },
    timeout,
  )

  test('behavior: signs and verifies a new key', async () => {
    const leanSphincs = await LeanSphincs.wasm()
    const keys = leanSphincs.createKeyPair({ as: 'Bytes' })
    const signature = leanSphincs.sign({
      as: 'Bytes',
      payload,
      privateKey: keys.privateKey,
    })
    expect(signature).toHaveLength(LeanSphincs.signatureSize)
    expect(
      leanSphincs.verify({ payload, publicKey: keys.publicKey, signature }),
    ).toBe(true)
    expect(
      LeanSphincs.verify({ payload, publicKey: keys.publicKey, signature }),
    ).toBe(true)
    signature[100]! ^= 1
    expect(
      leanSphincs.verify({ payload, publicKey: keys.publicKey, signature }),
    ).toBe(false)
  })

  test('error: sizes', async () => {
    const leanSphincs = await LeanSphincs.wasm()
    expect(() =>
      leanSphincs.getPublicKey({ privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
    expect(() =>
      leanSphincs.sign({ payload: '0x01', privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPayloadSizeError: Payload must be exactly 32 bytes. Received 1 bytes.]`,
    )
    expect(leanSphincs.verify({ payload, publicKey: '0x01', signature })).toBe(
      false,
    )
  })
})
