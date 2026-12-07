import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, Hash, Hex, Secp256k1, SlhDsaShake128s } from 'ox'
import {
  AccountConfig,
  AccountOperation,
  AccountSimulation,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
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
  configurableKeychainMessage: Hex.Hex
  configurableMessage: Hex.Hex
  configurableTx: Hex.Hex
  hash: Hex.Hex
  message: Hex.Hex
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

  test('verifies Tempo node signatures per role and rejects cross-role reuse', () => {
    const message = SignatureEnvelope.getSlhDsaSignPayload({
      hash: vector.hash,
      role: 'message',
    })
    const configurableMessage = SignatureEnvelope.getSlhDsaSignPayload({
      account: vector.account,
      hash: vector.hash,
      role: 'configurableMessage',
      version: BigInt(vector.version),
    })
    const verify = (signature: Hex.Hex, role: typeof message) =>
      SignatureEnvelope.verify(
        { publicKey: vector.publicKey, signature, type: 'slhDsa128' },
        { address: vector.address, ...role },
      )

    expect([
      verify(vector.messageSignature, message),
      verify(vector.configurableMessageSignature, configurableMessage),
      verify(vector.messageSignature, configurableMessage),
      verify(vector.configurableMessageSignature, message),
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

  test('0x06 serialize, deserialize, RPC, extractAddress, and HashSLH-DSA verify', () => {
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
    expect(
      SignatureEnvelope.verify(decoded, {
        context: SignatureEnvelope.slhDsaContext.tx,
        address: addr128,
        payload: hash,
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

    // 0x06 rejected in AuthorizationTempo
    expect(() =>
      AuthorizationTempo.from(
        { address: ecdsaAddr, chainId: 1, nonce: 0n },
        { signature: env128 },
      ),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
  })
})

describe('TIP-1190 KeyAuthorization, TxEnvelopeTempo, AccountSimulation', () => {
  test('KeyAuthorization supports SignatureType::SlhDsa128 = 4 (0x04) and getSignBytes', () => {
    const auth = KeyAuthorization.from({
      address: addr128,
      chainId: 4217n,
      type: 'slhDsa128',
    })
    const tuple = KeyAuthorization.toTuple(auth)
    expect(tuple[0][1]).toBe('0x04')
    expect(KeyAuthorization.fromTuple(tuple as any).type).toBe('slhDsa128')

    const signBytes = KeyAuthorization.getSignBytes(auth)
    expect(Hash.keccak256(signBytes)).toBe(
      KeyAuthorization.getSignPayload(auth),
    )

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

  test('TxEnvelopeTempo.getSignBytes matches getSignPayload preimage', () => {
    const envelope = TxEnvelopeTempo.from({
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })
    const signBytes = TxEnvelopeTempo.getSignBytes(envelope)
    expect(Hex.slice(signBytes, 0, 1)).toBe('0x76')
    expect(Hash.keccak256(signBytes)).toBe(
      TxEnvelopeTempo.getSignPayload(envelope),
    )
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

  test('getSlhDsaSignPayload builds all 10 unique TIP-1190 contexts', () => {
    const contexts = new Set(Object.values(SignatureEnvelope.slhDsaContext))
    expect(contexts.size).toBe(10)

    const { context, payload } = SignatureEnvelope.getSlhDsaSignPayload({
      role: 'configurableKeychainTx',
      delegateAccount: addr128,
      transaction: '0x76c0',
      userAddress: ecdsaAddr,
      version: 3n,
    })
    expect(Bytes.toString(context)).toBe(
      'tempo:configurable-account:keychain:v1',
    )
    expect(payload).toBe(
      Hex.concat('0x04', '0x76c0', ecdsaAddr, addr128, '0x0000000000000003'),
    )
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

  test('AuthorizationTempo rejects slhDsa128 across all entrypoints', () => {
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })
    for (const sig of [env128]) {
      const signed = {
        address: ecdsaAddr,
        chainId: 1,
        nonce: 0n,
        signature: sig,
      } as any
      expect(() => AuthorizationTempo.from(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
      expect(() => AuthorizationTempo.toRpc(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
      expect(() => AuthorizationTempo.toTuple(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
      expect(() =>
        AuthorizationTempo.fromRpc({
          address: ecdsaAddr,
          chainId: '0x1',
          nonce: '0x0',
          signature: SignatureEnvelope.toRpc(sig),
        } as any),
      ).toThrow(SignatureEnvelope.InvalidApprovalError)
    }
  })

  test('AccountOperation supports configV0 SLH-DSA approvals with TIP-1190 HashSLH-DSA payload', async () => {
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

    const sig128 = sigs128.configurableTx
    const approval128 = SignatureEnvelope.serialize({
      publicKey: pk128,
      signature: sig128,
      type: 'slhDsa128',
    })

    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [approval128],
        config,
        hash,
      }),
    ).rejects.toThrow(AccountOperation.InvalidApprovalError)

    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [approval128],
      config,
      hash,
      transaction: txSerialized,
    })
    expect(selection.selectedApprovals).toEqual([approval128])
    expect(selection.weight).toBe(1)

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

  test('AccountOperation verifies SLH-DSA approvals for configurable messages', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: addr128, weight: 1 },
        { owner: ecdsaAddr, weight: 1 },
      ],
      threshold: 1,
    })
    const account = AccountConfig.getAddress(config)
    const message = sigs128.hash
    const approval = SignatureEnvelope.serialize({
      publicKey: pk128,
      signature: sigs128.configurableMessage,
      type: 'slhDsa128',
    })
    const hash = AccountConfig.getSignPayload({
      account,
      config,
      payload: message,
    })

    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [approval],
      config,
      hash,
      message,
    })
    expect(selection.selectedApprovals).toEqual([approval])
    expect(selection.weight).toBe(1)

    // A message the hash does not commit to.
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [approval],
        config,
        hash,
        message: Hex.padLeft('0x01', 32),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: message does not match the operation hash.]`,
    )
  })

  test('AccountOperation verifies SLH-DSA approvals for configurable keychain messages', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: addr128, weight: 1 },
        { owner: ecdsaAddr, weight: 1 },
      ],
      threshold: 1,
    })
    const account = AccountConfig.getAddress(config)
    const userAddress = '0x2222222222222222222222222222222222222222'
    const message = sigs128.hash
    const approval = SignatureEnvelope.serialize({
      publicKey: pk128,
      signature: sigs128.configurableKeychainMessage,
      type: 'slhDsa128',
    })
    const hash = AccountConfig.getSignPayload({
      account,
      config,
      payload: Hash.keccak256(Hex.concat('0x04', message, userAddress)),
    })

    const selection = await AccountOperation.selectApprovals({
      account,
      approvals: [approval],
      config,
      hash,
      message,
      userAddress,
    })
    expect(selection.selectedApprovals).toEqual([approval])
    expect(selection.weight).toBe(1)

    // The plain message approval signs another payload.
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [
          SignatureEnvelope.serialize({
            publicKey: pk128,
            signature: sigs128.configurableMessage,
            type: 'slhDsa128',
          }),
        ],
        config,
        hash,
        message,
        userAddress,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: signature from owner 0x7ba1daddb0a85501988ec1b8515f5875a74ada28 is invalid.]`,
    )

    // Another parent account.
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [approval],
        config,
        hash,
        message,
        userAddress: '0x3333333333333333333333333333333333333333',
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: message does not match the operation hash.]`,
    )

    // Only one operation is allowed.
    await expect(
      AccountOperation.selectApprovals({
        account,
        approvals: [approval],
        config,
        hash,
        message,
        transaction: TxEnvelopeTempo.serialize(
          TxEnvelopeTempo.from({ calls: [{ to: ecdsaAddr }], chainId: 4217 }),
        ),
        userAddress,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[AccountOperation.InvalidApprovalError: Invalid operation approval: only one of transaction, keyAuthorization or message is allowed.]`,
    )
  })
})
