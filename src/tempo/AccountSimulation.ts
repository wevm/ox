import * as Address from '../core/Address.js'
import * as Errors from '../core/Errors.js'
import * as Hex from '../core/Hex.js'
import type { Compute } from '../core/internal/types.js'
import * as Rlp from '../core/Rlp.js'
import * as AccountConfig from './AccountConfig.js'
import type * as SignatureEnvelope from './SignatureEnvelope.js'

/** Configurable account owner approval used for RPC simulation. */
export type Approval = PrimitiveApproval

/** JSON-RPC configurable account owner approval used for RPC simulation. */
export type ApprovalRpc = Omit<PrimitiveApproval, 'keyType'> & {
  /** Signature type to model. The node names an SLH-DSA-SHAKE-128s key `slhDsa128s`. */
  keyType?:
    | Exclude<SignatureEnvelope.Type, 'slhDsa128'>
    | 'slhDsa128s'
    | undefined
}

/** Primitive owner approval used for RPC simulation. */
export type PrimitiveApproval = {
  /** Optional signature-specific gas-estimation data. */
  keyData?: Hex.Hex | undefined
  /** Signature type to model. Omission uses a maximum-size WebAuthn signature. */
  keyType?: SignatureEnvelope.Type | undefined
  /** Configured owner address. */
  owner: Address.Address
}

/** JSON-RPC representation of an account simulation spec. */
export type Rpc = Compute<{
  /** Owner approvals to model. */
  approvals: readonly ApprovalRpc[]
  /** Canonical RLP-encoded applicable configuration. */
  config: Hex.Hex
  /** Account that signs the modeled key authorization. Omitted for a direct signature. */
  signer?: Address.Address | undefined
}>

/** Account simulation spec used to construct an RPC simulation signature. */
export type Spec = Compute<{
  /** Owner approvals to model. */
  approvals: readonly Approval[]
  /** Complete applicable configuration. */
  config: AccountConfig.Config
  /** Account that signs the modeled key authorization. Omitted for a direct signature. */
  signer?: Address.Address | undefined
}>

/**
 * Converts a JSON-RPC account simulation spec to its domain representation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountSimulation } from 'ox/tempo'
 *
 * const spec = AccountSimulation.fromRpc(specRpc)
 * ```
 *
 * @param spec - JSON-RPC account simulation spec.
 * @returns The account simulation spec with decoded configurations.
 */
export function fromRpc(spec: Rpc): Spec {
  const { approvals, config, signer } = spec
  assertApprovals(approvals)
  if (signer !== undefined) Address.assert(signer)
  return {
    approvals: approvals.map(({ keyData, keyType, owner }) => ({
      ...(keyData !== undefined ? { keyData } : {}),
      ...(keyType !== undefined
        ? { keyType: keyType === 'slhDsa128s' ? 'slhDsa128' : keyType }
        : {}),
      owner,
    })),
    config: deserializeConfig(config),
    ...(signer !== undefined ? { signer } : {}),
  }
}

export declare namespace fromRpc {
  /** Error type for `fromRpc`. */
  export type ErrorType =
    | Address.assert.ErrorType
    | Hex.isEqual.ErrorType
    | InvalidSimulationError
    | AccountConfig.assert.ErrorType
    | Rlp.fromHex.ErrorType
    | Rlp.toHex.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an account simulation spec to its JSON-RPC representation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { AccountSimulation } from 'ox/tempo'
 *
 * const specRpc = AccountSimulation.toRpc(spec)
 * ```
 *
 * @param spec - Account simulation spec.
 * @returns The JSON-RPC account simulation spec with encoded configurations.
 */
export function toRpc(spec: Spec): Rpc {
  const { approvals, config, signer } = spec
  assertApprovals(approvals)
  if (signer !== undefined) Address.assert(signer)
  return {
    approvals: approvals.map(({ keyData, keyType, owner }) => ({
      ...(keyData !== undefined ? { keyData: shimKeyData(keyData) } : {}),
      ...(keyType !== undefined
        ? { keyType: keyType === 'slhDsa128' ? 'slhDsa128s' : keyType }
        : {}),
      owner,
    })),
    config: serializeConfig(config),
    ...(signer !== undefined ? { signer } : {}),
  }
}

export declare namespace toRpc {
  /** Error type for `toRpc`. */
  export type ErrorType =
    | Address.assert.ErrorType
    | Hex.fromNumber.ErrorType
    | InvalidSimulationError
    | AccountConfig.assert.ErrorType
    | Rlp.fromHex.ErrorType
    | Errors.GlobalErrorType
}

/** @internal */
function assertApprovals(approvals: readonly unknown[]) {
  if (
    approvals.some(
      (approval) =>
        typeof approval !== 'object' ||
        approval === null ||
        'spec' in approval ||
        'type' in approval,
    )
  )
    throw new InvalidSimulationError({
      reason: 'only untagged primitive owner approvals are allowed',
    })
  if (approvals.length > AccountConfig.maxSignatures)
    throw new InvalidSimulationError({
      reason: `approval count exceeds ${AccountConfig.maxSignatures}`,
    })
}

/** @internal */
function deserializeConfig(config: Hex.Hex): AccountConfig.Config {
  const tuple = Rlp.toHex(config)
  if (!Array.isArray(tuple) || tuple.length !== 4)
    throw new InvalidSimulationError({ reason: 'invalid config encoding' })
  const [salt, version, threshold, owners] = tuple
  if (
    Array.isArray(salt) ||
    Hex.size(salt) !== 32 ||
    Array.isArray(version) ||
    Hex.size(version) > 8 ||
    (version !== '0x' && Hex.slice(version, 0, 1) === '0x00') ||
    Array.isArray(threshold) ||
    Hex.size(threshold) > 1 ||
    !Array.isArray(owners) ||
    owners.some(
      (owner) =>
        !Array.isArray(owner) ||
        owner.length !== 2 ||
        owner.some(Array.isArray) ||
        !Address.validate(owner[0]) ||
        Hex.size(owner[1] as Hex.Hex) > 1,
    )
  )
    throw new InvalidSimulationError({ reason: 'invalid config encoding' })
  const value = AccountConfig.fromTuple(tuple as unknown as AccountConfig.Tuple)
  AccountConfig.assert(value)
  if (!Hex.isEqual(config, serializeConfig(value)))
    throw new InvalidSimulationError({ reason: 'noncanonical config encoding' })
  return value
}

/** @internal */
function serializeConfig(config: AccountConfig.Input): Hex.Hex {
  return Rlp.fromHex(AccountConfig.toTuple(config))
}

/**
 * Shims key data into the 1-, 2-, or 4-byte length hint accepted by Tempo's
 * gas estimator. Other sizes are replaced by a 2-byte hint of their length.
 * @internal
 */
function shimKeyData(data: Hex.Hex): Hex.Hex {
  const size = Hex.size(data)
  if (size === 1 || size === 2 || size === 4) return data
  return Hex.fromNumber(size, { size: 2 })
}

/** Thrown when an account simulation spec is invalid. */
export class InvalidSimulationError extends Errors.BaseError {
  override readonly name = 'AccountSimulation.InvalidSimulationError'
  constructor(options: InvalidSimulationError.Options) {
    super(`Invalid account simulation: ${options.reason}.`)
  }
}

export declare namespace InvalidSimulationError {
  /** Error construction options. */
  export type Options = {
    /** Validation failure. */
    reason: string
  }
}
