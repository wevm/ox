import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Hash, Hex, MlDsa65, Rlp, Secp256k1 } from 'ox'
import {
  AccountConfig,
  AccountSimulation,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
  TransactionRequest,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vp/test'

// Deterministic ML-DSA-65 keys and signatures from the Tempo node's
// `post_quantum_test_utils`: the root key is `[7; 32]`, the access key `[8; 32]`.
const vector = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../test/tempo/mlDsa65TempoVector.json'),
    'utf8',
  ),
) as {
  accessKeyAddress: Hex.Hex
  accessKeySeed: Hex.Hex
  account: Hex.Hex
  address: Hex.Hex
  configurableMessageSignature: Hex.Hex
  hash: Hex.Hex
  keyAuthorization: Hex.Hex
  keychain: { hash: Hex.Hex; raw: TxEnvelopeTempo.Serialized; sender: Hex.Hex }
  messageSignature: Hex.Hex
  publicKey: Hex.Hex
  seed: Hex.Hex
  standalone: {
    hash: Hex.Hex
    raw: TxEnvelopeTempo.Serialized
    sender: Hex.Hex
  }
  version: string
}

const ecdsaSk =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const ecdsaAddr = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266' as const

const envelope = SignatureEnvelope.from({
  publicKey: vector.publicKey,
  signature: vector.messageSignature,
  type: 'mlDsa65',
})

