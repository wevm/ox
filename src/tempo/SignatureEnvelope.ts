import { sha512 } from '@noble/hashes/sha2'
import { shake256 } from '@noble/hashes/sha3'
import * as Address from '../core/Address.js'
import * as Bytes from '../core/Bytes.js'
import * as Errors from '../core/Errors.js'
import * as Hex from '../core/Hex.js'
import type {
  Assign,
  Compute,
  IsNarrowable,
  OneOf,
  PartialBy,
  UnionPartialBy,
} from '../core/internal/types.js'
import * as Json from '../core/Json.js'
import * as ox_MlDsa87 from '../core/MlDsa87.js'
import * as ox_P256 from '../core/P256.js'
import type * as PublicKey from '../core/PublicKey.js'
import * as Rlp from '../core/Rlp.js'
import * as ox_Secp256k1 from '../core/Secp256k1.js'
import * as Signature from '../core/Signature.js'
import * as ox_SlhDsaShake128s from '../core/SlhDsaShake128s.js'
import * as ox_SlhDsaShake256s from '../core/SlhDsaShake256s.js'
import type * as WebAuthnP256 from '../core/WebAuthnP256.js'
import * as ox_WebAuthnP256 from '../core/WebAuthnP256.js'
import * as AccountConfig from './AccountConfig.js'
import * as WebauthnData from './internal/webauthnData.js'

/** Signature type identifiers for encoding/decoding */
const serializedP256Type = '0x01'
const serializedWebAuthnType = '0x02'
const serializedKeychainType = '0x03'
const serializedKeychainV2Type = '0x04'
const serializedConfigurableType = '0x05'
const serializedSlhDsa128Type = '0x06'
const serializedSlhDsa256Type = '0x07'
const serializedMlDsa87Type = '0x0a'

const slhDsa128AddressDomain = 'tempo:slh-dsa:shake-128s:address:v1'
const slhDsa256OwnerDomain = 'tempo:slh-dsa:shake-256s:owner:v1'
const mlDsa87AddressDomain = 'tempo:ml-dsa-87:address:v1'
const mlDsa87OwnerDomain = 'tempo:ml-dsa-87:owner:v1'
const zeroPrefix12 = '0x000000000000000000000000'

/** FIPS 205 HashSLH-DSA domain-separation context strings by Tempo signing role (TIP-1190). */
export const slhDsaContext = {
  configurableKeyAuthorization: 'tempo:configurable-account:key-auth:v1',
  configurableKeychainMessage: 'tempo:configurable-account:keychain-message:v1',
  configurableKeychainTx: 'tempo:configurable-account:keychain:v1',
  configurableMessage: 'tempo:configurable-account:message:v1',
  configurableTx: 'tempo:configurable-account:tx:v1',
  keyAuthorization: 'tempo:key-auth:v1',
  keychainMessage: 'tempo:keychain:message:v1',
  keychainTx: 'tempo:keychain:tx:v1',
  message: 'tempo:message:v1',
  tx: 'tempo:tx:v1',
} as const

/**
 * Maximum WebAuthn signature size in bytes, excluding the type identifier
 * (Tempo's `MAX_WEBAUTHN_SIGNATURE_LENGTH`).
 */
const maxWebAuthnSize = 2048

type EnvelopeOneOf<
  union extends object,
  keys extends PropertyKey,
> = union extends union
  ? Compute<
      union & {
        [key in Exclude<keys, keyof union>]?: undefined
      }
    >
  : never

type SignatureEnvelopeKey =
  | 'account'
  | 'config'
  | 'inner'
  | 'keyId'
  | 'metadata'
  | 'prehash'
  | 'publicKey'
  | 'signature'
  | 'signatures'
  | 'type'
  | 'userAddress'
  | 'version'

type SignatureEnvelopeRpcKey =
  | 'keyId'
  | 'metadata'
  | 'preHash'
  | 'pubKeyX'
  | 'pubKeyY'
  | 'publicKey'
  | 'r'
  | 's'
  | 'signature'
  | 'type'
  | 'userAddress'
  | 'v'
  | 'version'
  | 'webauthnData'
  | 'yParity'

/** Serialized magic identifier for Tempo signature envelopes. */
export const magicBytes =
  '0x7777777777777777777777777777777777777777777777777777777777777777' // 32 "T"s

/**
 * Statically determines the signature type of an envelope at compile time.
 *
 * @example
 * ```ts twoslash
 * import type { SignatureEnvelope } from 'ox/tempo'
 *
 * type Type = SignatureEnvelope.GetType<{ r: bigint; s: bigint; yParity: number }>
 * // @log: 'secp256k1'
 * ```
 */
export type GetType<
  envelope extends PartialBy<SignatureEnvelope, 'type'> | unknown,
> = unknown extends envelope
  ? envelope extends unknown
    ? Type
    : never
  : envelope extends { type: infer T extends Type }
    ? T
    : envelope extends {
          prehash: boolean
          publicKey: PublicKey.PublicKey
          signature: { r: bigint; s: bigint }
        }
      ? 'p256'
      : envelope extends {
            metadata: any
            publicKey: PublicKey.PublicKey
            signature: { r: bigint; s: bigint }
          }
        ? 'webAuthn'
        : envelope extends { r: bigint; s: bigint; yParity: number }
          ? 'secp256k1'
          : envelope extends {
                signature: { r: bigint; s: bigint; yParity: number }
              }
            ? 'secp256k1'
            : envelope extends {
                  publicKey: Hex.Hex
                  signature: Hex.Hex
                }
              ? 'slhDsa128' | 'slhDsa256' | 'mlDsa87'
              : envelope extends {
                    userAddress: Address.Address
                  }
                ? 'keychain'
                : envelope extends {
                      account: Address.Address
                      config: AccountConfig.Input
                      signatures: any
                    }
                  ? 'configurable'
                  : never

/**
 * Represents a signature envelope that can contain different signature types.
 *
 * Tempo transactions support multiple signature types, each with different wire formats:
 *
 * - **secp256k1** (no type prefix, 65 bytes): Standard Ethereum ECDSA signature. The sender
 *   address is recovered via `ecrecover`. Base transaction cost: 21,000 gas.
 *
 * - **p256** (type `0x01`, 130 bytes): P256/secp256r1 curve signature for passkey accounts.
 *   Includes embedded public key (64 bytes) and prehash flag. Enables native WebCrypto
 *   key support. Additional gas cost: +5,000 gas over secp256k1.
 *
 * - **webAuthn** (type `0x02`, 129-2049 bytes): WebAuthn signature with authenticator data
 *   and clientDataJSON. Enables browser passkey authentication. The signature is also
 *   charged as calldata (16 gas/non-zero byte, 4 gas/zero byte).
 *
 * - **keychain** (type `0x03` V1, `0x04` V2): Access key signature that wraps an inner signature
 *   (secp256k1, p256, or webAuthn). Format: type byte + user_address (20 bytes) + inner signature.
 *   V2 binds the signature to the user account via `keccak256(0x04 || sigHash || userAddress)`.
 *   The protocol validates the access key authorization via the AccountKeychain precompile.
 *
 * - **configurable** (type `0x05`): Configurable account signature carrying the account address,
 *   its complete current configuration, and primitive owner approvals over the version-bound digest.
 *
 * [Signature Types Specification](https://docs.tempo.xyz/protocol/transactions/spec-tempo-transaction#signature-types)
 */
export type SignatureEnvelope<bigintType = bigint, numberType = number> =
  | EnvelopeOneOf<
      | Secp256k1<bigintType, numberType>
      | P256<bigintType, numberType>
      | WebAuthn<bigintType, numberType>
      | SlhDsa128
      | SlhDsa256
      | MlDsa87
      | Keychain<bigintType, numberType>,
      SignatureEnvelopeKey
    >
  | EnvelopeOneOf<Configurable<bigintType, numberType>, SignatureEnvelopeKey>

/**
 * RPC-formatted signature envelope.
 */
export type SignatureEnvelopeRpc =
  | EnvelopeOneOf<
      | Secp256k1Rpc
      | P256Rpc
      | WebAuthnRpc
      | SlhDsa128Rpc
      | SlhDsa256Rpc
      | MlDsa87Rpc
      | KeychainRpc,
      SignatureEnvelopeRpcKey
    >
  | ConfigurableRpc

/** Primitive signature envelope accepted by protocol sidecars. */
export type Primitive<bigintType = bigint, numberType = number> = OneOf<
  | Secp256k1<bigintType, numberType>
  | P256<bigintType, numberType>
  | WebAuthn<bigintType, numberType>
  | SlhDsa128
  | SlhDsa256
  | MlDsa87
>

/** RPC-formatted primitive signature envelope. */
export type PrimitiveRpc = OneOf<
  | Secp256k1Rpc
  | P256Rpc
  | WebAuthnRpc
  | SlhDsa128Rpc
  | SlhDsa256Rpc
  | MlDsa87Rpc
>

/**
 * Keychain signature version.
 *
 * - `'v1'`: Legacy format. Inner signature signs the raw `sig_hash` directly. Deprecated at T1C.
 * - `'v2'`: Inner signature signs `keccak256(0x04 || sig_hash || user_address)`, binding the
 *   signature to the specific user account.
 */
export type KeychainVersion = 'v1' | 'v2'

export type Keychain<bigintType = bigint, numberType = number> = {
  /** The actual signature from the access key (can be Secp256k1, P256, or WebAuthn) */
  inner: SignatureEnvelope<bigintType, numberType>
  /** The access key address (recovered address of the access key signer). */
  keyId?: Address.Address | undefined
  type: 'keychain'
  /** Root account address that this transaction is being executed for */
  userAddress: Address.Address
  /** Keychain signature version. @default 'v2' */
  version?: KeychainVersion | undefined
}

export type KeychainRpc = {
  keyId?: Address.Address | undefined
  signature: SignatureEnvelopeRpc
  type: 'keychain'
  userAddress: Address.Address
  version?: KeychainVersion | undefined
}

/**
 * Configurable account signature (type `0x05`).
 *
 * Carries the account's complete current configuration and primitive owner
 * approvals over its version-bound digest. The node validates the account
 * identity or stored commitment and the owner quorum against chain state.
 */
export type Configurable<bigintType = bigint, numberType = number> = {
  /** Permanent account address. */
  account: Address.Address
  /** Complete current configuration, included in every signature. */
  config: AccountConfig.Config<bigintType, numberType>
  /** Primitive owner approvals in ascending recovered-address order. */
  signatures: readonly Primitive<bigintType, numberType>[]
  type: 'configurable'
}

/** RLP-encoded `[account, config, signatures]`, without the `0x05` type byte. */
export type ConfigurableRpc = Hex.Hex

