import * as Address from '../core/Address.js'
import * as Errors from '../core/Errors.js'
import * as Hash from '../core/Hash.js'
import * as Hex from '../core/Hex.js'
import * as AccountConfig from './AccountConfig.js'
import * as KeyAuthorization_ from './KeyAuthorization.js'
import * as SignatureEnvelope from './SignatureEnvelope.js'
import * as TxEnvelopeTempo from './TxEnvelopeTempo.js'

/** Fields shared by every account operation. */
export type Base<quantity = bigint> = {
  /** Root configurable account. */
  account: Address.Address
  /** Every retained serialized owner approval. */
  approvals: readonly Hex.Hex[]
  /** Root configuration used to verify approvals. */
  config: AccountConfig.Config<quantity>
  /** Unix creation time in milliseconds. */
  createdAt: number
  /** Deterministic account operation hash. */
  hash: Hex.Hex
  /** Number of approvals selected for quorum evaluation. */
  signatureCount: number
  /** Required root owner weight. */
  threshold: number
  /** Unix time of the last update in milliseconds. */
  updatedAt: number
  /** Root owner weight reached by the selected approvals. */
  weight: number
}

/** Account transaction approval operation. */
export type TransactionOperation<quantity = bigint> = Base<quantity> & {
  /** Time when another relay may reclaim the submission lease. */
  expiresAt?: number | undefined
  /** Current operation state. */
  status: 'pending' | 'submitting' | 'success'
  /** Fencing token owned by the current submitter. */
  submissionId?: Hex.Hex | undefined
  /** Canonical serialized Tempo envelope without its outer sender signature. */
  transaction: Hex.Hex
  /** Hash returned after the downstream submitter accepts the transaction. */
  transactionHash?: Hex.Hex | undefined
  /** Operation kind. */
  type: 'transaction'
  /**
   * Parent account when the configurable account signs as its access key
   * (TIP-1111). The transaction is then sent from it with a keychain V2
   * signature wrapping the owner quorum.
   */
  userAddress?: Address.Address | undefined
}

/** Account key authorization approval operation. */
export type KeyAuthorizationOperation<quantity = bigint> = Base<quantity> & {
  /** Canonical serialized key authorization. */
  keyAuthorization: Hex.Hex
  /** Current operation state. */
  status: 'pending' | 'success'
  /** Operation kind. */
  type: 'keyAuthorization'
}

/** Transaction or key authorization account operation. */
export type Operation<quantity = bigint> =
  | TransactionOperation<quantity>
  | KeyAuthorizationOperation<quantity>

/** JSON-RPC account transaction operation. */
export type TransactionRpc = TransactionOperation<Hex.Hex>

/** JSON-RPC account key authorization operation. */
export type KeyAuthorizationRpc = KeyAuthorizationOperation<Hex.Hex>

/** JSON-RPC account operation. */
export type Rpc = Operation<Hex.Hex>

/**
 * Derives the deterministic hash for an account operation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const hash = AccountOperation.getHash({
 *   account,
 *   config,
 *   transaction,
 *   type: 'transaction',
 * })
 * ```
 *
 * @param options - Operation payload and account identity.
 * @returns The operation hash signed by each owner.
 */
export function getHash(options: getHash.Options): Hex.Hex {
  const { account, config } = options
  const payload =
    options.type === 'transaction'
      ? TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(
            options.transaction as TxEnvelopeTempo.Serialized,
          ),
          { from: options.userAddress },
        )
      : KeyAuthorization_.getSignPayload(
          KeyAuthorization_.deserialize(options.keyAuthorization),
        )
  return AccountConfig.getSignPayload({
    account,
    config,
    payload,
  })
}

export declare namespace getHash {
  /** Parameters for `getHash`. */
  export type Options = {
    /** Root configurable account. */
    account: Address.Address
    /** Complete root account configuration witness. */
    config: AccountConfig.Config
  } & (
    | {
        /** Canonical serialized key authorization. */
        keyAuthorization: Hex.Hex
        /** Operation kind. */
        type: 'keyAuthorization'
      }
    | {
        /** Canonical serialized Tempo envelope without its outer sender signature. */
        transaction: Hex.Hex
        /** Operation kind. */
        type: 'transaction'
        /** Parent account when the configurable account signs as its access key. */
        userAddress?: Address.Address | undefined
      }
  )

