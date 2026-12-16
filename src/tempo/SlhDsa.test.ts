import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Hash, Hex, Secp256k1, SlhDsaShake128s } from 'ox'
import {
  AccountConfig,
  AccountOperation,
  AccountSimulation,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
  TransactionRequest,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vp/test'

const seed128 =
  '0x1111111111111111111111111111111111111111111111111111111111111111'
const sk128 = SlhDsaShake128s.fromSeed(seed128)
const pk128 = SlhDsaShake128s.getPublicKey({ privateKey: sk128 })
const addr128 = SignatureEnvelope.deriveSlhDsa128Address(pk128)

const ecdsaSk =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const ecdsaAddr = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266' as const

// Pure-JS SLH-DSA-SHAKE-128s signing takes tens of seconds, so tests use
// signatures precomputed with `SlhDsaShake128s.sign` for `sk128`.
const sigs128 = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../test/tempo/slhDsa128Signature.json'),
    'utf8',
  ),
) as {
  authorization: Hex.Hex
  hash: Hex.Hex
  message: Hex.Hex
  operation: Hex.Hex
  operationHash: Hex.Hex
}

const dummySig128 = Hex.fromBytes(
  new Uint8Array(SlhDsaShake128s.signatureSize).fill(0xab),
)

describe('TIP-1190 key derivation', () => {
  test('derives a 20-byte address128', () => {
    expect(Hex.size(addr128)).toBe(20)
    expect(() =>
      SignatureEnvelope.deriveSlhDsa128Address(new Uint8Array(31)),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
  })

  test('derives the Tempo node address for a fixed public key', () => {
    expect(
      SignatureEnvelope.deriveSlhDsa128Address(
        '0xfcdc25dc1081eece8e47c100eadf4c3abe2dbecf9358d546512c8a8f26e42fce',
      ),
    ).toMatchInlineSnapshot(`"0x8a97b83bc947e876b9ced1cc03ff115cf8246be5"`)
  })
})

describe('TIP-1190 Tempo node vector', () => {
  const vector = JSON.parse(
    readFileSync(
      resolve(__dirname, '../../test/tempo/slhDsa128TempoVector.json'),
      'utf-8',
    ),
  )

  test('derives the Tempo node address for a SHAKE-128s public key', () => {
    expect(SignatureEnvelope.deriveSlhDsa128Address(vector.publicKey)).toBe(
      vector.address,
    )
  })

  test('verifies Tempo node signatures over role digests and rejects cross-digest reuse', () => {
    const configurableDigest = AccountConfig.getSignPayload({
      account: vector.account,
      config: { version: BigInt(vector.version) },
      payload: vector.hash,
    })
    const verify = (signature: Hex.Hex, payload: Hex.Hex) =>
      SignatureEnvelope.verify(
        { publicKey: vector.publicKey, signature, type: 'slhDsa128' },
        { address: vector.address, payload },
      )

    expect([
      verify(vector.messageSignature, vector.hash),
      verify(vector.configurableMessageSignature, configurableDigest),
      verify(vector.messageSignature, configurableDigest),
      verify(vector.configurableMessageSignature, vector.hash),
    ]).toEqual([true, true, false, false])
  })
})

describe('TIP-1190 configV0 accounts with 0x06 owners', () => {
  test('accepts address128 as a configV0 owner', () => {
    const config = AccountConfig.from({
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: addr128, weight: 1 },
      ],
      threshold: 2,
    })
    const tuple = AccountConfig.toTuple(config)
    expect(tuple).toHaveLength(4)
    expect(AccountConfig.fromTuple(tuple)).toEqual(config)
    expect(Hex.size(AccountConfig.getAddress(config))).toBe(20)
  })
})