export type P256<bigintType = bigint, numberType = number> = {
  prehash: boolean
  publicKey: PublicKey.PublicKey
  signature: Signature.Signature<false, bigintType, numberType>
  type: 'p256'
}

export type P256Rpc = {
  preHash: boolean
  pubKeyX: Hex.Hex
  pubKeyY: Hex.Hex
  r: Hex.Hex
  s: Hex.Hex
  type: 'p256'
}

export type Secp256k1<bigintType = bigint, numberType = number> = {
  signature: Signature.Signature<true, bigintType, numberType>
  type: 'secp256k1'
}

export type Secp256k1Rpc = Compute<
  Signature.Rpc<true> & {
    type: 'secp256k1'
    v?: Hex.Hex | undefined
  }
>

export type Secp256k1Flat<
  bigintType = bigint,
  numberType = number,
> = Signature.Signature<true, bigintType, numberType> & {
  type?: 'secp256k1' | undefined
}

export type WebAuthn<bigintType = bigint, numberType = number> = {
  metadata: Pick<
    WebAuthnP256.SignMetadata,
    'authenticatorData' | 'clientDataJSON'
  >
  publicKey: PublicKey.PublicKey
  signature: Signature.Signature<false, bigintType, numberType>
  type: 'webAuthn'
}

export type WebAuthnRpc = {
  pubKeyX: Hex.Hex
  pubKeyY: Hex.Hex
  r: Hex.Hex
  s: Hex.Hex
  type: 'webAuthn'
  webauthnData: Hex.Hex
}

/** SLH-DSA-SHAKE-128s HashSLH-DSA signature envelope (type `0x06`, 7,889 bytes, TIP-1190). */
export type SlhDsa128 = {
  /** Raw 32-byte FIPS 205 public key (`PK.seed || PK.root`). */
  publicKey: Hex.Hex
  /** Raw 7,856-byte FIPS 205 HashSLH-DSA-SHAKE-128s signature. */
  signature: Hex.Hex
  type: 'slhDsa128'
}

export type SlhDsa128Rpc = {
  publicKey: Hex.Hex
  signature: Hex.Hex
  /** The node tags SLH-DSA-SHAKE-128s signatures `slhDsa128s`. */
  type: 'slhDsa128s'
}

/** SLH-DSA-SHAKE-256s HashSLH-DSA signature envelope (type `0x07`, 29,857 bytes, TIP-1190). */
export type SlhDsa256 = {
  /** Raw 64-byte FIPS 205 public key (`PK.seed || PK.root`). */
  publicKey: Hex.Hex
  /** Raw 29,792-byte FIPS 205 HashSLH-DSA-SHAKE-256s signature. */
  signature: Hex.Hex
  type: 'slhDsa256'
}

export type SlhDsa256Rpc = {
  publicKey: Hex.Hex
  signature: Hex.Hex
  type: 'slhDsa256'
}

/** ML-DSA-87 signature envelope (type `0x0a`, 7,220 bytes, TIP-1193). */
export type MlDsa87 = {
  /** Raw 2,592-byte FIPS 204 public key. */
  publicKey: Hex.Hex
  /** Raw 4,627-byte FIPS 204 ML-DSA-87 signature. */
  signature: Hex.Hex
  type: 'mlDsa87'
}

export type MlDsa87Rpc = {
  publicKey: Hex.Hex
  signature: Hex.Hex
  type: 'mlDsa87'
}

/** Hex-encoded serialized signature envelope. */
export type Serialized = Hex.Hex

/** List of supported signature types. */
export const types = [
  'secp256k1',
  'p256',
  'webAuthn',
  'slhDsa128',
  'slhDsa256',
  'mlDsa87',
] as const

/** Union type of supported signature types. */
export type Type = (typeof types)[number]

/**
 * Asserts that a {@link ox#SignatureEnvelope.SignatureEnvelope} is valid.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * SignatureEnvelope.assert({
 *   type: 'secp256k1',
 *   signature: {
 *     r: 0n,
 *     s: 0n,
 *     yParity: 0,
 *   },
 * })
 * ```
 *
 * @param envelope - The signature envelope to assert.
 * @throws `CoercionError` if the envelope type cannot be determined or is not supported.
 */
export function assert(envelope: PartialBy<SignatureEnvelope, 'type'>): void {
  const type = getType(envelope)

  if (type === 'secp256k1') {
    const secp256k1 = envelope as Secp256k1
    Signature.assert(secp256k1.signature)
    return
  }

  if (type === 'p256') {
    const p256 = envelope as P256
    const missing: string[] = []

    if (typeof p256.signature?.r !== 'bigint') missing.push('signature.r')
    if (typeof p256.signature?.s !== 'bigint') missing.push('signature.s')
    if (typeof p256.prehash !== 'boolean') missing.push('prehash')
    if (!p256.publicKey) missing.push('publicKey')
    else {
      if (typeof p256.publicKey.x !== 'bigint') missing.push('publicKey.x')
      if (typeof p256.publicKey.y !== 'bigint') missing.push('publicKey.y')
    }

    if (missing.length > 0)
      throw new MissingPropertiesError({ envelope, missing, type: 'p256' })
    return
  }

  if (type === 'webAuthn') {
    const webauthn = envelope as WebAuthn
    const missing: string[] = []

    if (typeof webauthn.signature?.r !== 'bigint') missing.push('signature.r')
    if (typeof webauthn.signature?.s !== 'bigint') missing.push('signature.s')
    if (!webauthn.metadata) missing.push('metadata')
    else {
      if (!webauthn.metadata.authenticatorData)
        missing.push('metadata.authenticatorData')
      if (!webauthn.metadata.clientDataJSON)
        missing.push('metadata.clientDataJSON')
    }
    if (!webauthn.publicKey) missing.push('publicKey')
    else {
      if (typeof webauthn.publicKey.x !== 'bigint') missing.push('publicKey.x')
      if (typeof webauthn.publicKey.y !== 'bigint') missing.push('publicKey.y')
    }

    if (missing.length > 0)
      throw new MissingPropertiesError({ envelope, missing, type: 'webAuthn' })
    return
  }

  if (type === 'keychain') {
    const keychain = envelope as Keychain
    assertKeychainInner(keychain)
    assert(keychain.inner)
    return
  }

  if (type === 'slhDsa128') {
    const slh = envelope as SlhDsa128
    const missing: string[] = []
    if (typeof slh.publicKey !== 'string') missing.push('publicKey')
    if (typeof slh.signature !== 'string') missing.push('signature')
    if (missing.length > 0)
      throw new MissingPropertiesError({ envelope, missing, type: 'slhDsa128' })
    if (
      !Hex.validate(slh.publicKey) ||
      Hex.size(slh.publicKey) !== ox_SlhDsaShake128s.publicKeySize
    )
      throw new InvalidApprovalError({
        reason: `SLH-DSA-128s public key must be ${ox_SlhDsaShake128s.publicKeySize} bytes`,
      })
    if (
      !Hex.validate(slh.signature) ||
      Hex.size(slh.signature) !== ox_SlhDsaShake128s.signatureSize
    )
      throw new InvalidApprovalError({
        reason: `SLH-DSA-128s signature must be ${ox_SlhDsaShake128s.signatureSize} bytes`,
      })
    return
  }

  if (type === 'slhDsa256') {
    const slh = envelope as SlhDsa256
    const missing: string[] = []
    if (typeof slh.publicKey !== 'string') missing.push('publicKey')
    if (typeof slh.signature !== 'string') missing.push('signature')
    if (missing.length > 0)
      throw new MissingPropertiesError({ envelope, missing, type: 'slhDsa256' })
    if (
      !Hex.validate(slh.publicKey) ||
      Hex.size(slh.publicKey) !== ox_SlhDsaShake256s.publicKeySize
    )
      throw new InvalidApprovalError({
        reason: `SLH-DSA-256s public key must be ${ox_SlhDsaShake256s.publicKeySize} bytes`,
      })
    if (
      !Hex.validate(slh.signature) ||
      Hex.size(slh.signature) !== ox_SlhDsaShake256s.signatureSize
    )
      throw new InvalidApprovalError({
        reason: `SLH-DSA-256s signature must be ${ox_SlhDsaShake256s.signatureSize} bytes`,
      })
    deriveSlhDsa256OwnerId(slh.publicKey)
    return
  }

  if (type === 'mlDsa87') {
    const ml = envelope as MlDsa87
    const missing: string[] = []
    if (typeof ml.publicKey !== 'string') missing.push('publicKey')
    if (typeof ml.signature !== 'string') missing.push('signature')
    if (missing.length > 0)
      throw new MissingPropertiesError({ envelope, missing, type: 'mlDsa87' })
    if (
      !Hex.validate(ml.publicKey) ||
      Hex.size(ml.publicKey) !== ox_MlDsa87.publicKeySize
    )
      throw new InvalidApprovalError({
        reason: `ML-DSA-87 public key must be ${ox_MlDsa87.publicKeySize} bytes`,
      })
    if (
      !Hex.validate(ml.signature) ||
      Hex.size(ml.signature) !== ox_MlDsa87.signatureSize
    )
      throw new InvalidApprovalError({
        reason: `ML-DSA-87 signature must be ${ox_MlDsa87.signatureSize} bytes`,
      })
    return
  }

  if (type === 'configurable') {
    const configurable = envelope as Configurable
    assertConfigurable(configurable)
    return
  }

  throw new CoercionError({ envelope })
}

export declare namespace assert {
  type ErrorType =
    | CoercionError
    | InvalidApprovalError
    | MissingPropertiesError
    | AccountConfig.assert.ErrorType
    | AccountConfig.getAddress.ErrorType
    | Signature.assert.ErrorType
    | Errors.GlobalErrorType
}

function assertKeychainInner(keychain: Keychain): void {
  const type = getType(keychain.inner)
  if (type === 'keychain')
    throw new InvalidApprovalError({
      reason: 'keychain signatures cannot wrap a keychain signature',
    })
  if (type === 'slhDsa256')
    throw new InvalidApprovalError({
      reason:
        'SLH-DSA-256s cannot be a direct keychain access key; use a configurable account delegate',
    })
  if (
    keychain.version === 'v1' &&
    (type === 'configurable' || type === 'slhDsa128' || type === 'mlDsa87')
  )
    throw new InvalidApprovalError({
      reason:
        type === 'slhDsa128'
          ? 'SLH-DSA-128s access keys require keychain V2'
          : type === 'mlDsa87'
            ? 'ML-DSA-87 access keys require keychain V2'
            : 'configurable access keys require keychain V2',
    })
}