  /** Error type for `getHash`. */
  export type ErrorType =
    | KeyAuthorization_.deserialize.ErrorType
    | KeyAuthorization_.getSignPayload.ErrorType
    | AccountConfig.getSignPayload.ErrorType
    | TxEnvelopeTempo.deserialize.ErrorType
    | TxEnvelopeTempo.getSignPayload.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Validates, deduplicates, and selects owner approvals for an operation.
 *
 * The function retains one canonical approval per owner. It selects the
 * smallest deterministic quorum by owner weight, then orders the selected
 * approvals by owner address for serialization. The caller supplies the
 * account and config; the chain validates their derived identity.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const selection = await AccountOperation.selectApprovals({
 *   account,
 *   approvals,
 *   config,
 *   hash,
 * })
 * ```
 *
 * @param options - Approval selection parameters.
 * @returns The retained approvals and deterministic quorum selection.
 */
export async function selectApprovals(
  options: selectApprovals.Options,
): Promise<selectApprovals.ReturnValue> {
  const {
    account,
    approvals,
    hash,
    keyAuthorization,
    message,
    transaction,
    userAddress,
  } = options
  if (!Address.validate(account) || Hex.toBigInt(account) === 0n)
    throw new InvalidApprovalError({ reason: 'account is invalid' })
  if (!Hash.validate(hash))
    throw new InvalidApprovalError({ reason: 'hash is invalid' })
  if ([transaction, keyAuthorization, message].filter(Boolean).length > 1)
    throw new InvalidApprovalError({
      reason: 'only one of transaction, keyAuthorization or message is allowed',
    })
  const config = AccountConfig.from(options.config)
  return selectApprovals_internal({
    account,
    approvals,
    config,
    hash,
    keyAuthorization,
    message,
    transaction,
    userAddress,
  })
}

export declare namespace selectApprovals {
  /** Parameters for `selectApprovals`. */
  export type Options = {
    /** Root configurable account. */
    account: Address.Address
    /** Serialized primitive owner approvals. */
    approvals: readonly SignatureEnvelope.Serialized[]
    /** Current root account configuration. */
    config: AccountConfig.Config
    /** Deterministic operation hash approved by root owners. */
    hash: Hex.Hex
    /** Optional serialized unsigned key authorization for SLH-DSA approval verification. */
    keyAuthorization?: Hex.Hex | undefined
    /**
     * Optional message hash for SLH-DSA approval verification. With
     * `userAddress`, the configurable account signs it as an access key of
     * `userAddress` (TIP-1111).
     */
    message?: Hex.Hex | undefined
    /** Optional serialized unsigned Tempo transaction for SLH-DSA approval verification. */
    transaction?: Hex.Hex | undefined
    /** Parent account when the configurable account signs as its access key. */
    userAddress?: Address.Address | undefined
  }

  /** Result of validating and selecting approvals. */
  export type ReturnValue = {
    /** Every retained approval, ordered by owner address. */
    approvals: readonly SignatureEnvelope.Serialized[]
    /** Number of approvals selected for quorum evaluation. */
    signatureCount: number
    /** Approvals selected for serialization, ordered by owner address. */
    selectedApprovals: readonly SignatureEnvelope.Serialized[]
    /** Required owner weight. */
    threshold: number
    /** Owner weight reached by the selected approvals. */
    weight: number
  }

  /** Error type for `selectApprovals`. */
  export type ErrorType =
    | InvalidApprovalError
    | AccountConfig.assert.ErrorType
    | AccountConfig.getSignPayload.ErrorType
    | SignatureEnvelope.CoercionError
    | SignatureEnvelope.extractAddress.ErrorType
    | SignatureEnvelope.serialize.ErrorType
    | SignatureEnvelope.VerificationError
    | Errors.GlobalErrorType
}

/**
 * Serializes a key authorization with selected owner approvals.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const authorization = AccountOperation.serializeKeyAuthorization(
 *   keyAuthorization,
 *   {
 *     account,
 *     approvals: selection.selectedApprovals,
 *     config,
 *   },
 * )
 * ```
 *
 * @param keyAuthorization - Canonical serialized unsigned key authorization.
 * @param options - Configurable account, config, and selected approvals.
 * @returns The signed serialized key authorization.
 */
export function serializeKeyAuthorization(
  keyAuthorization: Hex.Hex,
  options: serializeKeyAuthorization.Options,
): Hex.Hex {
  const authorization = KeyAuthorization_.deserialize(keyAuthorization)
  if (authorization.signature)
    throw new InvalidOperationError({
      reason: 'keyAuthorization must not contain a signature',
    })
  if (
    KeyAuthorization_.serialize(authorization).toLowerCase() !==
    keyAuthorization.toLowerCase()
  )
    throw new InvalidOperationError({
      reason: 'keyAuthorization is not canonically serialized',
    })
  const config = AccountConfig.from(options.config)
  const signatures = SignatureEnvelope.sortApprovals({
    account: options.account,
    config,
    payload: KeyAuthorization_.getSignPayload(authorization),
    signatures: options.approvals.map((approval) =>
      assertApproval(options.account, approval, config),
    ),
  })
  return KeyAuthorization_.serialize(
    KeyAuthorization_.from(authorization, {
      signature: SignatureEnvelope.from({
        account: options.account,
        config,
        signatures,
      }),
    }),
  )
}

export declare namespace serializeKeyAuthorization {
  /** Options for `serializeKeyAuthorization`. */
  export type Options = {
    /** Root configurable account. */
    account: Address.Address
    /** Selected serialized owner approvals. */
    approvals: readonly SignatureEnvelope.Serialized[]
    /** Complete applicable root account config. */
    config: AccountConfig.Config
  }

