import * as Address from '../core/Address.js'
import type * as Bytes from '../core/Bytes.js'
import * as Errors from '../core/Errors.js'
import * as Hash from '../core/Hash.js'
import * as Hex from '../core/Hex.js'
import type { Compute } from '../core/internal/types.js'
import * as Rlp from '../core/Rlp.js'

/** Maximum encoded byte length for a `configV1` RLP payload (TIP-1190). */
export const maxConfigV1Bytes = 4096

/** Maximum encoded byte length for one classical primitive owner approval. */
export const maxOwnerSignatureBytes = 2049

/** Encoded byte length of an SLH-DSA-SHAKE-128s (`0x06`) signature envelope. */
export const slhDsa128SignatureBytes = 7889

/** Encoded byte length of an SLH-DSA-SHAKE-256s (`0x07`) signature envelope. */
export const slhDsa256SignatureBytes = 29857

/** Encoded byte length of an ML-DSA-87 (`0x0a`) signature envelope (TIP-1193). */
export const mlDsa87SignatureBytes = 7220

/** Maximum `0x76` wire byte length for transactions carrying SLH-DSA signatures. */
export const maxSlhDsaTxWireBytes = 524_288

/** Maximum `signature` byte length accepted by `ISignatureVerifier.verifyConfigurableAccount` for TIP-1190. */
export const maxVerifierConfigSignatureBytes = 262_144

/** Maximum number of owners allowed in an account config. */
export const maxOwners = 48

/** Maximum number of owner approvals in a configurable account signature. */
export const maxSignatures = 8

/**
 * Maximum threshold accepted by an account config.
 *
 * The threshold must also be reachable by at most {@link ox#AccountConfig.maxSignatures}
 * owner approvals.
 */
export const maxThreshold = 0xff

/** Maximum version accepted by an account config (`2^64 - 1`). */
export const maxVersion = 0xffffffffffffffffn

/** Tempo signature type byte for configurable account signatures. */
export const signatureTypeByte = '0x05' as const

/** Zero 32-byte salt (the default when no salt is provided). */
export const zeroSalt =
  '0x0000000000000000000000000000000000000000000000000000000000000000'

/** Domain prefix for the configurable account v0 address derivation. */
const accountDomain = 'tempo:configurable-account:account'

/** Domain prefix for the configurable account v1 address derivation (TIP-1190). */
const accountV1Domain = 'tempo:configurable-account:account:v1'

/** Domain prefix for account configuration v0 commitments. */
const configDomain = 'tempo:configurable-account:config'

/** Domain prefix for account configuration v1 commitments (TIP-1190). */
const configV1Domain = 'tempo:configurable-account:config:v1'

/** Domain prefix for configurable account owner approvals. */
const signatureDomain = 'tempo:configurable-account:signature'

/** Domain prefix for the salt of an account migrated in place. */
const upgradeDomain = 'tempo:configurable-account:upgrade'

/** Configuration format tag: `0` for TIP-1107 `configV0` (20-byte owners), `1` for TIP-1190 `configV1` (32-byte owner IDs). */
export type Format = 0 | 1

/**
 * Complete account configuration witness.
 */
export type Config<bigintType = bigint, numberType = number> = Compute<{
  /**
   * Configuration format tag: omitted or `0` for `configV0` (20-byte owners),
   * `1` for `configV1` (32-byte owner IDs, TIP-1190).
   */
  format?: Format | undefined
  /** Weighted owner list, strictly ascending by owner address / owner ID. */
  owners: readonly Owner<numberType>[]
  /** Caller-chosen 32-byte salt. */
  salt: Hex.Hex
  /** Minimum total owner weight required for authorization. */
  threshold: numberType
  /** Configuration version. Zero identifies the initial configuration. */
  version: bigintType
}>

/** Input accepted when constructing an account configuration. */
export type Input<
  versionType extends bigint | number = bigint | number,
  numberType = number,
> = Compute<{
  /**
   * Configuration format tag. Omit or set `0` for `configV0`, or `1` for `configV1`.
   * Automatically inferred as `1` when any owner is a 32-byte owner ID.
   */
  format?: Format | undefined
  /** Weighted owner list (strictly ascending by `owner` address or 32-byte owner ID). */
  owners: readonly Owner<numberType>[]
  /**
   * Caller-chosen 32-byte salt mixed into the derived account address.
   * Defaults to the zero salt (`AccountConfig.zeroSalt`) when omitted.
   */
  salt?: Hex.Hex | undefined
  /** Minimum total owner weight required to authorize a transaction. */
  threshold: numberType
  /** Configuration version as a safe integer or bigint. Defaults to `0n`. */
  version?: versionType | undefined
}>