describe('TIP-1193 key derivation and signing', () => {
  test('derives the Tempo node public key and address from the seed', () => {
    const publicKey = MlDsa65.getPublicKey({ privateKey: vector.seed })
    expect(publicKey === vector.publicKey).toMatchInlineSnapshot(`true`)
    expect(
      SignatureEnvelope.deriveMlDsa65Address(publicKey),
    ).toMatchInlineSnapshot(`"0x495f51f350528de569de0d9bb769820441eed62a"`)
    expect(
      SignatureEnvelope.deriveMlDsa65Address(
        MlDsa65.getPublicKey({ privateKey: vector.accessKeySeed }),
      ),
    ).toBe(vector.accessKeyAddress)
    expect(() =>
      SignatureEnvelope.deriveMlDsa65Address(new Uint8Array(1951)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SignatureEnvelope.InvalidApprovalError: Invalid owner approval: ML-DSA-65 public key must be 1952 bytes.]`,
    )
  })

  test('deterministic signatures over role digests match the Tempo node byte for byte', () => {
    const configurableDigest = AccountConfig.getSignPayload({
      account: vector.account,
      config: { version: BigInt(vector.version) },
      payload: vector.hash,
    })
    expect([
      MlDsa65.sign({ payload: vector.hash, privateKey: vector.seed }) ===
        vector.messageSignature,
      MlDsa65.sign({ payload: configurableDigest, privateKey: vector.seed }) ===
        vector.configurableMessageSignature,
    ]).toMatchInlineSnapshot(`
      [
        true,
        true,
      ]
    `)
  })

  test('verifies Tempo node signatures over role digests and rejects cross-digest reuse', () => {
    const configurableDigest = AccountConfig.getSignPayload({
      account: vector.account,
      config: { version: BigInt(vector.version) },
      payload: vector.hash,
    })
    const verify = (signature: Hex.Hex, payload: Hex.Hex) =>
      SignatureEnvelope.verify(
        { publicKey: vector.publicKey, signature, type: 'mlDsa65' },
        { address: vector.address, payload },
      )
    expect([
      verify(vector.messageSignature, vector.hash),
      verify(vector.configurableMessageSignature, configurableDigest),
      verify(vector.messageSignature, configurableDigest),
      verify(vector.configurableMessageSignature, vector.hash),
      // A signature over a further hash of the digest.
      verify(vector.messageSignature, Hash.keccak256(vector.hash)),
      // The right signature checked against another address or public key.
      SignatureEnvelope.verify(envelope, {
        address: ecdsaAddr,
        payload: vector.hash,
      }),
      SignatureEnvelope.verify(envelope, {
        payload: vector.hash,
        publicKey: vector.publicKey,
      }),
    ]).toMatchInlineSnapshot(`
      [
        true,
        true,
        false,
        false,
        false,
        false,
        true,
      ]
    `)
    // A signature with a non-empty FIPS 204 context does not verify.
    expect(
      verify(
        MlDsa65.sign({
          context: '0x74656d706f',
          payload: vector.hash,
          privateKey: vector.seed,
        }),
        vector.hash,
      ),
    ).toMatchInlineSnapshot(`false`)
  })
})

describe('TIP-1193 SignatureEnvelope 0x0a', () => {
  test('serializes as 0x0a || publicKey || signature and round trips', () => {
    const serialized = SignatureEnvelope.serialize(envelope)
    expect([Hex.size(serialized), Hex.slice(serialized, 0, 1)])
      .toMatchInlineSnapshot(`
      [
        5262,
        "0x0a",
      ]
    `)
    const decoded = SignatureEnvelope.deserialize(serialized)
    expect(decoded).toEqual(envelope)
    expect(
      SignatureEnvelope.extractAddress({
        payload: vector.hash,
        signature: decoded,
      }),
    ).toBe(vector.address)
    expect(() =>
      SignatureEnvelope.extractPublicKey({
        payload: vector.hash,
        signature: decoded,
      }),
    ).toThrow(SignatureEnvelope.CoercionError)
    expect(SignatureEnvelope.isLowS(decoded)).toMatchInlineSnapshot(`true`)
    expect(SignatureEnvelope.toLowS(decoded)).toBe(decoded)

    expect(() =>
      SignatureEnvelope.deserialize(Hex.slice(serialized, 0, -1)),
    ).toThrow(
      'Invalid ML-DSA-65 signature envelope size: expected 5261 bytes, got 5260 bytes',
    )
  })

  test('infers the type from the public key and signature sizes', () => {
    expect(
      SignatureEnvelope.getType({
        publicKey: vector.publicKey,
        signature: vector.messageSignature,
      }),
    ).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(
      SignatureEnvelope.from({
        publicKey: vector.publicKey,
        signature: vector.messageSignature,
      }),
    ).toEqual(envelope)
    expect(
      SignatureEnvelope.validate({
        publicKey: Hex.slice(vector.publicKey, 1),
        signature: vector.messageSignature,
        type: 'mlDsa65',
      }),
    ).toMatchInlineSnapshot(`false`)
  })

  test('RPC round trip tags the signature mlDsa65 like the node', () => {
    const rpc = SignatureEnvelope.toRpc(envelope)
    expect(rpc.type).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(SignatureEnvelope.fromRpc(rpc)).toEqual(envelope)
  })

  test('requires keychain V2 for access keys', () => {
    expect(() =>
      SignatureEnvelope.serialize({
        inner: envelope,
        type: 'keychain',
        userAddress: ecdsaAddr,
        version: 'v1',
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SignatureEnvelope.InvalidApprovalError: Invalid owner approval: ML-DSA-65 access keys require keychain V2.]`,
    )
    const keychain = SignatureEnvelope.from({
      inner: envelope,
      userAddress: ecdsaAddr,
    })
    const { keyId, ...wire } = keychain
    expect(keyId).toBe(vector.address)
    expect(
      SignatureEnvelope.deserialize(SignatureEnvelope.serialize(keychain)),
    ).toEqual(wire)
  })

  test('mixed classical + 0x0a configV0 envelope sorts, round trips, and enforces the owner size', () => {
    const config = AccountConfig.from({
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: vector.address, weight: 1 },
      ],
      threshold: 2,
    })
    const account = AccountConfig.getAddress(config)
    const digest = AccountConfig.getSignPayload({
      account,
      config,
      payload: vector.hash,
    })
    const ecdsa = SignatureEnvelope.from(
      Secp256k1.sign({ payload: digest, privateKey: ecdsaSk }),
    )
    const ml = SignatureEnvelope.from({
      publicKey: vector.publicKey,
      signature: MlDsa65.sign({ payload: digest, privateKey: vector.seed }),
      type: 'mlDsa65',
    })
    const signatures = SignatureEnvelope.sortApprovals({
      account,
      config,
      payload: vector.hash,
      signatures: [ml, ecdsa],
    })
    expect(
      signatures.map((signature) =>
        SignatureEnvelope.verify(signature, {
          address: SignatureEnvelope.extractAddress({
            payload: digest,
            signature,
          }),
          payload: digest,
        }),
      ),
    ).toMatchInlineSnapshot(`
      [
        true,
        true,
      ]
    `)
    expect(
      signatures.map((signature) =>
        SignatureEnvelope.extractAddress({ payload: digest, signature }),
      ),
    ).toEqual(config.owners.map((owner) => owner.owner))

    const configurable = SignatureEnvelope.from({
      account,
      config,
      signatures,
    })
    const serialized = SignatureEnvelope.serialize(configurable)
    expect(SignatureEnvelope.deserialize(serialized)).toEqual(configurable)
    expect(
      SignatureEnvelope.fromRpc(SignatureEnvelope.toRpc(configurable)),
    ).toEqual(configurable)

    // An owner approval one byte short of an ML-DSA-65 encoding.
    const short = Hex.concat(
      '0x0a',
      vector.publicKey,
      Hex.slice(vector.messageSignature, 1),
    )
    const wire = Hex.concat(
      '0x05',
      Rlp.fromHex([
        account,
        AccountConfig.toTuple(config),
        [SignatureEnvelope.serialize(ecdsa), short],
      ]),
    )
    expect(() => SignatureEnvelope.deserialize(wire)).toThrow(
      'invalid ML-DSA-65 owner signature length',
    )
  })
})

