import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hex, MlDsa87, Secp256k1 } from 'ox'
import {
  AccountConfig,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vitest'

const fixture = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../test/core/mlDsa87Signature.json'),
    'utf8',
  ),
) as {
  address: Hex.Hex
  context: string
  ownerId: Hex.Hex
  payload: Hex.Hex
  privateKey: Hex.Hex
  publicKey: Hex.Hex
  signature: Hex.Hex
  x: Hex.Hex
}

const privateKey = fixture.privateKey
const publicKey = MlDsa87.getPublicKey({ privateKey })
const address = SignatureEnvelope.deriveMlDsa87Address(publicKey)

const ecdsaSk =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const ecdsaAddr = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266' as const

const hash =
  '0x4242424242424242424242424242424242424242424242424242424242424242' as const

const dummySignature = Hex.fromBytes(
  new Uint8Array(MlDsa87.signatureSize).fill(0xab),
)

describe('deriveMlDsa87Address', () => {
  test('vector', () => {
    expect(address).toBe(fixture.address)
  })

  test('error: invalid public key size', () => {
    expect(() =>
      SignatureEnvelope.deriveMlDsa87Address('0x01'),
    ).toThrowErrorMatchingInlineSnapshot(
      '[SignatureEnvelope.InvalidApprovalError: Invalid owner approval: ML-DSA-87 public key must be 2592 bytes.]',
    )
  })
})

describe('deriveMlDsa87OwnerId', () => {
  test('vector', () => {
    const ownerId = SignatureEnvelope.deriveMlDsa87OwnerId(publicKey)
    expect(ownerId).toBe(fixture.ownerId)
    expect(Hex.size(ownerId)).toBe(32)
    // Domain-separated from the 20-byte address.
    expect(Hex.slice(ownerId, 12)).not.toBe(address)
  })
})

describe('getMlDsa87SignPayload', () => {
  test('vector: message role signs SHA-512(X) under the TIP-1190 context', () => {
    const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
      hash,
      role: 'message',
    })
    expect(Bytes.toString(context)).toBe(fixture.context)
    expect(fixture.x).toBe(hash)
    expect(payload).toBe(fixture.payload)
    expect(MlDsa87.sign({ context, payload, privateKey })).toBe(
      fixture.signature,
    )
  })

  test('behavior: matches the TIP-1190 role table for every role', () => {
    const account = '0x1111111111111111111111111111111111111111' as const
    const roles = [
      { role: 'tx', transaction: '0x76c0' },
      { account, role: 'configurableTx', transaction: '0x76c0', version: 1n },
      { role: 'keychainTx', transaction: '0x76c0', userAddress: account },
      {
        delegateAccount: account,
        role: 'configurableKeychainTx',
        transaction: '0x76c0',
        userAddress: account,
        version: 1n,
      },
      { keyAuthorization: '0xc0', role: 'keyAuthorization' },
      {
        account,
        keyAuthorization: '0xc0',
        role: 'configurableKeyAuthorization',
        version: 1n,
      },
      { hash, role: 'message' },
      { account, hash, role: 'configurableMessage', version: 1n },
      { account, hash, role: 'keychainMessage' },
      {
        account,
        delegateAccount: account,
        hash,
        role: 'configurableKeychainMessage',
        version: 1n,
      },
    ] as const
    for (const options of roles) {
      const slh = SignatureEnvelope.getSlhDsaSignPayload(options)
      const ml = SignatureEnvelope.getMlDsa87SignPayload(options)
      expect(ml.context).toEqual(slh.context)
      expect(Hex.size(ml.payload)).toBe(64)
      expect(ml.payload).toBe(
        `0x${createHash('sha512').update(Bytes.from(slh.payload)).digest('hex')}`,
      )
    }
  })
})