/** Account config owner entry. */
export type Owner<numberType = number> = {
  /** Owner address (20 bytes for configV0) or 32-byte owner ID (configV1). */
  owner: Address.Address
  /** Nonzero owner weight. */
  weight: numberType
}

/** JSON-RPC representation of an account configuration. */
export type Rpc = Config<Hex.Hex, number>

/** RLP tuple representation of a `configV0` {@link ox#AccountConfig.Config}. */
export type TupleV0 = readonly [
  salt: Hex.Hex,
  version: Hex.Hex,
  threshold: Hex.Hex,
  owners: readonly Hex.Hex[][],
]

/** RLP tuple representation of a `configV1` {@link ox#AccountConfig.Config} (TIP-1190). */
export type TupleV1 = readonly [
  salt: Hex.Hex,
  version: Hex.Hex,
  threshold: Hex.Hex,
  owners: readonly Hex.Hex[][],
  formatTag: '0x01',
]

/** RLP tuple representation of a {@link ox#AccountConfig.Config}. */
export type Tuple = TupleV0 | TupleV1

/**
 * Returns whether an account config uses TIP-1190 `configV1` (32-byte owner IDs).
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * AccountConfig.isV1({
 *   format: 1,
 *   owners: [
 *     {
 *       owner:
 *         '0x0000000000000000000000001111111111111111111111111111111111111111',
 *       weight: 1,
 *     },
 *   ],
 * })
 * // @log: true
 * ```
 *
 * @param config - The account config.
 * @returns `true` if `configV1`, `false` for `configV0`.
 */
export function isV1(
  config: Pick<Input<bigint | number, unknown>, 'format' | 'owners'>,
): boolean {
  if (config.format === 1) return true
  if (config.format === 0) return false
  return config.owners.some(
    (owner) =>
      typeof owner.owner === 'string' &&
      Hex.validate(owner.owner) &&
      Hex.size(owner.owner) === 32,
  )
}

/**
 * Converts a 20-byte Tempo address or 32-byte owner ID into its canonical
 * 32-byte `configV1` owner ID (`0x00 * 12 || addr20` for 20-byte addresses).
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const ownerId = AccountConfig.toOwnerId(
 *   '0x1111111111111111111111111111111111111111'
 * )
 * // @log: '0x0000000000000000000000001111111111111111111111111111111111111111'
 * ```
 *
 * @param owner - A 20-byte address or 32-byte owner ID.
 * @returns The 32-byte owner ID.
 */
export function toOwnerId(owner: Hex.Hex): Hex.Hex {
  if (!Hex.validate(owner))
    throw new InvalidConfigError({ reason: 'owner must be valid hex' })
  const size = Hex.size(owner)
  if (size === 20) return Hex.padLeft(owner.toLowerCase() as Hex.Hex, 32)
  if (size === 32) return owner.toLowerCase() as Hex.Hex
  throw new InvalidConfigError({
    reason: 'owner must be a 20-byte address or 32-byte owner ID',
  })
}

export declare namespace toOwnerId {
  type ErrorType = InvalidConfigError | Errors.GlobalErrorType
}

/**
 * Asserts that an {@link ox#AccountConfig.Config} is valid.
 *
 * Mirrors the Tempo configuration rules (TIP-1107 for `configV0`, TIP-1190 for `configV1`):
 * owners non-empty and `<= maxOwners`, strictly ascending unique nonzero owners,
 * nonzero integer owner weights, integer `threshold` between `1` and `maxThreshold`,
 * total weight `<= 255` (u8 max), and a threshold reachable by at most `maxSignatures` owners.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * AccountConfig.assert({
 *   threshold: 1,
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ]
 * })
 * ```
 *
 * @param config - The account config.
 */
export function assert<
  versionType extends bigint | number = bigint | number,
  numberType = number,