describe('TIP-1190 SignatureEnvelope 0x06', () => {
  const hash =
    '0x4242424242424242424242424242424242424242424242424242424242424242' as const

  test('0x06 serialize, deserialize, RPC, extractAddress, and pure-mode verify', () => {
    const sig = sigs128.message
    const envelope = SignatureEnvelope.from({
      publicKey: pk128,
      signature: sig,
      type: 'slhDsa128',
    })
    const serialized = SignatureEnvelope.serialize(envelope)
    expect(Hex.size(serialized)).toBe(AccountConfig.slhDsa128SignatureBytes)
    expect(Hex.slice(serialized, 0, 1)).toBe('0x06')

    const decoded = SignatureEnvelope.deserialize(serialized)
    expect(decoded).toEqual(envelope)
    expect(
      SignatureEnvelope.extractAddress({ payload: hash, signature: decoded }),
    ).toBe(addr128)
    expect(
      SignatureEnvelope.verify(decoded, { address: addr128, payload: hash }),
    ).toBe(true)
    // Signing a further hash of the digest does not verify over the digest.
    expect(
      SignatureEnvelope.verify(decoded, {
        address: addr128,
        payload: Hash.keccak256(hash),
      }),
    ).toBe(false)
    // Neither does a HashSLH-DSA signature.
    expect(
      SlhDsaShake128s.verify({
        payload: hash,
        prehash: 'shake256',
        publicKey: pk128,
        signature: sig,
      }),
    ).toBe(false)

    // RPC round trip, tagged `slhDsa128s` like the node
    const rpc = SignatureEnvelope.toRpc(envelope)
    expect(rpc.type).toBe('slhDsa128s')
    expect(SignatureEnvelope.fromRpc(rpc)).toEqual(envelope)
  })

  test('mixed classical + 0x06 configV0 configurable envelope round trips & sorts by 20-byte address', () => {
    const config = AccountConfig.from({
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: addr128, weight: 1 },
      ],
      threshold: 2,
    })
    const account = AccountConfig.getAddress(config)
    const digest = AccountConfig.getSignPayload({
      account,
      config,
      payload: hash,
    })
    const ecdsaSig = SignatureEnvelope.from(
      Secp256k1.sign({ payload: digest, privateKey: ecdsaSk }),
    )
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })
    const sorted = SignatureEnvelope.sortApprovals({
      account,
      config,
      payload: hash,
      signatures: [env128, ecdsaSig],
    })
    const recovered = sorted.map((s) =>
      SignatureEnvelope.extractAddress({ payload: digest, signature: s }),
    )
    expect(recovered).toEqual(config.owners.map((o) => o.owner))

    const configurable = SignatureEnvelope.from({
      account,
      config,
      signatures: sorted,
    })
    const serialized = SignatureEnvelope.serialize(configurable)
    expect(SignatureEnvelope.deserialize(serialized)).toEqual(configurable)
  })

  test('enforces TIP-1190 context confinement rules', () => {
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })

    // 0x06 rejected in keychain V1
    expect(() =>
      SignatureEnvelope.serialize({
        inner: env128,
        type: 'keychain',
        userAddress: ecdsaAddr,
        version: 'v1',
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
    // 0x06 allowed in keychain V2
    const kc128 = SignatureEnvelope.serialize({
      inner: env128,
      type: 'keychain',
      userAddress: ecdsaAddr,
      version: 'v2',
    })
    expect(SignatureEnvelope.deserialize(kc128).type).toBe('keychain')
  })
})

describe('TIP-1190 KeyAuthorization, TxEnvelopeTempo, AccountSimulation', () => {
  test('KeyAuthorization supports SignatureType::SlhDsa128 = 4 (0x04)', () => {
    const auth = KeyAuthorization.from({
      address: addr128,
      chainId: 4217n,
      type: 'slhDsa128',
    })
    const tuple = KeyAuthorization.toTuple(auth)
    expect(tuple[0][1]).toBe('0x04')
    expect(KeyAuthorization.fromTuple(tuple as any).type).toBe('slhDsa128')

    // The node names the key type and its SLH-DSA signature `slhDsa128s`
    const signed = KeyAuthorization.from(auth, {
      signature: SignatureEnvelope.from({
        publicKey: pk128,
        signature: dummySig128,
        type: 'slhDsa128',
      }),
    })
    const rpc = KeyAuthorization.toRpc(signed)
    expect(rpc.keyType).toBe('slhDsa128s')
    expect(rpc.signature).toMatchObject({ type: 'slhDsa128s' })
    const decoded = KeyAuthorization.fromRpc(rpc)
    expect([decoded.type, decoded.signature.type]).toEqual([
      'slhDsa128',
      'slhDsa128',
    ])
  })

  test('AccountSimulation models 0x06 owners with the slhDsa128 simulation key type', () => {
    const config = AccountConfig.from({
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: addr128, weight: 1 },
      ],
      threshold: 2,
    })
    const spec: AccountSimulation.Spec = {
      approvals: [
        { keyType: 'secp256k1', owner: ecdsaAddr },
        { keyType: 'slhDsa128', owner: addr128 },
      ],
      config,
    }
    const rpc = AccountSimulation.toRpc(spec)
    expect(rpc.approvals[1]).toMatchObject({ keyType: 'slhDsa128s' })
    expect(AccountSimulation.fromRpc(rpc)).toEqual(spec)
  })
})