describe('SignatureEnvelope', () => {
  const envelope = SignatureEnvelope.from({
    publicKey,
    signature: fixture.signature,
    type: 'mlDsa87',
  })

  test('serialize: 0x0a || pk || sig', () => {
    const serialized = SignatureEnvelope.serialize(envelope)
    expect(Hex.size(serialized)).toBe(AccountConfig.mlDsa87SignatureBytes)
    expect(Hex.size(serialized)).toBe(7220)
    expect(Hex.slice(serialized, 0, 1)).toBe('0x0a')
    expect(SignatureEnvelope.deserialize(serialized)).toEqual(envelope)
  })

  test('deserialize: rejects truncated envelopes', () => {
    const serialized = SignatureEnvelope.serialize(envelope)
    expect(() =>
      SignatureEnvelope.deserialize(Hex.slice(serialized, 0, -1)),
    ).toThrow(SignatureEnvelope.InvalidSerializedError)
  })

  test('getType: infers mlDsa87 from untagged sizes', () => {
    expect(
      SignatureEnvelope.getType({ publicKey, signature: fixture.signature }),
    ).toBe('mlDsa87')
  })

  test('toRpc / fromRpc', () => {
    const rpc = SignatureEnvelope.toRpc(envelope)
    expect(rpc.type).toBe('mlDsa87')
    expect(SignatureEnvelope.fromRpc(rpc)).toEqual(envelope)
  })

  test('extractAddress / extractPublicKey', () => {
    expect(
      SignatureEnvelope.extractAddress({ payload: hash, signature: envelope }),
    ).toBe(address)
    expect(
      SignatureEnvelope.extractOwnerId({ payload: hash, signature: envelope }),
    ).toBe(AccountConfig.toOwnerId(address))
    expect(() =>
      SignatureEnvelope.extractPublicKey({
        payload: hash,
        signature: envelope,
      }),
    ).toThrow(SignatureEnvelope.CoercionError)
  })

  test('verify: pure ML-DSA-87 over SHA-512(X) with the role context', () => {
    expect(SignatureEnvelope.verify(envelope, { address, payload: hash })).toBe(
      true,
    )
    expect(
      SignatureEnvelope.verify(envelope, { payload: hash, publicKey }),
    ).toBe(true)
    expect(
      SignatureEnvelope.verify(envelope, {
        ownerId: AccountConfig.toOwnerId(address),
        payload: hash,
      }),
    ).toBe(true)
    // Wrong role context.
    expect(
      SignatureEnvelope.verify(envelope, {
        address,
        context: SignatureEnvelope.slhDsaContext.tx,
        payload: hash,
      }),
    ).toBe(false)
    // Wrong signer.
    expect(
      SignatureEnvelope.verify(envelope, { address: ecdsaAddr, payload: hash }),
    ).toBe(false)
    // Wrong payload.
    expect(
      SignatureEnvelope.verify(envelope, {
        address,
        payload: `0x${'43'.repeat(32)}`,
      }),
    ).toBe(false)
  })

  test('behavior: hedged signatures verify', () => {
    const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
      hash,
      role: 'message',
    })
    const signature = MlDsa87.sign({
      context,
      extraEntropy: true,
      payload,
      privateKey,
    })
    expect(
      SignatureEnvelope.verify(
        { publicKey, signature, type: 'mlDsa87' },
        { address, payload: hash },
      ),
    ).toBe(true)
  })
})