  /** Error type for `serializeKeyAuthorization`. */
  export type ErrorType =
    | InvalidOperationError
    | KeyAuthorization_.deserialize.ErrorType
    | KeyAuthorization_.from.ErrorType
    | KeyAuthorization_.getSignPayload.ErrorType
    | KeyAuthorization_.serialize.ErrorType
    | AccountConfig.assert.ErrorType
    | SignatureEnvelope.assert.ErrorType
    | SignatureEnvelope.InvalidSerializedError
    | SignatureEnvelope.sortApprovals.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Serializes an account transaction operation with selected owner approvals.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const transaction = AccountOperation.serializeTransaction(operation, {
 *   approvals: selection.selectedApprovals,
 * })
 * ```
 *
 * @param operation - Account transaction operation.
 * @param options - Transaction serialization options.
 * @returns The signed serialized Tempo transaction.
 */
export function serializeTransaction(
  operation: TransactionOperation,
  options: serializeTransaction.Options,
): TxEnvelopeTempo.Serialized {
  const value = from(operation)
  const envelope = TxEnvelopeTempo.deserialize(
    value.transaction as TxEnvelopeTempo.Serialized,
  )
  const approvals = options.approvals.map((approval) =>
    assertApproval(value.account, approval, value.config),
  )
  assertRetainedApprovals(value, approvals)
  const { userAddress } = value
  const signatures = SignatureEnvelope.sortApprovals({
    account: value.account,
    config: value.config,
    payload: TxEnvelopeTempo.getSignPayload(envelope, { from: userAddress }),
    signatures: approvals,
  })
  const configurable = SignatureEnvelope.from({
    account: value.account,
    config: value.config,
    signatures,
  })
  const signature = userAddress
    ? SignatureEnvelope.from({
        inner: configurable,
        type: 'keychain',
        userAddress,
        version: 'v2',
      })
    : configurable
  return TxEnvelopeTempo.serialize(
    envelope,
    value.transaction.startsWith(TxEnvelopeTempo.feePayerMagic)
      ? {
          format: 'feePayer',
          sender: envelope.from,
          signature,
        }
      : { signature },
  )
}

export declare namespace serializeTransaction {
  /** Options for `serializeTransaction`. */
  export type Options = {
    /** Selected retained approvals to attach to the transaction. */
    approvals: readonly SignatureEnvelope.Serialized[]
  }

  /** Error type for `serializeTransaction`. */
  export type ErrorType =
    | from.ErrorType
    | InvalidOperationError
    | SignatureEnvelope.sortApprovals.ErrorType
    | TxEnvelopeTempo.deserialize.ErrorType
    | TxEnvelopeTempo.getSignPayload.ErrorType
    | TxEnvelopeTempo.serialize.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Validates and normalizes an account operation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const operation = AccountOperation.from(value)
 * ```
 *
 * @param operation - Account operation.
 * @returns The validated operation.
 */
export function from<const operation extends Operation>(
  operation: operation,
): from.ReturnValue<operation> {
  try {
    const config = AccountConfig.from(operation.config)
    if (
      typeof config.threshold !== 'number' ||
      config.owners.some((owner) => typeof owner.weight !== 'number')
    )
      throw new InvalidOperationError({
        reason: 'config threshold and owner weights must be numbers',
      })
    const value = { ...operation, config } as Operation
    assertBase(value, config)
    if (value.type === 'transaction') assertTransaction(value)
    else if (value.type === 'keyAuthorization')
      assertKeyAuthorization(value, config)
    else throw new InvalidOperationError({ reason: 'unknown operation type' })
    return value as never
  } catch (cause) {
    if (cause instanceof InvalidOperationError) throw cause
    throw new InvalidOperationError({ cause })
  }
}

export declare namespace from {
  /** Return type for `from`. */
  export type ReturnValue<operation extends Operation> =
    operation extends TransactionOperation
      ? TransactionOperation
      : KeyAuthorizationOperation

  /** Error type for `from`. */
  export type ErrorType = InvalidOperationError | Errors.GlobalErrorType
}

/**
 * Converts a JSON-RPC account operation to its domain representation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const operation = AccountOperation.fromRpc(value)
 * ```
 *
 * @param operation - JSON-RPC account operation.
 * @returns The validated operation.
 */
export function fromRpc<const operation extends Rpc>(
  operation: operation,
): fromRpc.ReturnValue<operation> {
  try {
    const version = operation.config?.version
    if (typeof version !== 'string' || !Hex.validate(version))
      throw new InvalidOperationError({
        reason: 'config.version must be a hexadecimal quantity',
      })
    const version_ = Hex.toBigInt(version)
    if (Hex.fromNumber(version_) !== version)
      throw new InvalidOperationError({
        reason: 'config.version must use canonical quantity encoding',
      })
    return from({
      ...operation,
      config: AccountConfig.fromRpc(operation.config),
    } as Operation) as never
  } catch (cause) {
    if (cause instanceof InvalidOperationError) throw cause
    throw new InvalidOperationError({ cause })
  }
}

export declare namespace fromRpc {
  /** Return type for `fromRpc`. */
  export type ReturnValue<operation extends Rpc> =
    operation extends TransactionRpc
      ? TransactionOperation
      : KeyAuthorizationOperation