describe('TIP-1193 transactions', () => {
  const tx = {
    calls: [
      {
        data: '0xdeadbeef',
        to: '0x4242424242424242424242424242424242424242',
        value: 1n,
      },
    ],
    chainId: 42431,
    gas: 1_000_000n,
    maxFeePerGas: 20_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
    nonce: 3n,
  } as const

  test('builds the Tempo node standalone 0x0a transaction byte for byte', () => {
    const sign = (payload: Hex.Hex) =>
      SignatureEnvelope.from({
        publicKey: vector.publicKey,
        signature: MlDsa65.sign({ payload, privateKey: vector.seed }),
        type: 'mlDsa65',
      })

    // Root grants an ML-DSA-65 access key (`SignatureType = 5`).
    const keyAuthorization = KeyAuthorization.from({
      address: vector.accessKeyAddress,
      chainId: 42431n,
      type: 'mlDsa65',
    })
    const signedKeyAuthorization = KeyAuthorization.from(keyAuthorization, {
      signature: sign(KeyAuthorization.getSignPayload(keyAuthorization)),
    })
    expect(KeyAuthorization.serialize(signedKeyAuthorization)).toBe(
      vector.keyAuthorization,
    )

    // Root signs a `tempo_authorization_list` entry directly.
    const authorization = AuthorizationTempo.from({
      address: '0x4444444444444444444444444444444444444444',
      chainId: 42431,
      nonce: 0n,
    })
    const signedAuthorization = AuthorizationTempo.from(authorization, {
      signature: sign(AuthorizationTempo.getSignPayload(authorization)),
    })

    const unsigned = TxEnvelopeTempo.from({
      ...tx,
      authorizationList: [signedAuthorization],
      keyAuthorization: signedKeyAuthorization,
    })
    const signed = TxEnvelopeTempo.from(unsigned, {
      signature: sign(TxEnvelopeTempo.getSignPayload(unsigned)),
    })
    const serialized = TxEnvelopeTempo.serialize(signed)
    expect(serialized === vector.standalone.raw).toMatchInlineSnapshot(`true`)
    expect(TxEnvelopeTempo.hash(signed)).toBe(vector.standalone.hash)
  })

  test('decodes and verifies every role of the Tempo node standalone transaction', () => {
    const envelope = TxEnvelopeTempo.deserialize(vector.standalone.raw)
    expect(TxEnvelopeTempo.serialize(envelope)).toBe(vector.standalone.raw)
    const { authorizationList, keyAuthorization, signature } = envelope
    expect([
      signature!.type,
      keyAuthorization!.type,
      keyAuthorization!.address,
      keyAuthorization!.signature.type,
      authorizationList![0]!.signature.type,
    ]).toMatchInlineSnapshot(`
      [
        "mlDsa65",
        "mlDsa65",
        "0xa7e313a970d49435f31f5a7e1d48e1843bd75f1f",
        "mlDsa65",
        "mlDsa65",
      ]
    `)

    const payload = TxEnvelopeTempo.getSignPayload(envelope)
    expect(
      SignatureEnvelope.extractAddress({ payload, signature: signature! }),
    ).toBe(vector.standalone.sender)
    expect([
      SignatureEnvelope.verify(signature!, {
        address: vector.standalone.sender,
        payload,
      }),
      SignatureEnvelope.verify(keyAuthorization!.signature, {
        address: vector.address,
        payload: KeyAuthorization.getSignPayload(keyAuthorization!),
      }),
      SignatureEnvelope.verify(authorizationList![0]!.signature, {
        address: vector.address,
        payload: AuthorizationTempo.getSignPayload(authorizationList![0]!),
      }),
      // The sender signature does not verify as the key authorization.
      SignatureEnvelope.verify(signature!, {
        address: vector.address,
        payload: KeyAuthorization.getSignPayload(keyAuthorization!),
      }),
    ]).toMatchInlineSnapshot(`
      [
        true,
        true,
        true,
        false,
      ]
    `)
  })

  test('decodes and verifies the Tempo node keychain V2 transaction signed by an ML-DSA-65 access key', () => {
    const envelope = TxEnvelopeTempo.deserialize(vector.keychain.raw)
    expect(TxEnvelopeTempo.serialize(envelope)).toBe(vector.keychain.raw)
    const signature = envelope.signature!
    if (signature.type !== 'keychain') throw new Error('expected keychain')
    expect(TxEnvelopeTempo.hash({ ...envelope, signature })).toBe(
      vector.keychain.hash,
    )
    expect([signature.version, signature.userAddress, signature.inner.type])
      .toMatchInlineSnapshot(`
      [
        "v2",
        "0x495f51f350528de569de0d9bb769820441eed62a",
        "mlDsa65",
      ]
    `)
    const payload = TxEnvelopeTempo.getSignPayload(envelope, {
      from: signature.userAddress,
    })
    expect(
      SignatureEnvelope.extractAddress({ payload, root: true, signature }),
    ).toBe(vector.keychain.sender)
    expect([
      SignatureEnvelope.verify(signature.inner, {
        address: vector.accessKeyAddress,
        payload,
      }),
      SignatureEnvelope.verify(signature.inner, {
        address: vector.accessKeyAddress,
        payload: TxEnvelopeTempo.getSignPayload(envelope),
      }),
    ]).toMatchInlineSnapshot(`
      [
        true,
        false,
      ]
    `)
  })

  test('serializes the fee payer payload for an ML-DSA-65 sender', () => {
    const serialized = TxEnvelopeTempo.serialize(TxEnvelopeTempo.from(tx), {
      format: 'feePayer',
      signature: envelope,
    })
    expect(Hex.slice(serialized, 0, 1)).toMatchInlineSnapshot(`"0x78"`)
    // The fee payer signs over the sender derived from the ML-DSA-65 public key.
    expect(serialized.includes(vector.address.slice(2))).toMatchInlineSnapshot(
      `true`,
    )
  })
})