function assertConfigurable(envelope: Configurable): void {
  const missing: string[] = []
  if (!envelope.account) missing.push('account')
  if (!envelope.config) missing.push('config')
  if (!Array.isArray(envelope.signatures)) missing.push('signatures')
  if (missing.length > 0)
    throw new MissingPropertiesError({
      envelope,
      missing,
      type: 'configurable',
    })
  if (
    !Address.validate(envelope.account) ||
    Hex.toBigInt(envelope.account) === 0n
  )
    throw new InvalidApprovalError({
      reason: 'configurable account must be a valid address',
    })

  AccountConfig.assert(envelope.config)
  const isV1 = AccountConfig.isV1(envelope.config)
  const accountOwnerId = AccountConfig.toOwnerId(envelope.account)
  if (
    (envelope.config.version ?? 0n) === 0n &&
    envelope.config.owners.some((owner) =>
      isV1
        ? Hex.isEqual(owner.owner, accountOwnerId)
        : Address.isEqual(owner.owner, envelope.account),
    )
  )
    throw new InvalidApprovalError({
      reason: 'configurable account cannot be an owner',
    })
  if (
    envelope.signatures.length === 0 ||
    envelope.signatures.length > AccountConfig.maxSignatures
  )
    throw new InvalidApprovalError({
      reason: `configurable signature must include 1 to ${AccountConfig.maxSignatures} owner approvals`,
    })
  for (const inner of envelope.signatures) {
    const type = getType(inner as SignatureEnvelope)
    if (type === 'keychain' || type === 'configurable')
      throw new InvalidApprovalError({
        reason: 'owner approvals must be primitive signatures',
      })
    if (type === 'slhDsa256' && !isV1)
      throw new InvalidApprovalError({
        reason:
          'SLH-DSA-256s approvals require a configV1 account configuration',
      })
    if (type === 'mlDsa87' && isV1)
      throw new InvalidApprovalError({
        reason:
          'ML-DSA-87 approvals are only supported in configV0 account configurations',
      })
    assert(inner)

    const innerSize = Hex.size(serialize(inner))
    if (type === 'slhDsa128') {
      if (innerSize !== AccountConfig.slhDsa128SignatureBytes)
        throw new InvalidApprovalError({
          reason: `SLH-DSA-128s owner signature must be ${AccountConfig.slhDsa128SignatureBytes} bytes`,
        })
    } else if (type === 'slhDsa256') {
      if (innerSize !== AccountConfig.slhDsa256SignatureBytes)
        throw new InvalidApprovalError({
          reason: `SLH-DSA-256s owner signature must be ${AccountConfig.slhDsa256SignatureBytes} bytes`,
        })
    } else if (type === 'mlDsa87') {
      if (innerSize !== AccountConfig.mlDsa87SignatureBytes)
        throw new InvalidApprovalError({
          reason: `ML-DSA-87 owner signature must be ${AccountConfig.mlDsa87SignatureBytes} bytes`,
        })
    } else if (innerSize > AccountConfig.maxOwnerSignatureBytes)
      throw new InvalidApprovalError({
        reason: `configurable owner signature exceeds ${AccountConfig.maxOwnerSignatureBytes} bytes`,
      })
  }
}

/**
 * Extracts the address of the signer from a {@link ox#SignatureEnvelope.SignatureEnvelope}.
 *
 * - **secp256k1**: Recovers the address from the payload via `ecrecover`.
 * - **p256** / **webAuthn**: Derives the address from the embedded public key.
 * - **keychain**: Extracts from the inner signature (or returns `userAddress` if `user` is `true`).
 *
 * @example
 * ```ts twoslash
 * import { Secp256k1 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const payload = '0xdeadbeef'
 * const signature = Secp256k1.sign({ payload, privateKey: '0x...' })
 * const envelope = SignatureEnvelope.from(signature)
 *
 * const address = SignatureEnvelope.extractAddress({ // [!code focus]
 *   payload, // [!code focus]
 *   signature: envelope, // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The extraction options.
 * @returns The signer address.
 */
export function extractAddress(
  options: extractAddress.Options,
): extractAddress.ReturnType {
  const { signature, root } = options
  if (signature.type === 'keychain') {
    if (root) return signature.userAddress
    return extractAddress({ ...options, signature: signature.inner })
  }
  // Configurable signatures have no single signer; the recovered sender is the
  // derived configurable account address.
  if (signature.type === 'configurable') return signature.account
  if (signature.type === 'slhDsa128')
    return deriveSlhDsa128Address(signature.publicKey)
  if (signature.type === 'mlDsa87')
    return deriveMlDsa87Address(signature.publicKey)
  if (signature.type === 'slhDsa256')
    throw new CoercionError({ envelope: signature })
  return Address.fromPublicKey(extractPublicKey(options))
}

export declare namespace extractAddress {
  type Options = {
    /** The sign payload that was signed (only required for secp256k1 signatures). */
    payload: Hex.Hex | Bytes.Bytes
    /** Whether to return the root `userAddress` for keychain signatures instead of extracting from the inner signature. */
    root?: boolean | undefined
    /** The signature envelope. */
    signature: SignatureEnvelope
  }

  type ReturnType = Address.Address

  type ErrorType =
    | Address.fromPublicKey.ErrorType
    | extractPublicKey.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Derives the 20-byte Tempo address of an SLH-DSA-SHAKE-128s (`0x06`) public key (TIP-1190):
 * `last20(SHAKE256("tempo:slh-dsa:shake-128s:address:v1" || pk, 256))`.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { publicKey } = SlhDsaShake128s.createKeyPair()
 * const address = SignatureEnvelope.deriveSlhDsa128Address(publicKey)
 * ```
 */
export function deriveSlhDsa128Address(
  publicKey: Hex.Hex | Bytes.Bytes,
): Address.Address {
  const bytes = Bytes.from(publicKey)
  if (bytes.length !== ox_SlhDsaShake128s.publicKeySize)
    throw new InvalidApprovalError({
      reason: `SLH-DSA-128s public key must be ${ox_SlhDsaShake128s.publicKeySize} bytes`,
    })
  const digest = Hex.fromBytes(
    shake256(Bytes.concat(Bytes.fromString(slhDsa128AddressDomain), bytes), {
      dkLen: 32,
    }),
  )
  return Hex.slice(digest, 12)
}

/**
 * Derives the 32-byte owner ID of an SLH-DSA-SHAKE-256s (`0x07`) public key (TIP-1190):
 * `SHAKE256("tempo:slh-dsa:shake-256s:owner:v1" || pk, 256)`.
 *
 * Rejects any public key whose derived ID starts with 12 zero bytes.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake256s } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { publicKey } = SlhDsaShake256s.createKeyPair()
 * const ownerId = SignatureEnvelope.deriveSlhDsa256OwnerId(publicKey)
 * ```
 */
export function deriveSlhDsa256OwnerId(
  publicKey: Hex.Hex | Bytes.Bytes,
): Hex.Hex {
  const bytes = Bytes.from(publicKey)
  if (bytes.length !== ox_SlhDsaShake256s.publicKeySize)
    throw new InvalidApprovalError({
      reason: `SLH-DSA-256s public key must be ${ox_SlhDsaShake256s.publicKeySize} bytes`,
    })
  const ownerId = Hex.fromBytes(
    shake256(Bytes.concat(Bytes.fromString(slhDsa256OwnerDomain), bytes), {
      dkLen: 32,
    }),
  )
  if (Hex.slice(ownerId, 0, 12) === zeroPrefix12)
    throw new InvalidApprovalError({
      reason: 'SLH-DSA-256s owner ID cannot start with 12 zero bytes',
    })
  return ownerId
}

/**
 * Derives the 20-byte Tempo address of an ML-DSA-87 (`0x0a`) public key (TIP-1193):
 * `last20(SHAKE256("tempo:ml-dsa-87:address:v1" || pk, 256))`.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { publicKey } = MlDsa87.createKeyPair()
 * const address = SignatureEnvelope.deriveMlDsa87Address(publicKey)
 * ```
 */
export function deriveMlDsa87Address(
  publicKey: Hex.Hex | Bytes.Bytes,
): Address.Address {
  const bytes = Bytes.from(publicKey)
  if (bytes.length !== ox_MlDsa87.publicKeySize)
    throw new InvalidApprovalError({
      reason: `ML-DSA-87 public key must be ${ox_MlDsa87.publicKeySize} bytes`,
    })
  const digest = Hex.fromBytes(
    shake256(Bytes.concat(Bytes.fromString(mlDsa87AddressDomain), bytes), {
      dkLen: 32,
    }),
  )
  return Hex.slice(digest, 12)
}

/**
 * Derives the 32-byte owner ID of an ML-DSA-87 (`0x0a`) public key (TIP-1193):
 * `SHAKE256("tempo:ml-dsa-87:owner:v1" || pk, 256)`. Owner IDs whose first 12
 * bytes are zero are rejected so they never collide with a 20-byte address.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { publicKey } = MlDsa87.createKeyPair()
 * const ownerId = SignatureEnvelope.deriveMlDsa87OwnerId(publicKey)
 * ```
 */
export function deriveMlDsa87OwnerId(
  publicKey: Hex.Hex | Bytes.Bytes,
): Hex.Hex {
  const bytes = Bytes.from(publicKey)
  if (bytes.length !== ox_MlDsa87.publicKeySize)
    throw new InvalidApprovalError({
      reason: `ML-DSA-87 public key must be ${ox_MlDsa87.publicKeySize} bytes`,
    })
  const ownerId = Hex.fromBytes(
    shake256(Bytes.concat(Bytes.fromString(mlDsa87OwnerDomain), bytes), {
      dkLen: 32,
    }),
  )
  if (Hex.slice(ownerId, 0, 12) === zeroPrefix12)
    throw new InvalidApprovalError({
      reason: 'ML-DSA-87 owner ID cannot start with 12 zero bytes',
    })
  return ownerId
}

/**
 * Constructs the FIPS 204 message `M = SHA-512(X)` and context `ctx` that an
 * ML-DSA-87 (`0x0a`) key signs for a Tempo signing role (TIP-1193).
 *
 * `X` and `ctx` are the TIP-1190 role payload and context from
 * {@link ox#SignatureEnvelope.(getSlhDsaSignPayload:function)}. Signers pass the
 * result to pure ML-DSA-87 (`MlDsa87.sign`).
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { context, payload } = SignatureEnvelope.getMlDsa87SignPayload({
 *   role: 'message',
 *   hash: '0x0000000000000000000000000000000000000000000000000000000000000001',
 * })
 * const signature = MlDsa87.sign({ context, payload, privateKey: '0x...' })
 * ```
 */
export function getMlDsa87SignPayload(
  options: getMlDsa87SignPayload.Options,
): getMlDsa87SignPayload.ReturnType {
  const { context, payload } = getSlhDsaSignPayload(options)
  return { context, payload: Hex.fromBytes(sha512(Bytes.from(payload))) }
}

export declare namespace getMlDsa87SignPayload {
  type Options = getSlhDsaSignPayload.Options
  type ReturnType = getSlhDsaSignPayload.ReturnType
}

/**
 * Constructs the canonical payload `X` and FIPS 205 ASCII context `ctx` for
 * any of the Tempo SLH-DSA signing roles defined in TIP-1190 §3.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { payload, context } = SignatureEnvelope.getSlhDsaSignPayload({
 *   role: 'message',
 *   hash: '0x0000000000000000000000000000000000000000000000000000000000000001',
 * })
 * ```
 */
export function getSlhDsaSignPayload(
  options: getSlhDsaSignPayload.Options,
): getSlhDsaSignPayload.ReturnType {
  switch (options.role) {
    case 'tx':
      return {
        context: Bytes.fromString(slhDsaContext.tx),
        payload: options.transaction,
      }
    case 'configurableTx':
      return {
        context: Bytes.fromString(slhDsaContext.configurableTx),
        payload: Hex.concat(
          options.transaction,
          options.account,
          Hex.fromNumber(options.version, { size: 8 }),
        ),
      }
    case 'keychainTx':
      return {
        context: Bytes.fromString(slhDsaContext.keychainTx),
        payload: Hex.concat('0x04', options.transaction, options.userAddress),
      }
    case 'configurableKeychainTx':
      return {
        context: Bytes.fromString(slhDsaContext.configurableKeychainTx),
        payload: Hex.concat(
          '0x04',
          options.transaction,
          options.userAddress,
          options.delegateAccount,
          Hex.fromNumber(options.version, { size: 8 }),
        ),
      }
    case 'keyAuthorization':
      return {
        context: Bytes.fromString(slhDsaContext.keyAuthorization),
        payload: options.keyAuthorization,
      }
    case 'configurableKeyAuthorization':
      return {
        context: Bytes.fromString(slhDsaContext.configurableKeyAuthorization),
        payload: Hex.concat(
          options.keyAuthorization,
          options.account,
          Hex.fromNumber(options.version, { size: 8 }),
        ),
      }
    case 'message':
      return {
        context: Bytes.fromString(slhDsaContext.message),
        payload: options.hash,
      }
    case 'configurableMessage':
      return {
        context: Bytes.fromString(slhDsaContext.configurableMessage),
        payload: Hex.concat(
          options.hash,
          options.account,
          Hex.fromNumber(options.version, { size: 8 }),
        ),
      }
    case 'keychainMessage':
      return {
        context: Bytes.fromString(slhDsaContext.keychainMessage),
        payload: Hex.concat('0x04', options.hash, options.account),
      }
    case 'configurableKeychainMessage':
      return {
        context: Bytes.fromString(slhDsaContext.configurableKeychainMessage),
        payload: Hex.concat(
          '0x04',
          options.hash,
          options.account,
          options.delegateAccount,
          Hex.fromNumber(options.version, { size: 8 }),
        ),
      }
  }
}

export declare namespace getSlhDsaSignPayload {
  type Options =
    | {
        role: 'tx'
        transaction: Hex.Hex
      }
    | {
        role: 'configurableTx'
        account: Address.Address
        transaction: Hex.Hex
        version: bigint | number
      }
    | {
        role: 'keychainTx'
        transaction: Hex.Hex
        userAddress: Address.Address
      }
    | {
        role: 'configurableKeychainTx'
        delegateAccount: Address.Address
        transaction: Hex.Hex
        userAddress: Address.Address
        version: bigint | number
      }
    | {
        role: 'keyAuthorization'
        keyAuthorization: Hex.Hex
      }
    | {
        role: 'configurableKeyAuthorization'
        account: Address.Address
        keyAuthorization: Hex.Hex
        version: bigint | number
      }
    | {
        role: 'message'
        hash: Hex.Hex
      }
    | {
        role: 'configurableMessage'
        account: Address.Address
        hash: Hex.Hex
        version: bigint | number
      }
    | {
        role: 'keychainMessage'
        account: Address.Address
        hash: Hex.Hex
      }
    | {
        role: 'configurableKeychainMessage'
        account: Address.Address
        delegateAccount: Address.Address
        hash: Hex.Hex
        version: bigint | number
      }