>(config: Input<versionType, numberType>): void {
  const { format, owners, salt, threshold, version = 0n } = config

  if (format !== undefined && format !== 0 && format !== 1)
    throw new InvalidConfigError({ reason: 'format must be 0 or 1' })
  if (typeof salt !== 'undefined' && Hex.size(salt) !== 32)
    throw new InvalidConfigError({ reason: 'salt must be 32 bytes' })
  assertVersion(version)
  if (owners.length === 0)
    throw new InvalidConfigError({ reason: 'owners cannot be empty' })
  if (owners.length > maxOwners)
    throw new InvalidConfigError({ reason: 'too many owners' })
  if (!Number.isInteger(Number(threshold)))
    throw new InvalidConfigError({ reason: 'threshold must be an integer' })
  if (Number(threshold) < 1)
    throw new InvalidConfigError({ reason: 'threshold cannot be zero' })
  if (Number(threshold) > maxThreshold)
    throw new InvalidConfigError({ reason: 'threshold exceeds max threshold' })

  const v1 = isV1(config)

  let totalWeight = 0
  const weights: number[] = []
  let previous: bigint | undefined
  for (const owner of owners) {
    if (v1) {
      if (
        !Hex.validate(owner.owner) ||
        Hex.size(owner.owner) !== 32 ||
        Hex.toBigInt(owner.owner) === 0n
      )
        throw new InvalidConfigError({
          reason: 'configV1 owner must be a nonzero 32-byte owner ID',
        })
    } else {
      if (!Address.validate(owner.owner) || Hex.toBigInt(owner.owner) === 0n)
        throw new InvalidConfigError({ reason: 'owner cannot be zero' })
    }
    if (!Number.isInteger(Number(owner.weight)))
      throw new InvalidConfigError({
        reason: 'owner weight must be an integer',
      })
    if (Number(owner.weight) < 1)
      throw new InvalidConfigError({ reason: 'owner weight cannot be zero' })

    const current = Hex.toBigInt(owner.owner)
    if (typeof previous !== 'undefined' && previous === current)
      throw new InvalidConfigError({ reason: 'duplicate owner' })
    if (typeof previous !== 'undefined' && previous > current)
      throw new InvalidConfigError({
        reason: 'owners must be strictly ascending',
      })
    previous = current

    const weight = Number(owner.weight)
    totalWeight += weight
    weights.push(weight)
  }

  if (totalWeight > 0xff)
    throw new InvalidConfigError({
      reason: 'total owner weight exceeds u8 max',
    })
  if (Number(threshold) > totalWeight)
    throw new InvalidConfigError({
      reason: 'threshold exceeds total owner weight',
    })

  const reachableWeight = weights
    .sort((a, b) => b - a)
    .slice(0, maxSignatures)
    .reduce((sum, weight) => sum + weight, 0)
  if (Number(threshold) > reachableWeight)
    throw new InvalidConfigError({
      reason: `threshold exceeds weight reachable by ${maxSignatures} owner signatures`,
    })
}

export declare namespace assert {
  type ErrorType = InvalidConfigError | Errors.GlobalErrorType
}

/**
 * Normalizes an {@link ox#AccountConfig.Config}.
 *
 * Sorts owners into strictly ascending `owner` address / owner ID order (the
 * canonical form required for account derivation) and asserts the config is valid.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const config = AccountConfig.from({
 *   owners: [
 *     {
 *       owner: '0x2222222222222222222222222222222222222222',
 *       weight: 1
 *     },
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 2
 * })
 * // owners are now sorted ascending by address
 * ```
 *
 * @param config - The account config.
 * @returns The normalized account config.
 */
export function from<numberType = number>(
  config: Input<0 | 0n, numberType> & { version?: 0 | 0n | undefined },
): Config<0n, numberType>
export function from<bigintType extends bigint, numberType = number>(
  config: Input<bigintType, numberType> & { version: bigintType },
): Config<bigintType, numberType>
export function from<numberType = number>(
  config: Input<number, numberType> & { version: number },
): Config<bigint, numberType>
export function from<numberType = number>(
  config: Input<bigint | number, numberType>,
): Config<bigint, numberType>
// eslint-disable-next-line jsdoc/require-jsdoc
export function from<numberType = number>(
  config: Input<bigint | number, numberType>,
): Config<bigint, numberType> {
  const version = config.version ?? 0n
  assertVersion(version)
  if (config.format !== undefined && config.format !== 0 && config.format !== 1)
    throw new InvalidConfigError({ reason: 'format must be 0 or 1' })
  const v1 = isV1(config)
  const mappedOwners = v1
    ? config.owners.map((owner) => ({
        owner: toOwnerId(owner.owner) as Address.Address,
        weight: owner.weight,
      }))
    : [...config.owners]
  const owners = mappedOwners.sort((a, b) =>
    Hex.toBigInt(a.owner) < Hex.toBigInt(b.owner) ? -1 : 1,
  )
  const normalized = {
    ...(v1 ? { format: 1 as const } : {}),
    owners,
    salt: config.salt ? Hex.padLeft(config.salt, 32) : zeroSalt,
    threshold: config.threshold,
    version: BigInt(version),
  } as Config<bigint, numberType>
  assert(config.format === 0 ? { ...normalized, format: 0 } : normalized)
  return normalized
}

