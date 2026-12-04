import { Bytes, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vp/test'

const privateKey = Hex.fromBytes(new Uint8Array(32).fill(7))
const payload = Hex.fromBytes(new Uint8Array(32).fill(1))
const parameters = LeanSphincs.parameters({
  keptHeight: 8,
  lifetime: 24,
  shape: 'pruned',
})

describe('parameters', () => {
  test('default', () => {
    expect(parameters).toMatchInlineSnapshot(`
      {
        "code": "signer",
        "forsHeight": 10,
        "forsTrees": 24,
        "height": 20,
        "keptHeight": 8,
        "layerHeights": [
          20,
        ],
        "lifetime": 24,
        "shape": "pruned",
        "signatureLimit": 6036,
        "signatureSize": 5588,
      }
    `)
  })

  test('options: layered', () => {
    expect(LeanSphincs.parameters({ lifetime: 32, shape: 'layered' }))
      .toMatchInlineSnapshot(`
      {
        "code": "signer",
        "forsHeight": 10,
        "forsTrees": 24,
        "height": 28,
        "keptHeight": 28,
        "layerHeights": [
          10,
          9,
          9,
        ],
        "lifetime": 32,
        "shape": "layered",
        "signatureLimit": 4731000000,
        "signatureSize": 7772,
      }
    `)
  })

  test('options: code', () => {
    expect(
      LeanSphincs.parameters({
        code: 'compact',
        keptHeight: 12,
        lifetime: 32,
        shape: 'pruned',
      }),
    ).toMatchInlineSnapshot(`
      {
        "code": "compact",
        "forsHeight": 13,
        "forsTrees": 16,
        "height": 28,
        "keptHeight": 12,
        "layerHeights": [
          28,
        ],
        "lifetime": 32,
        "shape": "pruned",
        "signatureLimit": 179200,
        "signatureSize": 4564,
      }
    `)
  })

  test('error: kept height without a proof', () => {
    expect(() =>
      LeanSphincs.parameters({ keptHeight: 9, lifetime: 24, shape: 'pruned' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidParametersError: No proven leanSPHINCS configuration for code "signer", lifetime 2^24, shape "pruned", kept height 9.]`,
    )
  })

  test('error: compact kept height without a proof', () => {
    expect(() =>
      LeanSphincs.parameters({
        code: 'compact',
        keptHeight: 8,
        lifetime: 24,
        shape: 'pruned',
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidParametersError: No proven leanSPHINCS configuration for code "compact", lifetime 2^24, shape "pruned", kept height 8.]`,
    )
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
  test('default', () => {
    const { privateKey, publicKey } = LeanSphincs.createKeyPair({
      parameters,
    })
    expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(LeanSphincs.getPublicKey({ parameters, privateKey })).toBe(publicKey)
  })
})

describe('getPublicKey', () => {
  test('default', () => {
    expect(
      LeanSphincs.getPublicKey({ parameters, privateKey }),
    ).toMatchInlineSnapshot(
      `"0xc91282b27e2c49d00601f8aea8a59ca7542e03308a866bf72c346d5c2dbb2bfe"`,
    )
  })

  test('options: as', () => {
    expect(
      LeanSphincs.getPublicKey({ as: 'Bytes', parameters, privateKey }),
    ).toHaveLength(LeanSphincs.publicKeySize)
  })

  test('behavior: the seed is bound to the configuration', () => {
    const other = LeanSphincs.parameters({
      keptHeight: 8,
      lifetime: 26,
      shape: 'pruned',
    })
    expect(
      LeanSphincs.getPublicKey({ parameters: other, privateKey }),
    ).not.toBe(LeanSphincs.getPublicKey({ parameters, privateKey }))
  })

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.getPublicKey({ parameters, privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })

  test('error: parameters without a proof', () => {
    expect(() =>
      LeanSphincs.getPublicKey({
        parameters: { ...parameters, forsTrees: 23 },
        privateKey,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidParametersError: No proven leanSPHINCS configuration for code "signer", lifetime 2^24, shape "pruned", kept height 8.]`,
    )
  })
})

describe('sign', () => {
  const publicKey = LeanSphincs.getPublicKey({ parameters, privateKey })
  const signature = LeanSphincs.sign({ parameters, payload, privateKey })

  test('default', () => {
    expect(Hex.size(signature)).toBe(parameters.signatureSize)
    expect(
      LeanSphincs.verify({ parameters, payload, publicKey, signature }),
    ).toBe(true)
  })

  test('behavior: deterministic', () => {
    expect(
      LeanSphincs.sign({
        as: 'Bytes',
        parameters,
        payload: Bytes.fromHex(payload),
        privateKey: Bytes.fromHex(privateKey),
      }),
    ).toEqual(Bytes.fromHex(signature))
  })

  test('behavior: the verifier does not read the kept height', () => {
    const full = LeanSphincs.parameters({
      keptHeight: 20,
      lifetime: 24,
      shape: 'pruned',
    })
    expect(
      LeanSphincs.verify({ parameters: full, payload, publicKey, signature }),
    ).toBe(true)
  })

  test('error: payload size', () => {
    expect(() =>
      LeanSphincs.sign({ parameters, payload: '0xdeadbeef', privateKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPayloadSizeError: Payload must be exactly 32 bytes. Received 4 bytes.]`,
    )
  })
})

describe('verify', () => {
  const publicKey = LeanSphincs.getPublicKey({ parameters, privateKey })
  const signature = LeanSphincs.sign({ parameters, payload, privateKey })

  test('behavior: another payload', () => {
    expect(
      LeanSphincs.verify({
        parameters,
        payload: Hex.fromBytes(new Uint8Array(32).fill(2)),
        publicKey,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: sizes', () => {
    expect(
      LeanSphincs.verify({
        parameters,
        payload: '0x01',
        publicKey,
        signature,
      }),
    ).toBe(false)
    expect(
      LeanSphincs.verify({ parameters, payload, publicKey: '0x01', signature }),
    ).toBe(false)
    expect(
      LeanSphincs.verify({
        parameters,
        payload,
        publicKey,
        signature: Hex.concat(signature, '0x00'),
      }),
    ).toBe(false)
  })

  test('behavior: another configuration', () => {
    expect(
      LeanSphincs.verify({
        parameters: LeanSphincs.parameters({ lifetime: 24, shape: 'layered' }),
        payload,
        publicKey,
        signature,
      }),
    ).toBe(false)
  })
})