  type ReturnType = {
    context: Bytes.Bytes
    payload: Hex.Hex
  }
}

/**
 * Extracts the 32-byte owner ID of the signer from a {@link ox#SignatureEnvelope.SignatureEnvelope} (TIP-1190).
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake256s } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { publicKey } = SlhDsaShake256s.createKeyPair()
 * const ownerId = SignatureEnvelope.extractOwnerId({
 *   payload: '0x01',
 *   signature: { publicKey, signature: '0x00', type: 'slhDsa256' },
 * })
 * ```
 */
export function extractOwnerId(
  options: extractOwnerId.Options,
): extractOwnerId.ReturnType {
  const { signature } = options
  if (signature.type === 'slhDsa256')
    return deriveSlhDsa256OwnerId(signature.publicKey)
  return AccountConfig.toOwnerId(extractAddress(options))
}

export declare namespace extractOwnerId {
  type Options = extractAddress.Options
  type ReturnType = Hex.Hex
  type ErrorType =
    | AccountConfig.toOwnerId.ErrorType
    | extractAddress.ErrorType
    | InvalidApprovalError
    | Errors.GlobalErrorType
}

/**
 * Extracts the public key of the signer from a {@link ox#SignatureEnvelope.SignatureEnvelope}.
 *
 * - **secp256k1**: Recovers the public key from the payload via `ecrecover`.
 * - **p256** / **webAuthn**: Returns the embedded public key.
 * - **keychain**: Extracts from the inner signature.
 *
 * @example
 * ```ts twoslash
 * import { Secp256k1 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const payload = '0xdeadbeef'
 * const signature = Secp256k1.sign({ payload, privateKey: '0x...' })
 * const envelope = SignatureEnvelope.from(signature)
 *
 * const publicKey = SignatureEnvelope.extractPublicKey({ // [!code focus]
 *   payload, // [!code focus]
 *   signature: envelope, // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The extraction options.
 * @returns The signer's public key.
 */
export function extractPublicKey(
  options: extractPublicKey.Options,
): extractPublicKey.ReturnType {
  const { payload, signature } = options

  switch (signature.type) {
    case 'secp256k1':
      return ox_Secp256k1.recoverPublicKey({
        payload,
        signature: signature.signature,
      })
    case 'p256':
    case 'webAuthn':
      return signature.publicKey
    case 'keychain':
      return extractPublicKey({ payload, signature: signature.inner })
    case 'slhDsa128':
    case 'slhDsa256':
    case 'mlDsa87':
    case 'configurable':
      // A configurable signature aggregates multiple owner approvals and has no
      // single public key; recover the configurable account via `extractAddress`.
      throw new CoercionError({ envelope: signature })
  }
}

export declare namespace extractPublicKey {
  type Options = {
    /** The sign payload that was signed (only required for secp256k1 signatures). */
    payload: Hex.Hex | Bytes.Bytes
    /** The signature envelope. */
    signature: SignatureEnvelope
  }

  type ReturnType = PublicKey.PublicKey