describe('TIP-1193 RPC key types', () => {
  test('KeyAuthorization encodes SignatureType::MlDsa65 = 5 and the mlDsa65 RPC key type', () => {
    const authorization = KeyAuthorization.from({
      address: vector.accessKeyAddress,
      chainId: 42431n,
      type: 'mlDsa65',
    })
    const tuple = KeyAuthorization.toTuple(authorization)
    expect(tuple[0][1]).toMatchInlineSnapshot(`"0x05"`)
    expect(KeyAuthorization.fromTuple(tuple).type).toMatchInlineSnapshot(
      `"mlDsa65"`,
    )

    const signed = KeyAuthorization.from(authorization, { signature: envelope })
    const rpc = KeyAuthorization.toRpc(signed)
    expect(rpc.keyType).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(rpc.signature).toMatchObject({ type: 'mlDsa65' })
    expect(KeyAuthorization.fromRpc(rpc)).toEqual(signed)
  })

  test('AccountSimulation and TransactionRequest pass the mlDsa65 key type through', () => {
    const spec: AccountSimulation.Spec = {
      approvals: [
        { keyType: 'secp256k1', owner: ecdsaAddr },
        { keyType: 'mlDsa65', owner: vector.address },
      ],
      config: AccountConfig.from({
        owners: [
          { owner: ecdsaAddr, weight: 1 },
          { owner: vector.address, weight: 1 },
        ],
        threshold: 2,
      }),
    }
    const rpc = AccountSimulation.toRpc(spec)
    expect(rpc.approvals[1]!.keyType).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(AccountSimulation.fromRpc(rpc)).toEqual(spec)

    const request = TransactionRequest.toRpc({
      calls: [{ to: ecdsaAddr }],
      chainId: 42431,
      keyType: 'mlDsa65',
    })
    expect(request.keyType).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(TransactionRequest.fromRpc(request).keyType).toBe('mlDsa65')
  })
})