  /** Error type for `fromRpc`. */
  export type ErrorType = InvalidOperationError | Errors.GlobalErrorType
}

/**
 * Converts an account operation to its JSON-RPC representation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountOperation } from 'ox/tempo'
 *
 * const operationRpc = AccountOperation.toRpc(operation)
 * ```
 *
 * @param operation - Account operation.
 * @returns The JSON-RPC operation.
 */
export function toRpc<const operation extends Operation>(
  operation: operation,
): toRpc.ReturnValue<operation> {
  const value = from(operation)
  return {
    ...value,
    config: AccountConfig.toRpc(value.config),
  } as never
}

export declare namespace toRpc {
  /** Return type for `toRpc`. */
  export type ReturnValue<operation extends Operation> =
    operation extends TransactionOperation
      ? TransactionRpc
      : KeyAuthorizationRpc

  /** Error type for `toRpc`. */
  export type ErrorType = from.ErrorType | AccountConfig.toRpc.ErrorType
}

/**
 * Validates and selects approvals recursively.
 *
 * @internal
 */
async function selectApprovals_internal(
  options: selectApprovals.Options,
): Promise<selectApprovals.ReturnValue> {
  const owners = new Map(
    options.config.owners.map((owner) => [
      owner.owner.toLowerCase(),
      { address: owner.owner, weight: Number(owner.weight) },
    ]),
  )
  const groups = new Map<string, ApprovalGroup>()
  for (const serialized of options.approvals) {
    const signature = SignatureEnvelope.from(serialized)
    if (signature.type === 'keychain' || signature.type === 'configurable')
      throw new InvalidApprovalError({
        reason: 'only primitive signatures can approve an account operation',
      })
    const address = SignatureEnvelope.extractAddress({
      payload: options.hash,
      signature,
    })
    const owner = owners.get(address.toLowerCase())
    if (!owner)
      throw new InvalidApprovalError({
        reason: `signature is from non-owner ${address}`,
      })
    const key = address.toLowerCase()
    const group = groups.get(key)
    if (group) group.signatures.push(signature)
    else
      groups.set(key, {
        address: owner.address,
        signatures: [signature],
        weight: owner.weight,
      })
  }

  // SLH-DSA approvals sign the operation's canonical bytes, not its hash.
  const slhDsaSign = (() => {
    if (options.transaction) {
      const expectedHash = getHash({
        account: options.account,
        config: options.config,
        transaction: options.transaction,
        type: 'transaction',
        userAddress: options.userAddress,
      })
      if (expectedHash.toLowerCase() !== options.hash.toLowerCase())
        throw new InvalidApprovalError({
          reason: 'transaction does not match the operation hash',
        })
      const envelope = TxEnvelopeTempo.deserialize(
        options.transaction as TxEnvelopeTempo.Serialized,
      )
      const txBytes = TxEnvelopeTempo.getSignBytes(envelope)
      return options.userAddress
        ? SignatureEnvelope.getSlhDsaSignPayload({
            delegateAccount: options.account,
            role: 'configurableKeychainTx',
            transaction: txBytes,
            userAddress: options.userAddress,
            version: options.config.version,
          })
        : SignatureEnvelope.getSlhDsaSignPayload({
            account: options.account,
            role: 'configurableTx',
            transaction: txBytes,
            version: options.config.version,
          })
    }
    if (options.keyAuthorization) {
      const expectedHash = getHash({
        account: options.account,
        config: options.config,
        keyAuthorization: options.keyAuthorization,
        type: 'keyAuthorization',
      })
      if (expectedHash.toLowerCase() !== options.hash.toLowerCase())
        throw new InvalidApprovalError({
          reason: 'keyAuthorization does not match the operation hash',
        })
      const authorization = KeyAuthorization_.deserialize(
        options.keyAuthorization,
      )
      return SignatureEnvelope.getSlhDsaSignPayload({
        account: options.account,
        keyAuthorization: KeyAuthorization_.getSignBytes(authorization),
        role: 'configurableKeyAuthorization',
        version: options.config.version,
      })
    }
    if (options.message) {
      const { message, userAddress } = options
      const expectedHash = AccountConfig.getSignPayload({
        account: options.account,
        config: options.config,
        payload: userAddress
          ? Hash.keccak256(Hex.concat('0x04', message, userAddress))
          : message,
      })
      if (expectedHash.toLowerCase() !== options.hash.toLowerCase())
        throw new InvalidApprovalError({
          reason: 'message does not match the operation hash',
        })
      return userAddress
        ? SignatureEnvelope.getSlhDsaSignPayload({
            account: userAddress,
            delegateAccount: options.account,
            hash: message,
            role: 'configurableKeychainMessage',
            version: options.config.version,
          })
        : SignatureEnvelope.getSlhDsaSignPayload({
            account: options.account,
            hash: message,
            role: 'configurableMessage',
            version: options.config.version,
          })
    }
    return undefined
  })()
  const valid: SelectedApproval[] = []
  const retained: RetainedApproval[] = []
  for (const group of groups.values()) {
    const signatures = group.signatures.map((signature) => {
      const isSlhDsa = signature.type === 'slhDsa128'
      if (isSlhDsa && !slhDsaSign)
        throw new InvalidApprovalError({
          reason:
            'SLH-DSA approvals require operation signing bytes (transaction, keyAuthorization or message)',
        })
      if (
        !SignatureEnvelope.verify(signature, {
          address: group.address,
          ...(isSlhDsa
            ? { context: slhDsaSign!.context, payload: slhDsaSign!.payload }
            : { payload: options.hash }),
        })
      )
        throw new InvalidApprovalError({
          reason: `signature from owner ${group.address} is invalid`,
        })
      return SignatureEnvelope.serialize(signature)
    })
    const signature = signatures.sort(compareHex)[0]!
    valid.push({
      address: group.address,
      signature,
      weight: group.weight,
    })
    retained.push({ address: group.address, signature })
  }

  const ranked = valid.sort(
    (a, b) => b.weight - a.weight || compareApprovalAddress(a, b),
  )
  const selected: typeof ranked = []
  let weight = 0
  for (const approval of ranked.slice(0, AccountConfig.maxSignatures)) {
    if (weight >= Number(options.config.threshold)) break
    selected.push(approval)
    weight += approval.weight
  }
  selected.sort(compareApprovalAddress)

  return {
    approvals: retained
      .sort(compareApprovalAddress)
      .map((approval) => approval.signature),
    selectedApprovals: selected.map((approval) => approval.signature),
    signatureCount: selected.length,
    threshold: Number(options.config.threshold),
    weight,
  }
}

/** Approval selected for quorum evaluation. @internal */
type SelectedApproval = {
  /** Configured owner address. */
  address: Address.Address
  /** Serialized owner signature. */
  signature: SignatureEnvelope.Serialized
  /** Configured owner weight. */
  weight: number
}

/** Approvals submitted for one configured owner. @internal */
type ApprovalGroup = {
  /** Configured owner address. */
  address: Address.Address
  /** Submitted signatures that resolve to the owner. */
  signatures: SignatureEnvelope.SignatureEnvelope[]
  /** Configured owner weight. */
  weight: number
}

/** Approval retained in operation storage. @internal */
type RetainedApproval = {
  /** Configured owner address. */
  address: Address.Address
  /** Serialized primitive approval. */
  signature: SignatureEnvelope.Serialized
}

/**
 * Orders approval records by owner address.
 *
 * @internal
 */
function compareApprovalAddress(
  a: SelectedApproval | RetainedApproval,
  b: SelectedApproval | RetainedApproval,
) {
  const addressA = Hex.toBigInt(a.address)
  const addressB = Hex.toBigInt(b.address)
  return addressA < addressB ? -1 : addressA > addressB ? 1 : 0
}

/**
 * Orders hexadecimal data bytewise.
 *
 * @internal
 */
function compareHex(a: Hex.Hex, b: Hex.Hex) {
  const hexA = a.toLowerCase()
  const hexB = b.toLowerCase()
  return hexA < hexB ? -1 : hexA > hexB ? 1 : 0
}

/**
 * Validates fields shared by every operation.
 *
 * @internal
 */
function assertBase(operation: Operation, config: AccountConfig.Config): void {
  if (!Address.validate(operation.account))
    throw new InvalidOperationError({ reason: 'account is invalid' })
  if (Hex.toBigInt(operation.account) === 0n)
    throw new InvalidOperationError({ reason: 'account cannot be zero' })
  if (!Hash.validate(operation.hash))
    throw new InvalidOperationError({ reason: 'hash is invalid' })
  assertInteger(operation.createdAt, 'createdAt')
  assertInteger(operation.updatedAt, 'updatedAt')
  if (operation.updatedAt < operation.createdAt)
    throw new InvalidOperationError({
      reason: 'updatedAt cannot precede createdAt',
    })
  assertInteger(operation.signatureCount, 'signatureCount')
  assertInteger(operation.threshold, 'threshold')
  assertInteger(operation.weight, 'weight')
  if (operation.threshold !== Number(config.threshold))
    throw new InvalidOperationError({
      reason: 'threshold must equal config.threshold',
    })
  if (operation.weight > 0xff)
    throw new InvalidOperationError({ reason: 'weight exceeds u8 max' })
  if (operation.signatureCount > AccountConfig.maxSignatures)
    throw new InvalidOperationError({ reason: 'too many selected signatures' })
  if (!Array.isArray(operation.approvals))
    throw new InvalidOperationError({ reason: 'approvals must be an array' })
  if (operation.approvals.length > config.owners.length)
    throw new InvalidOperationError({ reason: 'too many retained approvals' })
  if (operation.signatureCount > operation.approvals.length)
    throw new InvalidOperationError({
      reason: 'signatureCount exceeds retained approvals',
    })
  if ((operation.signatureCount === 0) !== (operation.weight === 0))
    throw new InvalidOperationError({
      reason: 'signatureCount and weight must both be zero or nonzero',
    })
  const owners = new Map(
    config.owners.map((owner) => [
      owner.owner.toLowerCase(),
      Number(owner.weight),
    ]),
  )
  const approvalWeights: number[] = []
  const seen = new Set<string>()
  for (const approval of operation.approvals) {
    if (
      typeof approval !== 'string' ||
      !Hex.validate(approval, { strict: true })
    )
      throw new InvalidOperationError({ reason: 'approval is invalid' })
    const signature = assertApproval(
      operation.account,
      approval as SignatureEnvelope.Serialized,
      config,
    )
    const address = SignatureEnvelope.extractAddress({
      payload: operation.hash,
      signature,
    })
    const key = address.toLowerCase()
    const weight = owners.get(key)
    if (weight === undefined)
      throw new InvalidOperationError({
        reason: 'approval is from a non-owner',
      })
    if (seen.has(key))
      throw new InvalidOperationError({
        reason:
          operation.type === 'keyAuthorization'
            ? 'key authorization contains duplicate owner approvals'
            : 'duplicate owner approval',
      })
    seen.add(key)
    approvalWeights.push(weight)
  }
  if (
    !isWeightReachable(
      approvalWeights,
      operation.signatureCount,
      operation.weight,
    )
  )
    throw new InvalidOperationError({
      reason:
        'weight is not reachable by signatureCount retained owner approvals',
    })
}

/**
 * Validates a transaction operation and its state-specific fields.
 *
 * @internal
 */
function assertTransaction(operation: TransactionOperation): void {
  if (
    'keyAuthorization' in operation &&
    operation.keyAuthorization !== undefined
  )
    throw new InvalidOperationError({
      reason: 'transaction operations cannot contain keyAuthorization',
    })
  const expiresAt = operation.expiresAt
  const submissionId = operation.submissionId
  const transactionHash = operation.transactionHash
  if (operation.status === 'pending') {
    if (
      expiresAt !== undefined ||
      submissionId !== undefined ||
      transactionHash !== undefined
    )
      throw new InvalidOperationError({
        reason: 'pending transactions cannot contain submission fields',
      })
  } else if (operation.status === 'submitting') {
    assertInteger(expiresAt, 'expiresAt')
    if (!Hash.validate(submissionId ?? ''))
      throw new InvalidOperationError({ reason: 'submissionId is invalid' })
    if (submissionId!.toLowerCase() === operation.hash.toLowerCase())
      throw new InvalidOperationError({
        reason: 'submissionId must differ from the operation hash',
      })
    if (transactionHash !== undefined)
      throw new InvalidOperationError({
        reason: 'submitting transactions cannot contain transactionHash',
      })
  } else if (operation.status === 'success') {
    if (!Hash.validate(transactionHash ?? ''))
      throw new InvalidOperationError({ reason: 'transactionHash is invalid' })
    if (expiresAt !== undefined || submissionId !== undefined)
      throw new InvalidOperationError({
        reason: 'successful transactions cannot contain submission fields',
      })
  } else
    throw new InvalidOperationError({ reason: 'invalid transaction status' })
  if (
    operation.status !== 'pending' &&
    (operation.weight < operation.threshold || operation.signatureCount === 0)
  )
    throw new InvalidOperationError({
      reason: 'submitted transactions must have quorum',
    })

  if (typeof operation.transaction !== 'string')
    throw new InvalidOperationError({ reason: 'transaction is invalid' })
  const transaction = TxEnvelopeTempo.deserialize(
    operation.transaction as TxEnvelopeTempo.Serialized,
  )
  if (transaction.signature)
    throw new InvalidOperationError({
      reason: 'transaction must not contain an outer sender signature',
    })
  const { userAddress } = operation
  if (userAddress !== undefined) {
    if (!Address.validate(userAddress) || Hex.toBigInt(userAddress) === 0n)
      throw new InvalidOperationError({ reason: 'userAddress is invalid' })
    if (userAddress.toLowerCase() === operation.account.toLowerCase())
      throw new InvalidOperationError({
        reason: 'a configurable account cannot be its own access key',
      })
  }
  const sender = userAddress ?? operation.account
  if (
    transaction.from &&
    transaction.from.toLowerCase() !== sender.toLowerCase()
  )
    throw new InvalidOperationError({
      reason: 'transaction sender does not match the operation account',
    })
  assertOperationHash(
    operation,
    TxEnvelopeTempo.getSignPayload(transaction, { from: userAddress }),
  )
  const feePayer = operation.transaction.startsWith(
    TxEnvelopeTempo.feePayerMagic,
  )
  const serialized = TxEnvelopeTempo.serialize(
    transaction,
    feePayer
      ? transaction.from
        ? { format: 'feePayer', sender: transaction.from }
        : { format: 'feePayer' }
      : {},
  )
  if (serialized.toLowerCase() !== operation.transaction.toLowerCase())
    throw new InvalidOperationError({
      reason: 'transaction is not canonically serialized',
    })
}

/**
 * Validates a key authorization operation and its serialized payload.
 *
 * @internal
 */
function assertKeyAuthorization(
  operation: KeyAuthorizationOperation,
  config: AccountConfig.Config,
): void {
  const transactionFields = operation as KeyAuthorizationOperation & {
    expiresAt?: unknown
    submissionId?: unknown
    transaction?: unknown
    transactionHash?: unknown
    userAddress?: unknown
  }
  if (
    transactionFields.expiresAt !== undefined ||
    transactionFields.submissionId !== undefined ||
    transactionFields.transaction !== undefined ||
    transactionFields.transactionHash !== undefined ||
    transactionFields.userAddress !== undefined
  )
    throw new InvalidOperationError({
      reason: 'key authorization operations cannot contain transaction fields',
    })
  if (operation.status !== 'pending' && operation.status !== 'success')
    throw new InvalidOperationError({
      reason: 'invalid key authorization status',
    })
  if (
    operation.status === 'success' &&
    (operation.weight < operation.threshold || operation.signatureCount === 0)
  )
    throw new InvalidOperationError({
      reason: 'successful key authorizations must have quorum',
    })
  if (operation.status === 'pending' && operation.weight >= operation.threshold)
    throw new InvalidOperationError({
      reason: 'pending key authorizations cannot have quorum',
    })
  if (typeof operation.keyAuthorization !== 'string')
    throw new InvalidOperationError({ reason: 'keyAuthorization is invalid' })
  const authorization = KeyAuthorization_.deserialize(
    operation.keyAuthorization,
  )
  if (
    !authorization.account ||
    authorization.account.toLowerCase() !== operation.account.toLowerCase()
  )
    throw new InvalidOperationError({
      reason: 'key authorization account does not match the operation account',
    })
  const signature = authorization.signature
  if (operation.status === 'pending' && signature)
    throw new InvalidOperationError({
      reason: 'pending key authorizations must be unsigned',
    })
  if (operation.status === 'success') {
    if (signature?.type !== 'configurable')
      throw new InvalidOperationError({
        reason:
          'successful key authorizations require a configurable account signature',
      })
    if (signature.account.toLowerCase() !== operation.account.toLowerCase())
      throw new InvalidOperationError({
        reason: 'key authorization signature account does not match',
      })
    if (signature.signatures.length !== operation.signatureCount)
      throw new InvalidOperationError({
        reason: 'key authorization signatureCount does not match its signature',
      })
    assertSelectedApprovals(operation, signature.signatures, authorization)
    if (!sameConfig(signature.config, config))
      throw new InvalidOperationError({
        reason: 'key authorization config does not match',
      })
  }
  assertOperationHash(
    operation,
    KeyAuthorization_.getSignPayload(authorization),
  )
  if (
    KeyAuthorization_.serialize(authorization).toLowerCase() !==
    operation.keyAuthorization.toLowerCase()
  )
    throw new InvalidOperationError({
      reason: 'keyAuthorization is not canonically serialized',
    })
}

/**
 * Validates a retained signature in the root owner's approval context.
 *
 * @internal
 */
function assertApproval(
  account: Address.Address,
  serialized: SignatureEnvelope.Serialized,
  config: AccountConfig.Config,
): SignatureEnvelope.Primitive {
  const approval = SignatureEnvelope.deserialize(serialized)
  if (approval.type === 'keychain' || approval.type === 'configurable')
    throw new InvalidOperationError({
      reason: 'only primitive owner approvals are allowed',
    })
  SignatureEnvelope.assert({
    account,
    config,
    signatures: [approval],
    type: 'configurable',
  })
  if (
    SignatureEnvelope.serialize(approval).toLowerCase() !==
    serialized.toLowerCase()
  )
    throw new InvalidOperationError({ reason: 'approval is not canonical' })
  return approval
}

/**
 * Checks that selected transaction approvals are retained by the operation.
 *
 * @internal
 */
function assertRetainedApprovals(
  operation: TransactionOperation,
  selected: readonly SignatureEnvelope.SignatureEnvelope[],
): void {
  const retained = operation.approvals.map((approval) =>
    SignatureEnvelope.deserialize(approval),
  )
  for (const approval of selected) {
    const index = retained.findIndex(
      (candidate) =>
        SignatureEnvelope.serialize(candidate).toLowerCase() ===
        SignatureEnvelope.serialize(approval).toLowerCase(),
    )
    if (index === -1)
      throw new InvalidOperationError({
        reason: 'transaction signature is not a retained approval',
      })
    retained.splice(index, 1)
  }
}

/**
 * Checks that a successful key authorization uses retained approvals in canonical order.
 *
 * @internal
 */
function assertSelectedApprovals(
  operation: KeyAuthorizationOperation,
  selected: readonly SignatureEnvelope.SignatureEnvelope[],
  authorization: KeyAuthorization_.KeyAuthorization,
): void {
  const retained = operation.approvals.map((approval) =>
    SignatureEnvelope.deserialize(approval),
  )
  for (const approval of selected) {
    const index = retained.findIndex(
      (candidate) =>
        SignatureEnvelope.serialize(candidate).toLowerCase() ===
        SignatureEnvelope.serialize(approval).toLowerCase(),
    )
    if (index === -1)
      throw new InvalidOperationError({
        reason: 'key authorization signature is not a retained approval',
      })
    retained.splice(index, 1)
  }

  const digest = AccountConfig.getSignPayload({
    account: operation.account,
    config: operation.config,
    payload: KeyAuthorization_.getSignPayload(authorization),
  })
  const addresses = selected.map((signature) =>
    SignatureEnvelope.extractAddress({ payload: digest, signature }),
  )
  for (let index = 1; index < addresses.length; index++) {
    const previous = Hex.toBigInt(addresses[index - 1]!)
    const current = Hex.toBigInt(addresses[index]!)
    if (previous === current)
      throw new InvalidOperationError({
        reason: 'key authorization contains duplicate owner approvals',
      })
    if (previous > current)
      throw new InvalidOperationError({
        reason: 'key authorization approvals are not canonically ordered',
      })
  }
}

/**
 * Checks whether exactly `signatureCount` retained owners can produce `weight`.
 *
 * @internal
 */
function isWeightReachable(
  weights: readonly number[],
  signatureCount: number,
  weight: number,
): boolean {
  const reachable = Array.from(
    { length: signatureCount + 1 },
    () => new Set<number>(),
  )
  reachable[0]!.add(0)
  for (const ownerWeight of weights)
    for (let count = signatureCount; count > 0; count--)
      for (const current of reachable[count - 1]!)
        reachable[count]!.add(current + ownerWeight)
  return reachable[signatureCount]!.has(weight)
}

/**
 * Validates the deterministic operation hash.
 *
 * @internal
 */
function assertOperationHash(operation: Operation, payload: Hex.Hex): void {
  const hash = AccountConfig.getSignPayload({
    account: operation.account,
    config: operation.config,
    payload,
  })
  if (hash.toLowerCase() !== operation.hash.toLowerCase())
    throw new InvalidOperationError({
      reason: 'hash does not match the operation payload',
    })
}

/**
 * Validates a nonnegative safe integer field.
 *
 * @internal
 */
function assertInteger(value: unknown, field: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new InvalidOperationError({
      reason: `${field} must be a nonnegative safe integer`,
    })
}

/**
 * Compares normalized account configurations.
 *
 * @internal
 */
function sameConfig(a: AccountConfig.Config, b: AccountConfig.Config): boolean {
  const configA = AccountConfig.from(a)
  const configB = AccountConfig.from(b)
  return (
    Hex.isEqual(
      configA.salt ?? AccountConfig.zeroSalt,
      configB.salt ?? AccountConfig.zeroSalt,
    ) &&
    configA.threshold === configB.threshold &&
    configA.version === configB.version &&
    configA.owners.length === configB.owners.length &&
    configA.owners.every((owner, index) => {
      const other = configB.owners[index]!
      return (
        Address.isEqual(owner.owner, other.owner) &&
        owner.weight === other.weight
      )
    })
  )
}

/** Thrown when an account operation owner approval is invalid. */
export class InvalidApprovalError extends Errors.BaseError<Error | undefined> {
  override readonly name = 'AccountOperation.InvalidApprovalError'