describe('TIP-1190 edge cases and regressions', () => {
  test('TxEnvelopeTempo handles feePayer for slhDsa128 and configurable signatures', () => {
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })
    const unsigned = TxEnvelopeTempo.from({
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })

    const feePayer128 = TxEnvelopeTempo.serialize(unsigned, {
      format: 'feePayer',
      signature: env128,
    })
    expect(feePayer128.startsWith('0x78')).toBe(true)

    const config = AccountConfig.from({
      owners: [{ owner: addr128, weight: 1 }],
      threshold: 1,
    })
    const configurable = SignatureEnvelope.from({
      account: AccountConfig.getAddress(config),
      config,
      signatures: [env128],
    })
    const feePayerCfg = TxEnvelopeTempo.serialize(unsigned, {
      format: 'feePayer',
      signature: configurable,
    })
    expect(feePayerCfg.startsWith('0x78')).toBe(true)
  })

  test('AuthorizationTempo signs, round trips, and verifies a direct 0x06 signer', () => {
    const authorization = AuthorizationTempo.from({
      address: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
      chainId: 4217,
      nonce: 7n,
    })
    const payload = AuthorizationTempo.getSignPayload(authorization)
    expect(payload).toMatchInlineSnapshot(
      `"0xf22ee05758ee79868d4973fcf68a50a055184a324955c6064b8cb8ff18ae86c5"`,
    )

    // `sigs128.authorization` is `SlhDsaShake128s.sign({ payload, privateKey: sk128 })`:
    // pure-mode FIPS 205 with an empty context over the authorization digest.
    const signed = AuthorizationTempo.from(authorization, {
      signature: {
        publicKey: pk128,
        signature: sigs128.authorization,
        type: 'slhDsa128',
      },
    })

    const tuple = AuthorizationTempo.toTuple(signed)
    expect(Hex.slice(tuple[3], 0, 1)).toBe('0x06')
    expect(Hex.size(tuple[3])).toBe(AccountConfig.slhDsa128SignatureBytes)
    expect(AuthorizationTempo.fromTuple(tuple)).toEqual(signed)

    const rpc = AuthorizationTempo.toRpc(signed)
    expect(rpc.signature).toMatchObject({ type: 'slhDsa128s' })
    expect(AuthorizationTempo.fromRpc(rpc)).toEqual(signed)
    expect(AuthorizationTempo.from(rpc)).toEqual(signed)

    const request = TransactionRequest.toRpc({
      authorizationList: [signed],
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
    })
    expect(TransactionRequest.fromRpc(request).authorizationList).toEqual([
      signed,
    ])

    const envelope = TxEnvelopeTempo.from({
      authorizationList: [signed],
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })
    const decoded = TxEnvelopeTempo.deserialize(
      TxEnvelopeTempo.serialize(envelope),
    )
    expect(decoded.authorizationList).toEqual([signed])

    const [entry] = decoded.authorizationList!
    const signature = entry!.signature
    expect(SignatureEnvelope.extractAddress({ payload, signature })).toBe(
      addr128,
    )
    expect([
      SignatureEnvelope.verify(signature, { address: addr128, payload }),
      SignatureEnvelope.verify(signature, { address: ecdsaAddr, payload }),
      SignatureEnvelope.verify(signature, {
        address: addr128,
        payload: AuthorizationTempo.getSignPayload({
          ...authorization,
          nonce: 8n,
        }),
      }),
      SignatureEnvelope.verify(
        { ...signature, signature: sigs128.message } as never,
        { address: addr128, payload },
      ),
    ]).toEqual([true, false, false, false])
  })

  test('AccountOperation verifies SLH-DSA approvals over the operation hash', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: addr128, weight: 1 },
        { owner: ecdsaAddr, weight: 1 },
      ],
      threshold: 1,
    })
    const account = AccountConfig.getAddress(config)
    const unsigned = TxEnvelopeTempo.from({
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })
    const txSerialized = TxEnvelopeTempo.serialize(unsigned)
    const hash = AccountOperation.getHash({
      account,
      config,
      transaction: txSerialized,
      type: 'transaction',
    })
    expect(hash).toBe(sigs128.operationHash)

    const approval128 = SignatureEnvelope.serialize({
      publicKey: pk128,
      signature: sigs128.operation,
      type: 'slhDsa128',
    })

    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [approval128],
      config,
      hash,
    })
    expect(selection.selectedApprovals).toEqual([approval128])
    expect(selection.weight).toBe(1)

    // A signature over another digest.
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [
          SignatureEnvelope.serialize({
            publicKey: pk128,
            signature: sigs128.message,
            type: 'slhDsa128',
          }),
        ],
        config,
        hash,
      }),
    ).rejects.toThrow(AccountOperation.InvalidApprovalError)

    const operation = AccountOperation.from({
      account,
      approvals: [approval128],
      config,
      createdAt: 1,
      hash,
      signatureCount: 1,
      status: 'pending' as const,
      threshold: 1,
      transaction: txSerialized,
      type: 'transaction' as const,
      updatedAt: 1,
      weight: 1,
    })
    expect(operation.approvals).toEqual([approval128])
    const finalTx = AccountOperation.serializeTransaction(operation, {
      approvals: [approval128],
    })
    expect(finalTx.startsWith('0x76')).toBe(true)
  })
})