describe('configurable', () => {
  const config = AccountConfig.from({
    owners: [
      { owner: ecdsaAddr, weight: 1 },
      { owner: address, weight: 1 },
    ],
    threshold: 2,
  })
  const account = AccountConfig.getAddress(config)

  test('configV0: mixed secp256k1 + 0x0a approvals round trip', () => {
    const digest = AccountConfig.getSignPayload({
      account,
      config,
      payload: hash,
    })
    const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
      account,
      hash,
      role: 'configurableMessage',
      version: config.version ?? 0n,
    })
    const ml = SignatureEnvelope.from({
      publicKey,
      signature: MlDsa87.sign({ context, payload, privateKey }),
      type: 'mlDsa87',
    })
    const ecdsa = SignatureEnvelope.from(
      Secp256k1.sign({ payload: digest, privateKey: ecdsaSk }),
    )
    const signatures = SignatureEnvelope.sortApprovals({
      account,
      config,
      payload: hash,
      signatures: [ml, ecdsa],
    })
    const serialized = SignatureEnvelope.serialize({
      account,
      config,
      signatures,
      type: 'configurable',
    })
    const decoded = SignatureEnvelope.deserialize(serialized)
    expect(decoded.type).toBe('configurable')
    if (decoded.type !== 'configurable') throw new Error()
    const approval = decoded.signatures.find((s) => s.type === 'mlDsa87')!
    expect(Hex.size(SignatureEnvelope.serialize(approval))).toBe(7220)
    expect(
      SignatureEnvelope.verify(approval, {
        address,
        context,
        payload: Hex.concat(
          hash,
          account,
          Hex.fromNumber(config.version ?? 0n, { size: 8 }),
        ),
      }),
    ).toBe(true)
  })

  test('configV1: 0x0a approvals are rejected', () => {
    const configV1 = AccountConfig.from({
      format: 1,
      owners: [{ owner: ecdsaAddr, weight: 1 }],
      threshold: 1,
    } as never)
    expect(() =>
      SignatureEnvelope.serialize({
        account: AccountConfig.getAddress(configV1),
        config: configV1,
        signatures: [{ publicKey, signature: dummySignature, type: 'mlDsa87' }],
        type: 'configurable',
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
  })
})

describe('keychain', () => {
  const inner = SignatureEnvelope.from({
    publicKey,
    signature: dummySignature,
    type: 'mlDsa87',
  })

  test('v2: 0x0a access key round trips', () => {
    const serialized = SignatureEnvelope.serialize({
      inner,
      type: 'keychain',
      userAddress: ecdsaAddr,
      version: 'v2',
    })
    const decoded = SignatureEnvelope.deserialize(serialized)
    expect(decoded.type).toBe('keychain')
    if (decoded.type !== 'keychain') throw new Error()
    expect(decoded.inner).toEqual(inner)
  })

  test('v1: rejected', () => {
    expect(() =>
      SignatureEnvelope.serialize({
        inner,
        type: 'keychain',
        userAddress: ecdsaAddr,
        version: 'v1',
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[SignatureEnvelope.InvalidApprovalError: Invalid owner approval: ML-DSA-87 access keys require keychain V2.]',
    )
  })
})

describe('KeyAuthorization', () => {
  test('SignatureType::MlDsa87 = 5 (0x05)', () => {
    const auth = KeyAuthorization.from({
      address,
      chainId: 4217n,
      type: 'mlDsa87',
    })
    const tuple = KeyAuthorization.toTuple(auth)
    expect(tuple[0][1]).toBe('0x05')
    expect(KeyAuthorization.fromTuple(tuple as any).type).toBe('mlDsa87')
  })
})

describe('AuthorizationTempo', () => {
  test('rejects 0x0a signatures', () => {
    expect(() =>
      AuthorizationTempo.from(
        { address: ecdsaAddr, chainId: 1, nonce: 0n },
        {
          signature: {
            publicKey,
            signature: dummySignature,
            type: 'mlDsa87',
          },
        },
      ),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
  })
})

describe('TxEnvelopeTempo', () => {
  test('standalone 0x0a sender round trips and recovers its address', () => {
    const unsigned = TxEnvelopeTempo.from({
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })
    const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
      role: 'tx',
      transaction: TxEnvelopeTempo.getSignBytes(unsigned),
    })
    const signature = SignatureEnvelope.from({
      publicKey,
      signature: MlDsa87.sign({ context, payload, privateKey }),
      type: 'mlDsa87',
    })
    const serialized = TxEnvelopeTempo.serialize(unsigned, { signature })
    const decoded = TxEnvelopeTempo.deserialize(serialized)
    expect(decoded.signature).toEqual(signature)
    expect(decoded.from).toBe(address)
    expect(
      SignatureEnvelope.verify(signature, {
        address,
        context,
        payload: TxEnvelopeTempo.getSignBytes(unsigned),
      }),
    ).toBe(true)

    const feePayer = TxEnvelopeTempo.serialize(
      { ...unsigned, feePayerSignature: null },
      { format: 'feePayer', signature },
    )
    expect(feePayer.toLowerCase()).toContain(address.slice(2).toLowerCase())
  })
})

describe('interop', () => {
  test('vector: TIP-1193 tx role (seed 0x42, X = 0x00..0xff, deterministic)', () => {
    const privateKey = Hex.fromBytes(new Uint8Array(32).fill(0x42))
    const publicKey = MlDsa87.getPublicKey({ privateKey })
    const transaction = Hex.fromBytes(
      Uint8Array.from({ length: 256 }, (_, i) => i),
    )
    const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
      role: 'tx',
      transaction,
    })
    const signature = MlDsa87.sign({ context, payload, privateKey })
    const sha256 = (value: Hex.Hex) =>
      `0x${createHash('sha256').update(Bytes.from(value)).digest('hex')}`

    expect({
      address: SignatureEnvelope.deriveMlDsa87Address(publicKey),
      context: Bytes.toString(context),
      ownerId: SignatureEnvelope.deriveMlDsa87OwnerId(publicKey),
      payload,
      publicKey: Hex.slice(publicKey, 0, 32),
      publicKeyHash: sha256(publicKey),
      signature: Hex.slice(signature, 0, 32),
      signatureHash: sha256(signature),
    }).toMatchInlineSnapshot(`
      {
        "address": "0x6420af2356bb55641b75a9dac5d21629c4b02f8e",
        "context": "tempo:tx:v1",
        "ownerId": "0x88880fa57e4c81ce91e1aaa20c051ed145d6dc875d8ac849f344b48d93c32e86",
        "payload": "0x1e7b80bc8edc552c8feeb2780e111477e5bc70465fac1a77b29b35980c3f0ce4a036a6c9462036824bd56801e62af7e9feba5c22ed8a5af877bf7de117dcac6d",
        "publicKey": "0x8a9d3f21d2e9cbbdc75ef8f93fbd6ff45641e018410e4fa1c5c3a2c091aa7568",
        "publicKeyHash": "0x45a9a541defc3959ee916f5fa0a692dd5fb2141256e8ae59d700cf1fea16aafa",
        "signature": "0x829c43c5c4a99767b3fcfc956f2c1b791086c37ac97c725fb39194784da790e1",
        "signatureHash": "0x55a5730d546fe0ccca99abad77e73a465edc01dfcacdb93f9fbd0cf397463970",
      }
    `)
  })
})