  /**
   * Creates an invalid operation approval error.
   *
   * @example
   * ```ts twoslash
   * import { AccountOperation } from 'ox/tempo'
   *
   * throw new AccountOperation.InvalidApprovalError({
   *   reason: 'signature is from a non-owner',
   * })
   * ```
   *
   * @param options - Error options.
   */
  constructor(options: InvalidApprovalError.Options = {}) {
    super(
      options.reason
        ? `Invalid operation approval: ${options.reason}.`
        : 'Invalid operation approval.',
      { cause: options.cause as Error | undefined },
    )
  }
}

export declare namespace InvalidApprovalError {
  /** Error construction options. */
  export type Options = {
    /** Underlying error. */
    cause?: unknown | undefined
    /** Validation failure. */
    reason?: string | undefined
  }
}

/** Thrown when an account operation is malformed or internally inconsistent. */
export class InvalidOperationError extends Errors.BaseError<Error | undefined> {
  override readonly name = 'AccountOperation.InvalidOperationError'

  /**
   * Creates an invalid account operation error.
   *
   * @example
   * ```ts twoslash
   * import { AccountOperation } from 'ox/tempo'
   *
   * throw new AccountOperation.InvalidOperationError({
   *   reason: 'hash does not match the operation payload',
   * })
   * ```
   *
   * @param options - Error options.
   */
  constructor(options: InvalidOperationError.Options = {}) {
    super(
      options.reason
        ? `Invalid account operation: ${options.reason}.`
        : 'Invalid account operation.',
      { cause: options.cause as Error | undefined },
    )
  }
}

export declare namespace InvalidOperationError {
  /** Error construction options. */
  export type Options = {
    /** Underlying error. */
    cause?: unknown | undefined
    /** Validation failure. */
    reason?: string | undefined
  }
}
