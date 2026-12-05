import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  Bytes,
  Hash,
  Hex,
  Rlp,
  Secp256k1,
  SlhDsaShake128s,
  SlhDsaShake256s,
} from 'ox'
import {
  AccountConfig,
  AccountOperation,
  AccountSimulation,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vitest'

const seed128 =
  '0x1111111111111111111111111111111111111111111111111111111111111111'
const seed256 =
  '0x2222222222222222222222222222222222222222222222222222222222222222'
const sk128 = SlhDsaShake128s.fromSeed(seed128)
const pk128 = SlhDsaShake128s.getPublicKey({ privateKey: sk128 })
const addr128 = SignatureEnvelope.deriveSlhDsa128Address(pk128)

const sk256 = SlhDsaShake256s.fromSeed(seed256)
const pk256 = SlhDsaShake256s.getPublicKey({ privateKey: sk256 })
const ownerId256 = SignatureEnvelope.deriveSlhDsa256OwnerId(pk256)

const ecdsaSk =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const ecdsaAddr = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266' as const

const dummySig128 = Hex.fromBytes(
  new Uint8Array(SlhDsaShake128s.signatureSize).fill(0xab),
)
const dummySig256 = Hex.fromBytes(
  new Uint8Array(SlhDsaShake256s.signatureSize).fill(0xcd),
)

describe('TIP-1190 key & owner-ID derivation', () => {
  test('derives 20-byte address128 and 32-byte ownerId256 disjoint from 20-byte space', () => {
    expect(Hex.size(addr128)).toBe(20)
    expect(Hex.size(ownerId256)).toBe(32)
    expect(Hex.slice(ownerId256, 0, 12)).not.toBe('0x000000000000000000000000')
    expect(AccountConfig.toOwnerId(addr128)).toBe(
      Hex.concat('0x000000000000000000000000', addr128),
    )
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

describe('TIP-1190 configV1 accounts', () => {
  const configV1 = AccountConfig.from({
    format: 1,
    owners: [
      { owner: ecdsaAddr, weight: 1 },
      { owner: addr128, weight: 1 },
      { owner: ownerId256, weight: 2 },
    ],
    threshold: 2,
  })

  test('normalizes 20-byte and 32-byte owners, sorts ascending, encodes 5-tuple RLP', () => {
    expect(configV1.format).toBe(1)
    expect(AccountConfig.isV1(configV1)).toBe(true)
    expect(configV1.owners.every((o) => Hex.size(o.owner) === 32)).toBe(true)
    for (let i = 1; i < configV1.owners.length; i++) {
      expect(
        Hex.toBigInt(configV1.owners[i - 1]!.owner) <
          Hex.toBigInt(configV1.owners[i]!.owner),
      ).toBe(true)
    }

    const tuple = AccountConfig.toTuple(configV1)
    expect(tuple).toHaveLength(5)
    expect(tuple[4]).toBe('0x01')

    const decoded = AccountConfig.fromTuple(tuple)
    expect(decoded).toEqual(configV1)

    const rlp = Rlp.fromHex(tuple as never)
    expect(Hex.size(rlp)).toBeLessThanOrEqual(AccountConfig.maxConfigV1Bytes)
  })

  test('configV1 address and commitment are domain-separated from configV0', () => {
    const v0 = AccountConfig.from({
      owners: [{ owner: ecdsaAddr, weight: 1 }],
      threshold: 1,
    })
    const v1SameOwner = AccountConfig.from({
      format: 1,
      owners: [{ owner: ecdsaAddr, weight: 1 }],
      threshold: 1,
    })
    expect(AccountConfig.getAddress(v1SameOwner)).not.toBe(
      AccountConfig.getAddress(v0),
    )
    expect(AccountConfig.getCommitment(v1SameOwner)).not.toBe(
      AccountConfig.getCommitment(v0),
    )
  })

  test('supports configV0 -> configV1 upgrade and rejects configV1 -> configV0 downgrade', () => {
    const v0 = AccountConfig.from({
      owners: [{ owner: ecdsaAddr, weight: 1 }],
      threshold: 1,
    })
    const upgraded = AccountConfig.update(v0, {
      format: 1,
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: ownerId256, weight: 1 },
      ],
      threshold: 1,
    })
    expect(upgraded.format).toBe(1)
    expect(upgraded.version).toBe(1n)
    expect(upgraded.salt).toBe(v0.salt)

    const rotated = AccountConfig.update(upgraded, {
      owners: [{ owner: ownerId256, weight: 1 }],
      threshold: 1,
    })
    expect(rotated.format).toBe(1)
    expect(rotated.version).toBe(2n)

    expect(() =>
      AccountConfig.update(upgraded, {
        format: 0,
        owners: [{ owner: ecdsaAddr, weight: 1 }],
        threshold: 1,
      }),
    ).toThrow(AccountConfig.InvalidConfigError)
  })

  test('fromUpgrade supports upgradeAccountV1', () => {
    const upgraded = AccountConfig.fromUpgrade(ecdsaAddr, {
      format: 1,
      owners: [{ owner: ownerId256, weight: 1 }],
      threshold: 1,
    })
    expect(upgraded.format).toBe(1)
    expect(upgraded.version).toBe(1n)
    expect(upgraded.owners[0]!.owner).toBe(ownerId256)
  })

  test('rejects invalid formatTag in 5-tuple RLP', () => {
    const tuple = AccountConfig.toTuple(configV1)
    const badTuple = [tuple[0], tuple[1], tuple[2], tuple[3], '0x02'] as any
    expect(() => AccountConfig.fromTuple(badTuple)).toThrow(
      AccountConfig.InvalidConfigError,
    )
  })
})

describe('TIP-1190 SignatureEnvelope 0x06 & 0x07', () => {
  const hash =
    '0x4242424242424242424242424242424242424242424242424242424242424242' as const

  test(
    '0x06 serialize, deserialize, RPC, extractAddress, extractOwnerId, and HashSLH-DSA verify',
    { timeout: 120_000 },
    () => {
      const { context, payload } = SignatureEnvelope.getSlhDsaSignPayload({
        role: 'message',
        hash,
      })
      const sig = SlhDsaShake128s.sign({
        context,
        payload,
        prehash: 'shake256',
        privateKey: sk128,
      })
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
        SignatureEnvelope.extractOwnerId({ payload: hash, signature: decoded }),
      ).toBe(AccountConfig.toOwnerId(addr128))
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
    },
  )

  test('0x07 serialize, deserialize, RPC, extractOwnerId, and HashSLH-DSA verify', () => {
    const fixture = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../test/tempo/slhDsa256Signature.json'),
        'utf8',
      ),
    ) as { signature: Hex.Hex }
    const sig = fixture.signature
    const envelope = SignatureEnvelope.from({
      publicKey: pk256,
      signature: sig,
      type: 'slhDsa256',
    })
    const serialized = SignatureEnvelope.serialize(envelope)
    expect(Hex.size(serialized)).toBe(AccountConfig.slhDsa256SignatureBytes)
    expect(Hex.slice(serialized, 0, 1)).toBe('0x07')

    const decoded = SignatureEnvelope.deserialize(serialized)
    expect(decoded).toEqual(envelope)
    expect(() =>
      SignatureEnvelope.extractAddress({ payload: hash, signature: decoded }),
    ).toThrow(SignatureEnvelope.CoercionError)
    expect(
      SignatureEnvelope.extractOwnerId({ payload: hash, signature: decoded }),
    ).toBe(ownerId256)
    expect(
      SignatureEnvelope.verify(decoded, {
        ownerId: ownerId256,
        payload: hash,
      }),
    ).toBe(true)

    const rpc = SignatureEnvelope.toRpc(envelope)
    expect(SignatureEnvelope.fromRpc(rpc)).toEqual(envelope)
  })

  test('mixed classical + 0x06 + 0x07 configV1 configurable envelope round trips & sorts by 32-byte ownerId', () => {
    const configV1 = AccountConfig.from({
      format: 1,
      owners: [
        { owner: ecdsaAddr, weight: 1 },
        { owner: addr128, weight: 1 },
        { owner: ownerId256, weight: 1 },
      ],
      threshold: 3,
    })
    const account = AccountConfig.getAddress(configV1)
    const digest = AccountConfig.getSignPayload({
      account,
      config: configV1,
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
    const env256 = SignatureEnvelope.from({
      publicKey: pk256,
      signature: dummySig256,
      type: 'slhDsa256',
    })
    const sorted = SignatureEnvelope.sortApprovals({
      account,
      config: configV1,
      payload: hash,
      signatures: [env256, env128, ecdsaSig],
    })
    const recoveredIds = sorted.map((s) =>
      SignatureEnvelope.extractOwnerId({ payload: digest, signature: s }),
    )
    expect(recoveredIds).toEqual(configV1.owners.map((o) => o.owner))

    const configurable = SignatureEnvelope.from({
      account,
      config: configV1,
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
    const env256 = SignatureEnvelope.from({
      publicKey: pk256,
      signature: dummySig256,
      type: 'slhDsa256',
    })

    // 0x07 rejected in configV0
    const configV0 = AccountConfig.from({
      owners: [{ owner: ecdsaAddr, weight: 1 }],
      threshold: 1,
    })
    expect(() =>
      SignatureEnvelope.serialize({
        account: AccountConfig.getAddress(configV0),
        config: configV0,
        signatures: [env256],
        type: 'configurable',
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)

    // 0x07 rejected as direct keychain inner; 0x06 rejected in keychain V1
    expect(() =>
      SignatureEnvelope.serialize({
        inner: env256,
        type: 'keychain',
        userAddress: ecdsaAddr,
        version: 'v2',
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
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

    // 0x07 rejected as standalone TxEnvelopeTempo sender
    expect(() =>
      TxEnvelopeTempo.from({
        calls: [{ to: ecdsaAddr }],
        chainId: 4217,
        signature: env256,
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)

    // 0x06 & 0x07 rejected in AuthorizationTempo
    expect(() =>
      AuthorizationTempo.from(
        { address: ecdsaAddr, chainId: 1, nonce: 0n },
        { signature: env128 },
      ),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
    expect(() =>
      AuthorizationTempo.from(
        { address: ecdsaAddr, chainId: 1, nonce: 0n },
        { signature: env256 },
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

    // 0x07 rejected as direct KeyAuthorization root signer
    const env256 = SignatureEnvelope.from({
      publicKey: pk256,
      signature: dummySig256,
      type: 'slhDsa256',
    })
    expect(() =>
      KeyAuthorization.toTuple(
        KeyAuthorization.from(auth, { signature: env256 as any }),
      ),
    ).toThrow(KeyAuthorization.InvalidSignatureTypeError)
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

  test('AccountSimulation supports configV1, bytes32 owners, slhDsa128 and slhDsa256', () => {
    const configV1 = AccountConfig.from({
      format: 1,
      owners: [
        { owner: addr128, weight: 1 },
        { owner: ownerId256, weight: 2 },
      ],
      threshold: 2,
    })
    const spec: AccountSimulation.Spec = {
      approvals: [
        { keyType: 'slhDsa128', owner: AccountConfig.toOwnerId(addr128) },
        { keyType: 'slhDsa256', owner: ownerId256 },
      ],
      config: configV1,
    }
    const rpc = AccountSimulation.toRpc(spec)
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
  test('AccountConfig.from rejects format: 0 with 32-byte owner IDs', () => {
    expect(() =>
      AccountConfig.from({
        format: 0,
        owners: [{ owner: ownerId256, weight: 1 }],
        threshold: 1,
      }),
    ).toThrow(AccountConfig.InvalidConfigError)
  })

  test('TxEnvelopeTempo rejects slhDsa256 via options.signature and handles feePayer for slhDsa128 and configurable', () => {
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })
    const env256 = SignatureEnvelope.from({
      publicKey: pk256,
      signature: dummySig256,
      type: 'slhDsa256',
    })
    const unsigned = TxEnvelopeTempo.from({
      calls: [{ to: ecdsaAddr }],
      chainId: 4217,
      nonce: 1n,
    })

    expect(() => TxEnvelopeTempo.from(unsigned, { signature: env256 })).toThrow(
      SignatureEnvelope.InvalidApprovalError,
    )
    expect(() =>
      TxEnvelopeTempo.serialize(unsigned, { signature: env256 }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)

    const feePayer128 = TxEnvelopeTempo.serialize(unsigned, {
      format: 'feePayer',
      signature: env128,
    })
    expect(feePayer128.startsWith('0x78')).toBe(true)

    const configV1 = AccountConfig.from({
      format: 1,
      owners: [{ owner: ownerId256, weight: 1 }],
      threshold: 1,
    })
    const configurable = SignatureEnvelope.from({
      account: AccountConfig.getAddress(configV1),
      config: configV1,
      signatures: [env256],
    })
    const feePayerCfg = TxEnvelopeTempo.serialize(unsigned, {
      format: 'feePayer',
      signature: configurable,
    })
    expect(feePayerCfg.startsWith('0x78')).toBe(true)
  })

  test('AuthorizationTempo rejects slhDsa128 and slhDsa256 across all entrypoints', () => {
    const env128 = SignatureEnvelope.from({
      publicKey: pk128,
      signature: dummySig128,
      type: 'slhDsa128',
    })
    const env256 = SignatureEnvelope.from({
      publicKey: pk256,
      signature: dummySig256,
      type: 'slhDsa256',
    })
    const untagged128 = {
      publicKey: pk128,
      signature: dummySig128,
    }
    const untagged256 = {
      publicKey: pk256,
      signature: dummySig256,
    }
    const unsigned = {
      address: ecdsaAddr,
      chainId: 1,
      nonce: 0n,
    }
    for (const sig of [env128, env256, untagged128, untagged256]) {
      const signed = {
        ...unsigned,
        signature: sig,
      } as any
      expect(() => AuthorizationTempo.from(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
      expect(() =>
        AuthorizationTempo.from(unsigned, { signature: sig as any }),
      ).toThrow(SignatureEnvelope.InvalidApprovalError)
      expect(() => AuthorizationTempo.toRpc(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
      expect(() => AuthorizationTempo.toTuple(signed)).toThrow(
        SignatureEnvelope.InvalidApprovalError,
      )
    }
    for (const sig of [env128, env256]) {
      expect(() =>
        AuthorizationTempo.fromRpc({
          address: ecdsaAddr,
          chainId: '0x1',
          nonce: '0x0',
          signature: SignatureEnvelope.toRpc(sig),
        } as any),
      ).toThrow(SignatureEnvelope.InvalidApprovalError)
    }

    // Untagged SLH-DSA-256s is also rejected by TxEnvelopeTempo and KeyAuthorization.
    expect(() =>
      TxEnvelopeTempo.from({
        calls: [{ to: ecdsaAddr }],
        chainId: 1,
        signature: untagged256 as any,
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
    expect(() =>
      TxEnvelopeTempo.assert({
        calls: [{ to: ecdsaAddr }],
        chainId: 1,
        signature: untagged256 as any,
        type: 'tempo',
      }),
    ).toThrow(SignatureEnvelope.InvalidApprovalError)
    expect(() =>
      KeyAuthorization.from({
        address: ecdsaAddr,
        chainId: 1n,
        signature: untagged256 as any,
        type: 'secp256k1',
      }),
    ).toThrow(KeyAuthorization.InvalidSignatureTypeError)
    expect(() =>
      KeyAuthorization.toTuple({
        address: ecdsaAddr,
        chainId: 1n,
        signature: untagged256 as any,
        type: 'secp256k1',
      }),
    ).toThrow(KeyAuthorization.InvalidSignatureTypeError)
  })

  test(
    'AccountOperation supports configV1 SLH-DSA approvals with TIP-1190 HashSLH-DSA payload',
    { timeout: 120_000 },
    async () => {
      const configV1 = AccountConfig.from({
        format: 1,
        owners: [
          { owner: addr128, weight: 1 },
          { owner: ownerId256, weight: 1 },
        ],
        threshold: 1,
      })
      const account = AccountConfig.getAddress(configV1)
      const unsigned = TxEnvelopeTempo.from({
        calls: [{ to: ecdsaAddr }],
        chainId: 4217,
        nonce: 1n,
      })
      const txSerialized = TxEnvelopeTempo.serialize(unsigned)
      const txBytes = TxEnvelopeTempo.getSignBytes(unsigned)
      const hash = AccountOperation.getHash({
        account,
        config: configV1,
        transaction: txSerialized,
        type: 'transaction',
      })

      const { context, payload } = SignatureEnvelope.getSlhDsaSignPayload({
        account,
        role: 'configurableTx',
        transaction: txBytes,
        version: configV1.version,
      })
      const sig128 = SlhDsaShake128s.sign({
        context,
        payload,
        prehash: 'shake256',
        privateKey: sk128,
      })
      const approval128 = SignatureEnvelope.serialize({
        publicKey: pk128,
        signature: sig128,
        type: 'slhDsa128',
      })

      await expect(
        AccountOperation.selectApprovals({
          account,
          approvals: [approval128],
          config: configV1,
          hash,
        }),
      ).rejects.toThrow(AccountOperation.InvalidApprovalError)

      const selection = await AccountOperation.selectApprovals({
        account,
        approvals: [approval128],
        config: configV1,
        hash,
        transaction: txSerialized,
      })
      expect(selection.selectedApprovals).toEqual([approval128])
      expect(selection.weight).toBe(1)

      const approval256 = SignatureEnvelope.serialize({
        publicKey: pk256,
        signature: dummySig256,
        type: 'slhDsa256',
      })
      const operation = AccountOperation.from({
        account,
        approvals: [approval256],
        config: configV1,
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
      expect(operation.approvals).toEqual([approval256])
      const finalTx = AccountOperation.serializeTransaction(operation, {
        approvals: [approval256],
      })
      expect(finalTx.startsWith('0x76')).toBe(true)
    },
  )
})