/**
 * Converts a JSON-RPC account configuration to its domain representation.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const config = AccountConfig.fromRpc({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   salt: `0x${'00'.repeat(32)}`,
 *   threshold: 1,
 *   version: '0x0'
 * })
 * ```
 *
 * @param config - The JSON-RPC account configuration.
 * @returns The normalized account configuration.
 */
export function fromRpc(config: Rpc): Config {
  return from({
    ...config,
    version: Hex.toBigInt(config.version),
  })
}

export declare namespace fromRpc {
  type ErrorType =
    | assert.ErrorType
    | Hex.toBigInt.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an RLP {@link ox#AccountConfig.Tuple} back to a
 * {@link ox#AccountConfig.Config}.
 *
 * Distinguishes `configV0` (4-element tuple) from `configV1` (5-element tuple
 * with trailing formatTag `'0x01'`, TIP-1190).
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const config = AccountConfig.fromTuple([
 *   `0x${'00'.repeat(32)}`,
 *   '0x',
 *   '0x01',
 *   [['0x1111111111111111111111111111111111111111', '0x01']]
 * ])
 * ```
 *
 * @param tuple - The RLP tuple.
 * @returns The account config.
 */
export function fromTuple(tuple: Tuple): Config {
  if (!Array.isArray(tuple) || (tuple.length !== 4 && tuple.length !== 5))
    throw new InvalidConfigError({ reason: 'invalid config RLP tuple' })

  const isV1Tuple = tuple.length === 5
  const [salt, version, threshold, owners, formatTag] = tuple as readonly [
    Hex.Hex,
    Hex.Hex,
    Hex.Hex,
    readonly Hex.Hex[][],
    Hex.Hex | undefined,
  ]

  if (isV1Tuple && formatTag !== '0x01')
    throw new InvalidConfigError({
      reason: 'invalid configV1 format tag: expected 0x01',
    })

  if (
    typeof salt !== 'string' ||
    Hex.size(salt) !== 32 ||
    typeof version !== 'string' ||
    Hex.size(version) > 8 ||
    version.startsWith('0x00') ||
    typeof threshold !== 'string' ||
    Hex.size(threshold) > 1 ||
    threshold.startsWith('0x00') ||
    !Array.isArray(owners) ||
    owners.some(
      (owner) =>
        !Array.isArray(owner) ||
        owner.length !== 2 ||
        typeof owner[0] !== 'string' ||
        (isV1Tuple
          ? !Hex.validate(owner[0]) || Hex.size(owner[0]) !== 32
          : !Address.validate(owner[0])) ||
        typeof owner[1] !== 'string' ||
        Hex.size(owner[1] as Hex.Hex) > 1 ||
        owner[1].startsWith('0x00'),
    )
  )
    throw new InvalidConfigError({ reason: 'invalid config RLP tuple' })

  if (isV1Tuple && Hex.size(Rlp.fromHex(tuple as never)) > maxConfigV1Bytes)
    throw new InvalidConfigError({
      reason: `configV1 exceeds ${maxConfigV1Bytes} bytes`,
    })

  const config: Config = {
    ...(isV1Tuple ? { format: 1 as const } : {}),
    salt: salt && salt !== '0x' ? Hex.padLeft(salt, 32) : zeroSalt,
    version: version === '0x' ? 0n : Hex.toBigInt(version),
    threshold: threshold === '0x' ? 0 : Hex.toNumber(threshold),
    owners: owners.map((owner) => {
      const [ownerAddress, weight] = owner as readonly Hex.Hex[]
      return {
        owner: ownerAddress as Address.Address,
        weight: !weight || weight === '0x' ? 0 : Hex.toNumber(weight),
      }
    }),
  }
  assert(config)
  return config
}

/**
 * Derives the configuration an existing account installs when it migrates in
 * place with the `upgradeAccount` ([TIP-1113](https://tips.sh/1113)) or
 * `upgradeAccountV1` (TIP-1190) precompile call.
 *
 * The account keeps its address. Its salt is
 * `keccak256("tempo:configurable-account:upgrade" || account)` and its version
 * is `1n`. Owners are sorted into canonical order and the config is validated.
 * The account itself may be listed as an owner.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const config = AccountConfig.fromUpgrade(
 *   '0x3333333333333333333333333333333333333333',
 *   {
 *     owners: [
 *       {
 *         owner: '0x1111111111111111111111111111111111111111',
 *         weight: 1
 *       }
 *     ],
 *     threshold: 1
 *   }
 * )
 * // config.version === 1n
 * ```
 *
 * @param account - The account migrating in place.
 * @param options - The owners and threshold to install.
 * @returns The installed account config.
 */
export function fromUpgrade<numberType = number>(
  account: Address.Address,
  options: fromUpgrade.Options<numberType>,
): Config<1n, numberType> {
  Address.assert(account)
  return from({
    ...(options.format !== undefined ? { format: options.format } : {}),
    owners: options.owners,
    salt: Hash.keccak256(Hex.concat(Hex.fromString(upgradeDomain), account)),
    threshold: options.threshold,
    version: 1n,
  })
}

export declare namespace fromUpgrade {
  type Options<numberType = number> = {
    /** Configuration format tag (`1` for `upgradeAccountV1`). */
    format?: Format | undefined
    /** Weighted owners to install. Sorted into canonical order. */
    owners: readonly Owner<numberType>[]
    /** Minimum total owner weight required for authorization. */
    threshold: numberType
  }

  type ErrorType =
    | Address.assert.ErrorType
    | assert.ErrorType
    | Hash.keccak256.ErrorType
    | Hex.concat.ErrorType
    | Hex.fromString.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Derives the stable configurable account address.
 *
 * For `configV0`, uses `"tempo:configurable-account:account"` with 20-byte owners.
 * For `configV1` (TIP-1190), uses `"tempo:configurable-account:account:v1"` with
 * 32-byte owner IDs.
 *
 * The address is derived once from the initial version-0 config. Config
 * updates do not change it.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const initialConfig = AccountConfig.from({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 *
 * const address = AccountConfig.getAddress(initialConfig)
 * ```
 *
 * @param config - The initial account config.
 * @returns The configurable account address.
 */
export function getAddress(config: Input): Address.Address {
  assert(config)
  if (BigInt(config.version ?? 0) !== 0n)
    throw new InvalidConfigError({
      reason: 'account address requires version zero',
    })
  const v1 = isV1(config)
  const hash = Hash.keccak256(
    Hex.concat(
      Hex.fromString(v1 ? accountV1Domain : accountDomain),
      Hex.padLeft(config.salt ?? zeroSalt, 32),
      Hex.fromNumber(config.threshold, { size: 1 }),
      Hex.fromNumber(config.owners.length, { size: 1 }),
      ...config.owners.flatMap((owner) => [
        owner.owner,
        Hex.fromNumber(owner.weight, { size: 1 }),
      ]),
    ),
  )
  const account = Hex.slice(hash, 12)
  if (Hex.toBigInt(account) === 0n)
    throw new InvalidConfigError({ reason: 'derived account cannot be zero' })
  if (v1) {
    const accountOwnerId = toOwnerId(account)
    if (config.owners.some((owner) => Hex.isEqual(owner.owner, accountOwnerId)))
      throw new InvalidConfigError({
        reason: 'derived account cannot be an owner',
      })
  } else {
    if (config.owners.some((owner) => Address.isEqual(owner.owner, account)))
      throw new InvalidConfigError({
        reason: 'derived account cannot be an owner',
      })
  }
  return account
}

export declare namespace getAddress {
  type ErrorType =
    | assert.ErrorType
    | Hash.keccak256.ErrorType
    | Hex.concat.ErrorType
    | Hex.fromNumber.ErrorType
    | Hex.fromString.ErrorType
    | Hex.slice.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Computes the commitment for an account configuration.
 *
 * Uses `"tempo:configurable-account:config"` for `configV0` and
 * `"tempo:configurable-account:config:v1"` for `configV1` (TIP-1190).
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const commitment = AccountConfig.getCommitment({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1,
 *   version: 1n
 * })
 * ```
 *
 * @param config - The complete account configuration.
 * @returns The configuration commitment.
 */
export function getCommitment(config: Input): Hex.Hex {
  assert(config)
  const v1 = isV1(config)
  return Hash.keccak256(
    Hex.concat(
      Hex.fromString(v1 ? configV1Domain : configDomain),
      Hex.padLeft(config.salt ?? zeroSalt, 32),
      Hex.fromNumber(config.version ?? 0n, { size: 8 }),
      Hex.fromNumber(config.threshold, { size: 1 }),
      Hex.fromNumber(config.owners.length, { size: 1 }),
      ...config.owners.flatMap((owner) => [
        owner.owner,
        Hex.fromNumber(owner.weight, { size: 1 }),
      ]),
    ),
  )
}

export declare namespace getCommitment {
  type ErrorType =
    | assert.ErrorType
    | Hash.keccak256.ErrorType
    | Hex.concat.ErrorType
    | Hex.fromNumber.ErrorType
    | Hex.fromString.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Computes the digest a classical configurable account owner approves (signs).
 *
 * `keccak256("tempo:configurable-account:signature" || inner_digest || account || uint64be(version))`,
 * where `inner_digest` is the transaction sign payload
 * ({@link ox#TxEnvelopeTempo.(getSignPayload:function)}).
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig, TxEnvelopeTempo } from 'ox/tempo'
 *
 * const config = AccountConfig.from({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 *
 * const envelope = TxEnvelopeTempo.from({
 *   chainId: 1,
 *   calls: []
 * })
 *
 * const digest = AccountConfig.getSignPayload({
 *   account: AccountConfig.getAddress(config),
 *   config,
 *   payload: TxEnvelopeTempo.getSignPayload(envelope)
 * })
 * ```
 *
 * @param value - The digest derivation parameters.
 * @returns The owner approval digest.
 */
export function getSignPayload(value: getSignPayload.Value): Hex.Hex {
  const { account, config, payload } = value
  assertVersion(config.version)
  Address.assert(account)
  if (Hex.size(Hex.from(payload)) !== 32)
    throw new InvalidConfigError({ reason: 'payload must be 32 bytes' })
  return Hash.keccak256(
    Hex.concat(
      Hex.fromString(signatureDomain),
      Hex.from(payload),
      account,
      Hex.fromNumber(config.version ?? 0n, { size: 8 }),
    ),
  )
}

export declare namespace getSignPayload {
  type Value = {
    /** The configurable account address. */
    account: Address.Address
    /** Configuration whose version applies to the approval. */
    config: Pick<Config<bigint | number>, 'version'>
    /** The inner transaction sign payload (`tx.signature_hash()`). */
    payload: Hex.Hex | Bytes.Bytes
  }

  type ErrorType =
    | assert.ErrorType
    | Hash.keccak256.ErrorType
    | Hex.concat.ErrorType
    | Hex.from.ErrorType
    | Hex.fromNumber.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an account configuration to its JSON-RPC representation.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const config = AccountConfig.toRpc({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 * ```
 *
 * @param config - The account configuration.
 * @returns The JSON-RPC account configuration.
 */
export function toRpc(config: Input): Rpc {
  const value = from(config)
  return {
    ...(value.format === 1 ? { format: 1 as const } : {}),
    owners: value.owners.map((owner) => ({
      owner: owner.owner,
      weight: Number(owner.weight),
    })),
    salt: value.salt,
    threshold: Number(value.threshold),
    version: Hex.fromNumber(value.version),
  }
}

export declare namespace toRpc {
  type ErrorType =
    | assert.ErrorType
    | Hex.fromNumber.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts a {@link ox#AccountConfig.Config} to its RLP tuple form.
 *
 * - `configV0`: `[salt, version, threshold, [[owner20, weight], ...]]`
 * - `configV1`: `[salt, version, threshold, [[ownerId32, weight], ...], '0x01']`
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const tuple = AccountConfig.toTuple({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 * ```
 *
 * @param config - The account config.
 * @returns The RLP tuple.
 */
export function toTuple(config: Input): Tuple {
  assert(config)
  const v1 = isV1(config)
  const owners = config.owners.map(
    (owner) => [owner.owner, Hex.fromNumber(owner.weight)] as Hex.Hex[],
  )
  // `salt` is a fixed 32-byte value: it RLP-encodes as a full 32-byte string
  // (including the zero salt), never trimmed like an integer.
  const salt = config.salt ? Hex.padLeft(config.salt, 32) : zeroSalt
  const version = BigInt(config.version ?? 0)
  const versionHex = version === 0n ? '0x' : Hex.fromNumber(version)
  const thresholdHex = Hex.fromNumber(config.threshold)
  if (v1) {
    const tuple = [salt, versionHex, thresholdHex, owners, '0x01'] as const
    if (Hex.size(Rlp.fromHex(tuple as never)) > maxConfigV1Bytes)
      throw new InvalidConfigError({
        reason: `configV1 exceeds ${maxConfigV1Bytes} bytes`,
      })
    return tuple
  }
  return [salt, versionHex, thresholdHex, owners] as const
}

/**
 * Derives the configuration that replaces the current one in an owner update.
 *
 * Mirrors `updateConfig` ([TIP-1109](https://tips.sh/1109)) and `updateConfigV1`
 * (TIP-1190): keeps the current salt, increments the version by one, and
 * replaces the owners and threshold. Downgrading `configV1` to `configV0` is
 * rejected.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const initialConfig = AccountConfig.from({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 *
 * const config = AccountConfig.update(initialConfig, {
 *   owners: [
 *     {
 *       owner: '0x2222222222222222222222222222222222222222',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 * // config.version === 1n, with the initial salt
 * ```
 *
 * @param config - The current account config.
 * @param options - The replacement owners and threshold.
 * @returns The next account config.
 */
export function update<numberType = number>(
  config: Input<bigint | number, numberType>,
  options: update.Options<numberType>,
): Config<bigint, numberType> {
  const current = from(config)
  if (current.version === maxVersion)
    throw new InvalidConfigError({ reason: 'version overflow' })
  const currentV1 = isV1(current)
  if (currentV1 && options.format === 0)
    throw new InvalidConfigError({
      reason: 'cannot downgrade configV1 to configV0',
    })
  const nextFormat = currentV1 ? (1 as const) : options.format
  return from({
    ...(nextFormat !== undefined ? { format: nextFormat } : {}),
    owners: options.owners,
    salt: current.salt,
    threshold: options.threshold,
    version: current.version + 1n,
  })
}

export declare namespace update {
  type Options<numberType = number> = {
    /** Optional target format tag (`1` upgrades `configV0` to `configV1`). */
    format?: Format | undefined
    /** Replacement weighted owners. Sorted into canonical order. */
    owners: readonly Owner<numberType>[]
    /** Replacement minimum total owner weight required for authorization. */
    threshold: numberType
  }

  type ErrorType =
    | assert.ErrorType
    | InvalidConfigError
    | Errors.GlobalErrorType
}

/**
 * Validates an {@link ox#AccountConfig.Config}. Returns `true`
 * if valid, `false` otherwise.
 *
 * @example
 * ```ts twoslash
 * import { AccountConfig } from 'ox/tempo'
 *
 * const valid = AccountConfig.validate({
 *   owners: [
 *     {
 *       owner: '0x1111111111111111111111111111111111111111',
 *       weight: 1
 *     }
 *   ],
 *   threshold: 1
 * })
 * // @log: true
 * ```
 *
 * @param config - The account config.
 * @returns Whether the config is valid.
 */
export function validate(config: Input): boolean {
  try {
    assert(config)
    return true
  } catch {
    return false
  }
}

/** Thrown when an account config is invalid. */
export class InvalidConfigError extends Errors.BaseError {
  override readonly name = 'AccountConfig.InvalidConfigError'
  constructor({ reason }: { reason: string }) {
    super(`Invalid account config: ${reason}.`)
  }
}

/** @internal */
function assertVersion(version: unknown): asserts version is bigint | number {
  if (
    (typeof version !== 'bigint' && typeof version !== 'number') ||
    (typeof version === 'number' && !Number.isSafeInteger(version)) ||
    BigInt(version) < 0n ||
    BigInt(version) > maxVersion
  )
    throw new InvalidConfigError({
      reason: 'version must be an unsigned 64-bit integer',
    })
}