  type ErrorType =
    | CoercionError
    | ox_Secp256k1.recoverPublicKey.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Deserializes a hex-encoded signature envelope into a typed signature object.
 *
 * Wire format detection:
 * - 65 bytes (no prefix): secp256k1 signature
 * - Type `0x01` + 129 bytes: P256 signature (r, s, pubKeyX, pubKeyY, prehash)
 * - Type `0x02` + variable: WebAuthn signature (webauthnData, r, s, pubKeyX, pubKeyY)
 * - Type `0x03` + 20 bytes + inner: Keychain V1 signature (userAddress + inner signature)
 * - Type `0x04` + 20 bytes + inner: Keychain V2 signature (userAddress + inner signature)
 *
 * [Signature Types](https://docs.tempo.xyz/protocol/transactions/spec-tempo-transaction#signature-types)
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const envelope = SignatureEnvelope.deserialize('0x...')
 * ```
 *
 * @param serialized - The hex-encoded signature envelope to deserialize.
 * @returns The deserialized signature envelope.
 * @throws `CoercionError` if the serialized value cannot be coerced to a valid signature envelope.
 */
export function deserialize(value: Serialized): SignatureEnvelope {
  return deserialize_(value)
}

function deserialize_(value: Serialized): SignatureEnvelope {
  const serialized = value.endsWith(magicBytes.slice(2))
    ? Hex.slice(value, 0, -Hex.size(magicBytes))
    : value

  const size = Hex.size(serialized)

  // Backward compatibility: 65 bytes means secp256k1 without type identifier
  if (size === 65) {
    const signature = Signature.fromHex(serialized)
    Signature.assert(signature)
    return { signature, type: 'secp256k1' } satisfies Secp256k1
  }

  // For all other lengths, first byte is the type identifier
  const typeId = Hex.slice(serialized, 0, 1)
  const data = Hex.slice(serialized, 1)
  const dataSize = Hex.size(data)

  if (typeId === serializedP256Type) {
    // P256: 32 (r) + 32 (s) + 32 (pubKeyX) + 32 (pubKeyY) + 1 (prehash) = 129 bytes
    if (dataSize !== 129)
      throw new InvalidSerializedError({
        reason: `Invalid P256 signature envelope size: expected 129 bytes, got ${dataSize} bytes`,
        serialized,
      })

    return {
      publicKey: {
        prefix: 4,
        x: Hex.toBigInt(Hex.slice(data, 64, 96)),
        y: Hex.toBigInt(Hex.slice(data, 96, 128)),
      },
      prehash: Hex.toNumber(Hex.slice(data, 128, 129)) !== 0,
      signature: {
        r: Hex.toBigInt(Hex.slice(data, 0, 32)),
        s: Hex.toBigInt(Hex.slice(data, 32, 64)),
      },
      type: 'p256',
    } satisfies P256
  }

  if (typeId === serializedWebAuthnType) {
    // WebAuthn: variable (webauthnData) + 32 (r) + 32 (s) + 32 (pubKeyX) + 32 (pubKeyY)
    // Minimum: 128 bytes (at least some authenticator data + signature components)
    // Maximum: 2048 bytes
    if (dataSize < 128)
      throw new InvalidSerializedError({
        reason: `Invalid WebAuthn signature envelope size: expected at least 128 bytes, got ${dataSize} bytes`,
        serialized,
      })
    if (dataSize > maxWebAuthnSize)
      throw new InvalidSerializedError({
        reason: `Invalid WebAuthn signature envelope size: expected at most ${maxWebAuthnSize} bytes, got ${dataSize} bytes`,
        serialized,
      })

    const webauthnDataSize = dataSize - 128
    const webauthnData = Hex.slice(data, 0, webauthnDataSize)

    // Parse webauthnData into authenticatorData and clientDataJSON
    // According to the Rust code, it's authenticatorData || clientDataJSON
    const metadata = WebauthnData.split(webauthnData)
    if (!metadata)
      throw new InvalidSerializedError({
        reason:
          'Unable to parse WebAuthn metadata: could not extract valid authenticatorData and clientDataJSON',
        serialized,
      })

    return {
      publicKey: {
        prefix: 4,
        x: Hex.toBigInt(
          Hex.slice(data, webauthnDataSize + 64, webauthnDataSize + 96),
        ),
        y: Hex.toBigInt(
          Hex.slice(data, webauthnDataSize + 96, webauthnDataSize + 128),
        ),
      },
      metadata,
      signature: {
        r: Hex.toBigInt(
          Hex.slice(data, webauthnDataSize, webauthnDataSize + 32),
        ),
        s: Hex.toBigInt(
          Hex.slice(data, webauthnDataSize + 32, webauthnDataSize + 64),
        ),
      },
      type: 'webAuthn',
    } satisfies WebAuthn
  }

  if (
    typeId === serializedKeychainType ||
    typeId === serializedKeychainV2Type
  ) {
    const userAddress = Hex.slice(data, 0, 20)
    const inner = Hex.slice(data, 20)
    // Reject nested keychains before decoding their contents.
    if (
      Hex.size(inner) !== 65 &&
      [serializedKeychainType, serializedKeychainV2Type].includes(
        Hex.slice(inner, 0, 1),
      )
    )
      throw new InvalidSerializedError({
        reason: 'keychain signatures cannot wrap a keychain signature',
        serialized,
      })

    const envelope = {
      userAddress,
      inner: deserialize_(inner),
      type: 'keychain',
      version: typeId === serializedKeychainV2Type ? 'v2' : 'v1',
    } satisfies Keychain
    assert(envelope)
    return envelope
  }

  if (typeId === serializedConfigurableType) {
    const decoded = Rlp.toHex(data)
    if (!Array.isArray(decoded) || decoded.length !== 3)
      throw new InvalidSerializedError({
        reason:
          'invalid configurable wire shape: expected exactly three fields',
        serialized,
      })
    const [account, config, signatures] = decoded
    if (typeof account !== 'string' || !Address.validate(account))
      throw new InvalidSerializedError({
        reason: 'invalid configurable account',
        serialized,
      })
    if (!Array.isArray(config))
      throw new InvalidSerializedError({
        reason: 'invalid account config',
        serialized,
      })
    if (
      !Array.isArray(signatures) ||
      signatures.length === 0 ||
      signatures.length > AccountConfig.maxSignatures
    )
      throw new InvalidSerializedError({
        reason: 'invalid configurable signatures list',
        serialized,
      })
    const envelope = {
      type: 'configurable',
      account,
      config: AccountConfig.fromTuple(config as unknown as AccountConfig.Tuple),
      signatures: signatures.map((signature) => {
        if (!Hex.validate(signature))
          throw new InvalidSerializedError({
            reason: 'invalid configurable owner signature',
            serialized,
          })
        const innerSize = Hex.size(signature)
        const innerType =
          innerSize === 65 ? undefined : Hex.slice(signature, 0, 1)
        if (innerType === serializedSlhDsa128Type) {
          if (innerSize !== AccountConfig.slhDsa128SignatureBytes)
            throw new InvalidSerializedError({
              reason: 'invalid SLH-DSA-128s owner signature length',
              serialized,
            })
        } else if (innerType === serializedSlhDsa256Type) {
          if (innerSize !== AccountConfig.slhDsa256SignatureBytes)
            throw new InvalidSerializedError({
              reason: 'invalid SLH-DSA-256s owner signature length',
              serialized,
            })
        } else if (innerType === serializedMlDsa87Type) {
          if (innerSize !== AccountConfig.mlDsa87SignatureBytes)
            throw new InvalidSerializedError({
              reason: 'invalid ML-DSA-87 owner signature length',
              serialized,
            })
        } else if (innerSize > AccountConfig.maxOwnerSignatureBytes) {
          throw new InvalidSerializedError({
            reason: 'invalid configurable owner signature',
            serialized,
          })
        } else if (
          innerSize !== 65 &&
          innerType !== serializedP256Type &&
          innerType !== serializedWebAuthnType
        ) {
          throw new InvalidSerializedError({
            reason: 'owner approvals must be primitive signatures',
            serialized,
          })
        }
        return deserialize(signature) as Primitive
      }),
    } satisfies Configurable
    assertConfigurable(envelope)
    return envelope
  }

  if (typeId === serializedSlhDsa128Type) {
    const expected =
      ox_SlhDsaShake128s.publicKeySize + ox_SlhDsaShake128s.signatureSize
    if (dataSize !== expected)
      throw new InvalidSerializedError({
        reason: `Invalid SLH-DSA-128s signature envelope size: expected ${expected} bytes, got ${dataSize} bytes`,
        serialized,
      })
    return {
      publicKey: Hex.slice(data, 0, ox_SlhDsaShake128s.publicKeySize),
      signature: Hex.slice(data, ox_SlhDsaShake128s.publicKeySize),
      type: 'slhDsa128',
    } satisfies SlhDsa128
  }

  if (typeId === serializedSlhDsa256Type) {
    const expected =
      ox_SlhDsaShake256s.publicKeySize + ox_SlhDsaShake256s.signatureSize
    if (dataSize !== expected)
      throw new InvalidSerializedError({
        reason: `Invalid SLH-DSA-256s signature envelope size: expected ${expected} bytes, got ${dataSize} bytes`,
        serialized,
      })
    const publicKey = Hex.slice(data, 0, ox_SlhDsaShake256s.publicKeySize)
    try {
      deriveSlhDsa256OwnerId(publicKey)
    } catch {
      throw new InvalidSerializedError({
        reason: 'SLH-DSA-256s owner ID cannot start with 12 zero bytes',
        serialized,
      })
    }
    return {
      publicKey,
      signature: Hex.slice(data, ox_SlhDsaShake256s.publicKeySize),
      type: 'slhDsa256',
    } satisfies SlhDsa256
  }

  if (typeId === serializedMlDsa87Type) {
    const expected = ox_MlDsa87.publicKeySize + ox_MlDsa87.signatureSize
    if (dataSize !== expected)
      throw new InvalidSerializedError({
        reason: `Invalid ML-DSA-87 signature envelope size: expected ${expected} bytes, got ${dataSize} bytes`,
        serialized,
      })
    return {
      publicKey: Hex.slice(data, 0, ox_MlDsa87.publicKeySize),
      signature: Hex.slice(data, ox_MlDsa87.publicKeySize),
      type: 'mlDsa87',
    } satisfies MlDsa87
  }

  throw new InvalidSerializedError({
    reason: `Unknown signature type identifier: ${typeId}. Expected ${serializedP256Type} (P256), ${serializedWebAuthnType} (WebAuthn), ${serializedKeychainType} (Keychain V1), ${serializedKeychainV2Type} (Keychain V2), ${serializedConfigurableType} (Configurable), ${serializedSlhDsa128Type} (SLH-DSA-128s), ${serializedSlhDsa256Type} (SLH-DSA-256s), or ${serializedMlDsa87Type} (ML-DSA-87)`,
    serialized,
  })
}

/**
 * Coerces a value to a signature envelope.
 *
 * Accepts either a serialized hex string or an existing signature envelope object.
 * Use this to wrap raw signatures from {@link ox#Secp256k1.(sign:function)}, {@link ox#P256.(sign:function)},
 * {@link ox#WebCryptoP256.(sign:function)}, or {@link ox#WebAuthnP256.(sign:function)} into the envelope format
 * required by Tempo transactions.
 *
 * [Signature Types](https://docs.tempo.xyz/protocol/transactions/spec-tempo-transaction#signature-types)
 *
 * @example
 * ### Secp256k1
 *
 * Standard Ethereum ECDSA signature using the secp256k1 curve.
 *
 * ```ts twoslash
 * import { Secp256k1 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const privateKey = Secp256k1.randomPrivateKey()
 * const signature = Secp256k1.sign({ payload: '0xdeadbeef', privateKey })
 *
 * const envelope = SignatureEnvelope.from(signature)
 * ```
 *
 * @example
 * ### P256
 *
 * ECDSA signature using the P-256 (secp256r1) curve. Requires embedding the
 * public key.
 *
 * ```ts twoslash
 * import { P256 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { privateKey, publicKey } = P256.createKeyPair()
 * const signature = P256.sign({ payload: '0xdeadbeef', privateKey })
 *
 * const envelope = SignatureEnvelope.from({
 *   signature,
 *   publicKey,
 * })
 * ```
 *
 * @example
 * ### P256 (WebCrypto)
 *
 * When using WebCrypto keys, `prehash` must be `true` since WebCrypto always
 * SHA256 hashes the digest before signing.
 *
 * ```ts twoslash
 * // @noErrors
 * import { WebCryptoP256 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const { privateKey, publicKey } = await WebCryptoP256.createKeyPair()
 * const signature = await WebCryptoP256.sign({ payload: '0xdeadbeef', privateKey })
 *
 * const envelope = SignatureEnvelope.from({
 *   signature,
 *   publicKey,
 *   prehash: true,
 * })
 * ```
 *
 * @example
 * ### WebAuthn
 *
 * Passkey-based signature using WebAuthn. Includes authenticator metadata
 * (authenticatorData and clientDataJSON) along with the P-256 signature and
 * public key.
 *
 * ```ts twoslash
 * // @noErrors
 * import { WebAuthnP256 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const credential = await WebAuthnP256.createCredential({
 *   name: 'Example',
 * })
 *
 * const { metadata, signature } = await WebAuthnP256.sign({
 *   challenge: '0xdeadbeef',
 *   credentialId: credential.id,
 * })
 *
 * const envelope = SignatureEnvelope.from({
 *   signature,
 *   publicKey: credential.publicKey,
 *   metadata,
 * })
 * ```
 *
 * @example
 * ### Keychain
 *
 * Wraps another signature type with a user address, used for delegated signing
 * via access keys on behalf of a root account.
 *
 * ```ts twoslash
 * import { Secp256k1 } from 'ox'
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const privateKey = Secp256k1.randomPrivateKey()
 * const signature = Secp256k1.sign({ payload: '0xdeadbeef', privateKey })
 *
 * const envelope = SignatureEnvelope.from({
 *   userAddress: '0x1234567890123456789012345678901234567890',
 *   inner: SignatureEnvelope.from(signature),
 * })
 * ```
 *
 * @example
 * ### Configurable
 *
 * Include the permanent account and current configuration on every transaction.
 *
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const envelope = SignatureEnvelope.from({
 *   account: '0x2222222222222222222222222222222222222222',
 *   config: {
 *     version: 0n,
 *     threshold: 1,
 *     owners: [
 *       {
 *         owner: '0x1111111111111111111111111111111111111111',
 *         weight: 1
 *       }
 *     ]
 *   },
 *   signatures: [
 *     SignatureEnvelope.from({
 *       r: 1n,
 *       s: 2n,
 *       yParity: 0
 *     })
 *   ]
 * })
 * ```
 *
 * @param value - The value to coerce (either a hex string or signature envelope).
 * @returns The signature envelope.
 */
export function from<const value extends from.Value>(
  value: value | from.Value,
  options?: from.Options | undefined,
): from.ReturnValue<value> {
  if (typeof value === 'string') return deserialize(value) as never

  if (
    typeof value === 'object' &&
    value !== null &&
    'r' in value &&
    's' in value &&
    'yParity' in value
  )
    return { signature: value, type: 'secp256k1' } as never

  const type = getType(value)

  if (type === 'configurable') {
    const configurable = value as Configurable
    return {
      ...configurable,
      config: AccountConfig.from(configurable.config),
      signatures: configurable.signatures.map((signature) => from(signature)),
      type,
    } as never
  }

  return {
    ...value,
    ...(type === 'p256' ? { prehash: (value as P256).prehash } : {}),
    ...(type === 'keychain'
      ? {
          ...(!(
            typeof value === 'object' &&
            value !== null &&
            'version' in value &&
            value.version
          )
            ? { version: 'v2' }
            : {}),
          ...(!(typeof value === 'object' && 'keyId' in value && value.keyId)
            ? (() => {
                const inner = (value as Keychain).inner
                if (inner.type === 'p256' || inner.type === 'webAuthn')
                  return { keyId: Address.fromPublicKey(inner.publicKey) }
                if (inner.type === 'slhDsa128')
                  return { keyId: deriveSlhDsa128Address(inner.publicKey) }
                if (inner.type === 'secp256k1' && options?.payload)
                  return {
                    keyId: Address.fromPublicKey(
                      ox_Secp256k1.recoverPublicKey({
                        payload: options.payload,
                        signature: inner.signature,
                      }),
                    ),
                  }
                return {}
              })()
            : {}),
        }
      : {}),
    type,
  } as never
}

export declare namespace from {
  type Options = {
    /** Payload that was signed. Used to recover `keyId` for keychain envelopes with secp256k1 inner signatures. */
    payload?: Hex.Hex | Bytes.Bytes | undefined
  }

  /** Configurable input with an explicit account and a normalizable configuration. */
  type ConfigurableFromConfig = Omit<Configurable, 'config' | 'type'> & {
    config: AccountConfig.Input
    type?: 'configurable' | undefined
  }

  type Value =
    | ConfigurableFromConfig
    | UnionPartialBy<SignatureEnvelope, 'prehash' | 'type'>
    | Secp256k1Flat
    | Serialized

  type ReturnValue<value extends Value> = value extends Serialized
    ? SignatureEnvelope
    : value extends Secp256k1Flat
      ? Secp256k1
      : value extends ConfigurableFromConfig
        ? Extract<SignatureEnvelope, { type: 'configurable' }>
        : value extends SlhDsa128
          ? Extract<SignatureEnvelope, { type: 'slhDsa128' }>
          : value extends SlhDsa256
            ? Extract<SignatureEnvelope, { type: 'slhDsa256' }>
            : value extends MlDsa87
              ? Extract<SignatureEnvelope, { type: 'mlDsa87' }>
              : IsNarrowable<value, SignatureEnvelope> extends true
                ? SignatureEnvelope
                : Assign<
                    value,
                    {
                      readonly type: GetType<value>
                    } & (GetType<value> extends 'keychain'
                      ? { keyId?: Address.Address | undefined }
                      : {})
                  >
}

/**
 * Converts an RPC-formatted signature envelope to a typed signature envelope.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const envelope = SignatureEnvelope.fromRpc({
 *   r: '0x0',
 *   s: '0x0',
 *   yParity: '0x0',
 *   type: 'secp256k1',
 * })
 * ```
 *
 * @param envelope - The RPC signature envelope to convert.
 * @returns The signature envelope with bigint values.
 */
export function fromRpc(envelope: SignatureEnvelopeRpc): SignatureEnvelope {
  if (typeof envelope === 'string') {
    const signature = deserialize(
      Hex.concat(serializedConfigurableType, envelope),
    )
    if (signature.type !== 'configurable') throw new CoercionError({ envelope })
    return signature
  }
  if (envelope.type === 'secp256k1')
    return {
      signature: Signature.fromRpc(envelope),
      type: 'secp256k1',
    }

  if (envelope.type === 'p256') {
    return {
      prehash: envelope.preHash,
      publicKey: {
        prefix: 4,
        x: Hex.toBigInt(envelope.pubKeyX),
        y: Hex.toBigInt(envelope.pubKeyY),
      },
      signature: {
        r: Hex.toBigInt(envelope.r),
        s: Hex.toBigInt(envelope.s),
      },
      type: 'p256',
    }
  }

  if (envelope.type === 'webAuthn') {
    const webauthnData = envelope.webauthnData
    const webauthnDataSize = Hex.size(webauthnData)

    // The signature and public key take 128 bytes of the maximum size.
    if (webauthnDataSize > maxWebAuthnSize - 128)
      throw new InvalidSerializedError({
        reason: `Invalid WebAuthn data size: expected at most ${maxWebAuthnSize - 128} bytes, got ${webauthnDataSize} bytes`,
        serialized: webauthnData,
      })

    // Parse webauthnData into authenticatorData and clientDataJSON
    const metadata = WebauthnData.split(webauthnData)
    if (!metadata)
      throw new InvalidSerializedError({
        reason:
          'Unable to parse WebAuthn metadata: could not extract valid authenticatorData and clientDataJSON',
        serialized: webauthnData,
      })

    return {
      metadata,
      publicKey: {
        prefix: 4,
        x: Hex.toBigInt(envelope.pubKeyX),
        y: Hex.toBigInt(envelope.pubKeyY),
      },
      signature: {
        r: Hex.toBigInt(envelope.r),
        s: Hex.toBigInt(envelope.s),
      },
      type: 'webAuthn',
    }
  }

  if (envelope.type === 'slhDsa128s') {
    const result = {
      publicKey: envelope.publicKey,
      signature: envelope.signature,
      type: 'slhDsa128',
    } satisfies SlhDsa128
    assert(result)
    return result
  }

  if (envelope.type === 'slhDsa256') {
    const result = {
      publicKey: envelope.publicKey,
      signature: envelope.signature,
      type: 'slhDsa256',
    } satisfies SlhDsa256
    assert(result)
    return result
  }

  if (envelope.type === 'mlDsa87') {
    const result = {
      publicKey: envelope.publicKey,
      signature: envelope.signature,
      type: 'mlDsa87',
    } satisfies MlDsa87
    assert(result)
    return result
  }

  if (
    envelope.type === 'keychain' ||
    ('userAddress' in envelope && 'signature' in envelope)
  ) {
    const keychain = envelope as KeychainRpc
    const { signature } = keychain
    // Reject nested keychains before decoding their contents.
    if (
      typeof signature === 'object' &&
      (signature.type === 'keychain' ||
        ('userAddress' in signature && 'signature' in signature))
    )
      throw new InvalidApprovalError({
        reason: 'keychain signatures cannot wrap a keychain signature',
      })
    const result = {
      type: 'keychain',
      userAddress: keychain.userAddress,
      inner: fromRpc(signature),
      ...(keychain.keyId ? { keyId: keychain.keyId } : {}),
      ...(keychain.version ? { version: keychain.version } : {}),
    } satisfies Keychain
    assert(result)
    return result
  }

  throw new CoercionError({ envelope })
}

export declare namespace fromRpc {
  type ErrorType =
    | assert.ErrorType
    | CoercionError
    | InvalidSerializedError
    | AccountConfig.getAddress.ErrorType
    | Signature.fromRpc.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Determines the signature type of an envelope.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const type = SignatureEnvelope.getType({
 *   signature: { r: 0n, s: 0n, yParity: 0 },
 * })
 * // @log: 'secp256k1'
 * ```
 *
 * @param envelope - The signature envelope to inspect.
 * @returns The signature type ('secp256k1', 'p256', or 'webAuthn').
 * @throws `CoercionError` if the envelope type cannot be determined.
 */
export function getType<
  envelope extends
    | PartialBy<SignatureEnvelope, 'type'>
    | Secp256k1Flat
    | unknown,
>(envelope: envelope): GetType<envelope> {
  if (typeof envelope !== 'object' || envelope === null)
    throw new CoercionError({ envelope })

  if ('type' in envelope && envelope.type) return envelope.type as never

  // Detect secp256k1 signature (backwards compatibility: also support flat structure)
  if (
    'signature' in envelope &&
    !('publicKey' in envelope) &&
    typeof envelope.signature === 'object' &&
    envelope.signature !== null &&
    'r' in envelope.signature &&
    's' in envelope.signature &&
    'yParity' in envelope.signature
  )
    return 'secp256k1' as never

  // Detect secp256k1 signature (flat structure)
  if ('r' in envelope && 's' in envelope && 'yParity' in envelope)
    return 'secp256k1' as never

  // Detect P256 signature
  if (
    'signature' in envelope &&
    'prehash' in envelope &&
    'publicKey' in envelope &&
    typeof envelope.prehash === 'boolean'
  )
    return 'p256' as never

  // Detect WebAuthn signature
  if (
    'signature' in envelope &&
    'metadata' in envelope &&
    'publicKey' in envelope
  )
    return 'webAuthn' as never

  // Detect SLH-DSA signature
  if (
    'signature' in envelope &&
    'publicKey' in envelope &&
    typeof envelope.publicKey === 'string' &&
    typeof envelope.signature === 'string' &&
    Hex.validate(envelope.publicKey) &&
    Hex.validate(envelope.signature)
  ) {
    const publicKeySize = Hex.size(envelope.publicKey)
    const signatureSize = Hex.size(envelope.signature)
    if (publicKeySize === 32 && signatureSize === 7856)
      return 'slhDsa128' as never
    if (publicKeySize === 64 && signatureSize === 29792)
      return 'slhDsa256' as never
    if (
      publicKeySize === ox_MlDsa87.publicKeySize &&
      signatureSize === ox_MlDsa87.signatureSize
    )
      return 'mlDsa87' as never
  }

  // Detect Keychain signature
  if ('userAddress' in envelope && 'inner' in envelope)
    return 'keychain' as never

  // Detect Configurable signature
  if ('account' in envelope && 'config' in envelope && 'signatures' in envelope)
    return 'configurable' as never

  throw new CoercionError({
    envelope,
  })
}

/**
 * Serializes a signature envelope to a hex-encoded string.
 *
 * Wire format:
 * - secp256k1: 65 bytes (no type prefix, for backward compatibility)
 * - P256: `0x01` + r (32) + s (32) + pubKeyX (32) + pubKeyY (32) + prehash (1) = 130 bytes
 * - WebAuthn: `0x02` + webauthnData (variable) + r (32) + s (32) + pubKeyX (32) + pubKeyY (32)
 * - Keychain V1: `0x03` + userAddress (20) + inner signature (recursive)
 * - Keychain V2: `0x04` + userAddress (20) + inner signature (recursive)
 * - Configurable: `0x05` + RLP `[account, config, signatures]`
 *
 * [Signature Types](https://docs.tempo.xyz/protocol/transactions/spec-tempo-transaction#signature-types)
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const serialized = SignatureEnvelope.serialize({
 *   signature: { r: 0n, s: 0n, yParity: 0 },
 *   type: 'secp256k1',
 * })
 * ```
 *
 * @param envelope - The signature envelope to serialize.
 * @returns The hex-encoded serialized signature.
 * @throws `CoercionError` if the envelope cannot be serialized.
 */
export function serialize(
  envelope: UnionPartialBy<SignatureEnvelope, 'prehash'>,
  options: serialize.Options = {},
): Serialized {
  const type = getType(envelope)

  // Backward compatibility: no type identifier for secp256k1
  if (type === 'secp256k1') {
    const secp256k1 = envelope as Secp256k1
    return Hex.concat(
      Signature.toHex(secp256k1.signature),
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'p256') {
    const p256 = envelope as P256
    // Format: 1 byte (type) + 32 (r) + 32 (s) + 32 (pubKeyX) + 32 (pubKeyY) + 1 (prehash)
    return Hex.concat(
      serializedP256Type,
      Hex.fromNumber(p256.signature.r, { size: 32 }),
      Hex.fromNumber(p256.signature.s, { size: 32 }),
      Hex.fromNumber(p256.publicKey.x, { size: 32 }),
      Hex.fromNumber(p256.publicKey.y, { size: 32 }),
      Hex.fromNumber(p256.prehash ? 1 : 0, { size: 1 }),
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'webAuthn') {
    const webauthn = envelope as WebAuthn
    // Format: 1 byte (type) + variable (authenticatorData || clientDataJSON) + 32 (r) + 32 (s) + 32 (pubKeyX) + 32 (pubKeyY)
    const webauthnData = Hex.concat(
      webauthn.metadata.authenticatorData,
      Hex.fromString(webauthn.metadata.clientDataJSON),
    )

    return Hex.concat(
      serializedWebAuthnType,
      webauthnData,
      Hex.fromNumber(webauthn.signature.r, { size: 32 }),
      Hex.fromNumber(webauthn.signature.s, { size: 32 }),
      Hex.fromNumber(webauthn.publicKey.x, { size: 32 }),
      Hex.fromNumber(webauthn.publicKey.y, { size: 32 }),
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'slhDsa128') {
    const slh = envelope as SlhDsa128
    assert(slh)
    return Hex.concat(
      serializedSlhDsa128Type,
      slh.publicKey,
      slh.signature,
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'slhDsa256') {
    const slh = envelope as SlhDsa256
    assert(slh)
    return Hex.concat(
      serializedSlhDsa256Type,
      slh.publicKey,
      slh.signature,
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'mlDsa87') {
    const ml = envelope as MlDsa87
    assert(ml)
    return Hex.concat(
      serializedMlDsa87Type,
      ml.publicKey,
      ml.signature,
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'keychain') {
    const keychain = envelope as Keychain
    assert(keychain)
    const keychainTypeId =
      keychain.version === 'v1'
        ? serializedKeychainType
        : serializedKeychainV2Type
    return Hex.concat(
      keychainTypeId,
      keychain.userAddress,
      serialize(keychain.inner),
      options.magic ? magicBytes : '0x',
    )
  }

  if (type === 'configurable') {
    const configurable = envelope as Configurable
    assert(configurable)
    return Hex.concat(
      serializedConfigurableType,
      Rlp.fromHex([
        configurable.account,
        AccountConfig.toTuple(configurable.config),
        configurable.signatures.map((signature) => serialize(signature)),
      ]),
      options.magic ? magicBytes : '0x',
    )
  }

  throw new CoercionError({ envelope })
}

export declare namespace serialize {
  type Options = {
    /**
     * Whether to serialize the signature envelope with the Tempo magic identifier.
     * This is useful for being able to distinguish between Tempo and non-Tempo (e.g. ERC-1271) signatures.
     */
    magic?: boolean | undefined
  }

  type ErrorType =
    | assert.ErrorType
    | CoercionError
    | Hex.concat.ErrorType
    | Hex.fromNumber.ErrorType
    | Hex.fromString.ErrorType
    | Rlp.fromHex.ErrorType
    | Signature.toHex.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Sorts primitive owner approvals by recovered address.
 *
 * Recovery uses the account and current config version's owner approval digest.
 * Duplicate or non-owner approvals must still be rejected by the node.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const ordered = SignatureEnvelope.sortApprovals({
 *   account: '0x2222222222222222222222222222222222222222',
 *   config: { version: 0n },
 *   payload: `0x${'ab'.repeat(32)}`,
 *   signatures: []
 * })
 * ```
 *
 * @param value - Account, version, payload, and primitive approvals.
 * @returns The approvals in ascending recovered-address order.
 */
export function sortApprovals(
  value: sortApprovals.Value,
): readonly Primitive[] {
  const { signatures } = value
  const digest = AccountConfig.getSignPayload(value)
  // Recover each signer once (decorate–sort–undecorate) rather than inside the
  // comparator.
  return signatures
    .map((signature) => ({
      key: Hex.toBigInt(extractOwnerId({ payload: digest, signature })),
      signature,
    }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map((entry) => entry.signature)
}

export declare namespace sortApprovals {
  type Value = AccountConfig.getSignPayload.Value & {
    /** Primitive owner approvals to order. */
    signatures: readonly Primitive[]
  }

  type ErrorType =
    | AccountConfig.getSignPayload.ErrorType
    | extractAddress.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts a signature envelope to RPC format.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const rpc = SignatureEnvelope.toRpc({
 *   signature: { r: 0n, s: 0n, yParity: 0 },
 *   type: 'secp256k1',
 * })
 * ```
 *
 * @param envelope - The signature envelope to convert.
 * @returns The RPC signature envelope with hex values.
 */
export function toRpc<const envelope extends toRpc.Input>(
  envelope: envelope,
): toRpc.ReturnType<envelope> {
  const type = getType(envelope)

  if (type === 'secp256k1') {
    const secp256k1 = envelope as Secp256k1
    return {
      ...Signature.toRpc(secp256k1.signature),
      type: 'secp256k1',
    } as never
  }

  if (type === 'p256') {
    const p256 = envelope as P256
    return {
      preHash: p256.prehash,
      pubKeyX: Hex.fromNumber(p256.publicKey.x, { size: 32 }),
      pubKeyY: Hex.fromNumber(p256.publicKey.y, { size: 32 }),
      r: Hex.fromNumber(p256.signature.r, { size: 32 }),
      s: Hex.fromNumber(p256.signature.s, { size: 32 }),
      type: 'p256',
    } as never
  }

  if (type === 'webAuthn') {
    const webauthn = envelope as WebAuthn
    const webauthnData = Hex.concat(
      webauthn.metadata.authenticatorData,
      Hex.fromString(webauthn.metadata.clientDataJSON),
    )

    return {
      pubKeyX: Hex.fromNumber(webauthn.publicKey.x, { size: 32 }),
      pubKeyY: Hex.fromNumber(webauthn.publicKey.y, { size: 32 }),
      r: Hex.fromNumber(webauthn.signature.r, { size: 32 }),
      s: Hex.fromNumber(webauthn.signature.s, { size: 32 }),
      type: 'webAuthn',
      webauthnData,
    } as never
  }

  if (type === 'keychain') {
    const keychain = envelope as Keychain
    assertKeychainInner(keychain)
    return {
      type: 'keychain',
      userAddress: keychain.userAddress,
      signature: toRpc(keychain.inner),
      ...(keychain.keyId ? { keyId: keychain.keyId } : {}),
      ...(keychain.version ? { version: keychain.version } : {}),
    } as never
  }

  if (type === 'configurable')
    return Hex.slice(serialize(envelope as Configurable), 1) as never

  if (type === 'slhDsa128') {
    const slh = envelope as SlhDsa128
    return {
      publicKey: slh.publicKey,
      signature: slh.signature,
      type: 'slhDsa128s',
    } as never
  }

  if (type === 'slhDsa256') {
    const slh = envelope as SlhDsa256
    return {
      publicKey: slh.publicKey,
      signature: slh.signature,
      type: 'slhDsa256',
    } as never
  }

  if (type === 'mlDsa87') {
    const ml = envelope as MlDsa87
    return {
      publicKey: ml.publicKey,
      signature: ml.signature,
      type: 'mlDsa87',
    } as never
  }

  throw new CoercionError({ envelope })
}

export declare namespace toRpc {
  /** Input accepted by {@link ox#SignatureEnvelope.(toRpc:function)}. */
  type Input = SignatureEnvelope

  /** RPC signature envelope inferred from the input type. */
  type ReturnType<envelope extends Input = Input> =
    GetType<envelope> extends 'secp256k1'
      ? Secp256k1Rpc
      : GetType<envelope> extends 'p256'
        ? P256Rpc
        : GetType<envelope> extends 'webAuthn'
          ? WebAuthnRpc
          : GetType<envelope> extends 'keychain'
            ? KeychainRpc
            : GetType<envelope> extends 'configurable'
              ? ConfigurableRpc
              : GetType<envelope> extends 'slhDsa128'
                ? SlhDsa128Rpc
                : GetType<envelope> extends 'slhDsa256'
                  ? SlhDsa256Rpc
                  : GetType<envelope> extends 'mlDsa87'
                    ? MlDsa87Rpc
                    : SignatureEnvelopeRpc

  type ErrorType =
    | assert.ErrorType
    | CoercionError
    | Hex.fromNumber.ErrorType
    | Hex.slice.ErrorType
    | serialize.ErrorType
    | Signature.toRpc.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Validates a signature envelope. Returns `true` if the envelope is valid, `false` otherwise.
 *
 * @example
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 *
 * const valid = SignatureEnvelope.validate({
 *   signature: { r: 0n, s: 0n, yParity: 0 },
 *   type: 'secp256k1',
 * })
 * // @log: true
 * ```
 *
 * @param envelope - The signature envelope to validate.
 * @returns `true` if valid, `false` otherwise.
 */
export function validate(
  envelope: PartialBy<SignatureEnvelope, 'type'>,
): boolean {
  try {
    assert(envelope)
    return true
  } catch {
    return false
  }
}

export declare namespace validate {
  type ErrorType = Errors.GlobalErrorType
}

/**
 * Verifies a signature envelope against a digest/payload.
 *
 * Supports `secp256k1`, `p256`, and `webAuthn` signature types.
 *
 * :::warning
 * `keychain` signatures are not supported and will throw an error.
 * :::
 *
 * @example
 * ### Secp256k1
 *
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 * import { Secp256k1 } from 'ox'
 *
 * const privateKey = Secp256k1.randomPrivateKey()
 * const publicKey = Secp256k1.getPublicKey({ privateKey })
 * const payload = '0xdeadbeef'
 *
 * const signature = Secp256k1.sign({ payload, privateKey })
 * const envelope = SignatureEnvelope.from(signature)
 *
 * const valid = SignatureEnvelope.verify(envelope, {
 *   payload,
 *   publicKey,
 * })
 * // @log: true
 * ```
 *
 * @example
 * ### P256
 *
 * For P256 signatures, the `address` or `publicKey` must match the embedded
 * public key in the signature envelope.
 *
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 * import { P256 } from 'ox'
 *
 * const privateKey = P256.randomPrivateKey()
 * const publicKey = P256.getPublicKey({ privateKey })
 * const payload = '0xdeadbeef'
 *
 * const signature = P256.sign({ payload, privateKey })
 * const envelope = SignatureEnvelope.from({ prehash: false, publicKey, signature })
 *
 * const valid = SignatureEnvelope.verify(envelope, {
 *   payload,
 *   publicKey,
 * })
 * // @log: true
 * ```
 *
 * @example
 * ### WebCryptoP256
 *
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 * import { WebCryptoP256 } from 'ox'
 *
 * const { privateKey, publicKey } = await WebCryptoP256.createKeyPair()
 * const payload = '0xdeadbeef'
 *
 * const signature = await WebCryptoP256.sign({ payload, privateKey })
 * const envelope = SignatureEnvelope.from({ prehash: true, publicKey, signature })
 *
 * const valid = SignatureEnvelope.verify(envelope, {
 *   payload,
 *   publicKey,
 * })
 * // @log: true
 * ```
 *
 * @example
 * ### WebAuthnP256
 *
 * ```ts twoslash
 * import { SignatureEnvelope } from 'ox/tempo'
 * import { WebAuthnP256 } from 'ox'
 *
 * const credential = await WebAuthnP256.createCredential({ name: 'Example' })
 * const payload = '0xdeadbeef'
 *
 * const { metadata, signature } = await WebAuthnP256.sign({
 *   challenge: payload,
 *   credentialId: credential.id,
 * })
 * const envelope = SignatureEnvelope.from({
 *   metadata,
 *   signature,
 *   publicKey: credential.publicKey,
 * })
 *
 * const valid = SignatureEnvelope.verify(envelope, {
 *   payload,
 *   publicKey: credential.publicKey,
 * })
 * // @log: true
 * ```
 *
 * @param parameters - Verification parameters.
 * @returns `true` if the signature is valid, `false` otherwise.
 */
export function verify(
  signature: SignatureEnvelope,
  parameters: verify.Parameters,
): boolean {
  const { context, payload } = parameters
  const envelope = from(signature)

  if (envelope.type === 'slhDsa128') {
    const expectedAddress = (() => {
      if (parameters.address) return parameters.address
      if (parameters.ownerId) {
        if (Hex.slice(parameters.ownerId, 0, 12) !== zeroPrefix12)
          return undefined
        return Hex.slice(parameters.ownerId, 12) as Address.Address
      }
      if (typeof parameters.publicKey === 'string')
        return deriveSlhDsa128Address(parameters.publicKey)
      return undefined
    })()
    if (!expectedAddress) return false
    const envelopeAddress = deriveSlhDsa128Address(envelope.publicKey)
    if (!Address.isEqual(envelopeAddress, expectedAddress)) return false
    const ctx =
      context !== undefined
        ? typeof context === 'string'
          ? Hex.validate(context)
            ? Bytes.fromHex(context)
            : Bytes.fromString(context)
          : context
        : Bytes.fromString(slhDsaContext.message)
    return ox_SlhDsaShake128s.verify({
      context: ctx,
      payload,
      prehash: 'shake256',
      publicKey: envelope.publicKey,
      signature: envelope.signature,
    })
  }

  if (envelope.type === 'slhDsa256') {
    const expectedOwnerId = (() => {
      if (parameters.ownerId) return parameters.ownerId
      if (typeof parameters.publicKey === 'string')
        return deriveSlhDsa256OwnerId(parameters.publicKey)
      return undefined
    })()
    if (!expectedOwnerId) return false
    let envelopeOwnerId: Hex.Hex
    try {
      envelopeOwnerId = deriveSlhDsa256OwnerId(envelope.publicKey)
    } catch {
      return false
    }
    if (!Hex.isEqual(envelopeOwnerId, expectedOwnerId)) return false
    const ctx =
      context !== undefined
        ? typeof context === 'string'
          ? Hex.validate(context)
            ? Bytes.fromHex(context)
            : Bytes.fromString(context)
          : context
        : Bytes.fromString(slhDsaContext.message)
    return ox_SlhDsaShake256s.verify({
      context: ctx,
      payload,
      prehash: 'shake256',
      publicKey: envelope.publicKey,
      signature: envelope.signature,
    })
  }

  if (envelope.type === 'mlDsa87') {
    const expectedAddress = (() => {
      if (parameters.address) return parameters.address
      if (parameters.ownerId) {
        if (Hex.slice(parameters.ownerId, 0, 12) !== zeroPrefix12)
          return undefined
        return Hex.slice(parameters.ownerId, 12) as Address.Address
      }
      if (typeof parameters.publicKey === 'string')
        return deriveMlDsa87Address(parameters.publicKey)
      return undefined
    })()
    if (!expectedAddress) return false
    const envelopeAddress = deriveMlDsa87Address(envelope.publicKey)
    if (!Address.isEqual(envelopeAddress, expectedAddress)) return false
    const ctx =
      context !== undefined
        ? typeof context === 'string'
          ? Hex.validate(context)
            ? Bytes.fromHex(context)
            : Bytes.fromString(context)
          : context
        : Bytes.fromString(slhDsaContext.message)
    // TIP-1193: pure ML-DSA-87 over `M = SHA-512(X)`.
    return ox_MlDsa87.verify({
      context: ctx,
      payload: sha512(Bytes.from(payload)),
      publicKey: envelope.publicKey,
      signature: envelope.signature,
    })
  }

  const address = (() => {
    if (parameters.address) return parameters.address
    if (parameters.ownerId) {
      if (Hex.slice(parameters.ownerId, 0, 12) !== zeroPrefix12)
        return undefined
      return Hex.slice(parameters.ownerId, 12) as Address.Address
    }
    if (parameters.publicKey && typeof parameters.publicKey !== 'string')
      return Address.fromPublicKey(parameters.publicKey)
    return undefined
  })()
  if (!address) return false

  if (envelope.type === 'secp256k1') {
    if (!address) return false
    return ox_Secp256k1.verify({
      address,
      payload,
      signature: envelope.signature,
    })
  }

  if (envelope.type === 'p256') {
    const envelopeAddress = Address.fromPublicKey(envelope.publicKey)
    if (!Address.isEqual(envelopeAddress, address)) return false
    return ox_P256.verify({
      hash: envelope.prehash,
      publicKey: envelope.publicKey,
      payload,
      signature: envelope.signature,
    })
  }

  if (envelope.type === 'webAuthn') {
    const envelopeAddress = Address.fromPublicKey(envelope.publicKey)
    if (!Address.isEqual(envelopeAddress, address)) return false
    return ox_WebAuthnP256.verify({
      challenge: Hex.from(payload),
      metadata: envelope.metadata,
      publicKey: envelope.publicKey,
      signature: envelope.signature,
      // Tempo accepts assertions without user verification.
      userVerification: 'discouraged',
    })
  }

  throw new VerificationError(
    `Unable to verify signature envelope of type "${envelope.type}".`,
  )
}

export declare namespace verify {
  type Parameters = {
    /** Optional FIPS 204/205 context string/bytes for ML-DSA and SLH-DSA verification (defaults to `'tempo:message:v1'`). */
    context?: Hex.Hex | Bytes.Bytes | string | undefined
    /** Payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
  } & OneOf<
    | {
        /** Public key that signed the payload. */
        publicKey: PublicKey.PublicKey | Hex.Hex
      }
    | {
        /** Address that signed the payload. */
        address: Address.Address
      }
    | {
        /** 32-byte owner ID that signed the payload (TIP-1190). */
        ownerId: Hex.Hex
      }
  >
}

/**
 * Error thrown when a signature envelope cannot be coerced to a valid type.
 */
export class CoercionError extends Errors.BaseError {
  override readonly name = 'SignatureEnvelope.CoercionError'
  constructor({ envelope }: { envelope: unknown }) {
    super(
      `Unable to coerce value (\`${Json.stringify(envelope)}\`) to a valid signature envelope.`,
    )
  }
}

/**
 * Error thrown when a signature envelope is missing required properties.
 */
export class MissingPropertiesError extends Errors.BaseError {
  override readonly name = 'SignatureEnvelope.MissingPropertiesError'
  constructor({
    envelope,
    missing,
    type,
  }: {
    envelope: unknown
    missing: string[]
    type: Type | 'keychain' | 'configurable'
  }) {
    super(
      `Signature envelope of type "${type}" is missing required properties: ${missing.map((m) => `\`${m}\``).join(', ')}.\n\nProvided: ${Json.stringify(envelope)}`,
    )
  }
}

/**
 * Error thrown when a serialized signature envelope cannot be deserialized.
 */
export class InvalidSerializedError extends Errors.BaseError {
  override readonly name = 'SignatureEnvelope.InvalidSerializedError'
  constructor({
    reason,
    serialized,
  }: {
    reason: string
    serialized: Hex.Hex
  }) {
    super(`Unable to deserialize signature envelope: ${reason}`, {
      metaMessages: [`Serialized: ${serialized}`],
    })
  }
}

/**
 * Error thrown when a configurable account owner approval is invalid.
 */
export class InvalidApprovalError extends Errors.BaseError {
  override readonly name = 'SignatureEnvelope.InvalidApprovalError'
  constructor({ reason }: { reason: string }) {
    super(`Invalid owner approval: ${reason}.`)
  }
}

/**
 * Error thrown when a signature envelope fails to verify.
 */
export class VerificationError extends Errors.BaseError {
  override readonly name = 'SignatureEnvelope.VerificationError'
}
