import * as Address from './Address.js'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as Quantity from './internal/quantity.js'

/** An EIP-8141 call frame. */
export type Frame<bigintType = bigint> = {
  /**
   * Frame calldata.
   * @default '0x'
   */
  data?: Hex.Hex | undefined
  /**
   * Execution gas budget.
   * @default 0n
   */
  executionGas?: bigintType | undefined
  /**
   * Approval scope and atomic batching bits.
   * @default 0
   */
  flags?: Flags | undefined
  /**
   * Execution context: default, verify, sender, or proof.
   * @default 0
   */
  mode?: Mode | undefined
  /**
   * State gas budget.
   * @default 0n
   */
  stateGas?: bigintType | undefined
  /** Target address. Omit to target the transaction sender. */
  to?: Address.Address | undefined
  /**
   * Value transferred by a sender frame, in wei.
   * @default 0n
   */
  value?: bigintType | undefined
}

/** JSON-RPC representation of a frame. */
export type Rpc = {
  /** Frame calldata. */
  data: Hex.Hex
  /** Execution gas budget. */
  executionGas: Hex.Hex
  /** Approval scope and batching bits. */
  flags: Hex.Hex
  /** Execution mode. */
  mode: Hex.Hex
  /** State gas budget. */
  stateGas: Hex.Hex
  /** Target address; absent for the transaction sender. */
  target?: Address.Address | null | undefined
  /** Value transferred in wei. */
  value: Hex.Hex
}

/** Frame execution modes. `proof` is the EIP-8504 proof frame. */
export const modes = { default: 0, proof: 4, sender: 2, verify: 1 } as const

/** Execution gas each dependency of a proof frame consumes (EIP-8504). */
export const proofDependencyGas = 3_000n

/** Scheme byte of a leanSPHINCS dependency (EIP-8504). */
export const leanSphincsScheme = 0x10

/** A numeric or named frame execution mode. */
export type Mode = number | keyof typeof modes

/** Approval and atomic batching flags. */
export const flags = {
  approveExecution: 2,
  approveExecutionAndPayment: 3,
  approvePayment: 1,
  atomicBatch: 4,
  none: 0,
} as const

/** Numeric approval and batching bits, or a named flag value. */
export type Flags = number | keyof typeof flags

/** RLP-ready frame tuple. Empty target bytes refer to the transaction sender. */
export type Tuple = readonly [
  mode: Hex.Hex,
  flags: Hex.Hex,
  target: Hex.Hex,
  limits: readonly [execution: Hex.Hex, state: Hex.Hex],
  value: Hex.Hex,
  data: Hex.Hex,
]

/**
 * Asserts that a {@link ox#Frame.Frame} satisfies frame-local constraints.
 *
 * Sender-dependent approval, batch adjacency, expiry, and transaction-wide gas
 * constraints require the enclosing transaction.
 *
 * @example
 * ### Basic Usage
 *
 * Check a verification frame before including it in a transaction.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * Frame.assert({
 *   executionGas: 50_000n,
 *   flags: 'approveExecutionAndPayment',
 *   mode: 'verify'
 * })
 * ```
 *
 * @param frame - The frame to assert.
 */
export function assert(frame: Frame): void {
  const {
    data = '0x',
    executionGas = 0n,
    flags: flagsValue = 0,
    mode: modeValue = 0,
    stateGas = 0n,
    value = 0n,
  } = frame
  const mode = typeof modeValue === 'string' ? modes[modeValue] : modeValue
  if (!Number.isInteger(mode) || mode < 0 || (mode > 2 && mode !== 4))
    throw new InvalidError('mode must be a supported name or 0, 1, 2, or 4.')
  const flags_ = typeof flagsValue === 'string' ? flags[flagsValue] : flagsValue
  if (!Number.isInteger(flags_) || flags_ < 0 || flags_ > 7)
    throw new InvalidError(
      'flags must be a supported name or an integer from 0 to 7.',
    )
  if (flags_ & flags.atomicBatch) {
    if (mode === modes.verify)
      throw new InvalidError('VERIFY frames cannot belong to an atomic batch.')
    if (flags_ & flags.approveExecutionAndPayment)
      throw new InvalidError(
        'Atomic batch frames cannot approve execution or payment.',
      )
  }
  if (frame.to !== undefined) Address.assert(frame.to, { strict: false })
  for (const [field, limit] of [
    ['executionGas', executionGas],
    ['stateGas', stateGas],
  ] as const)
    if (typeof limit !== 'bigint' || limit < 0n || limit >= 2n ** 64n)
      throw new InvalidError(`${field} must be an unsigned 64-bit integer.`)
  if (executionGas + stateGas >= 2n ** 64n)
    throw new InvalidError('Combined frame gas must be less than 2^64.')
  if (typeof value !== 'bigint' || value < 0n || value >= 2n ** 256n)
    throw new InvalidError('value must be an unsigned 256-bit integer.')
  if (mode !== modes.sender && value !== 0n)
    throw new InvalidError('Only SENDER frames can transfer value.')
  Hex.assert(data, { strict: true })
  if (data.length % 2 !== 0)
    throw new InvalidError('data must contain whole bytes.')
  if (mode === modes.proof) {
    const size = Hex.size(data)
    const count = size / 96
    if (!Number.isInteger(count) || count < 1 || count > 256)
      throw new InvalidError(
        'Proof frame data must contain 1 to 256 dependencies of 96 bytes.',
      )
    for (let index = 0; index < count; index++)
      if (
        Hex.slice(data, index * 96, index * 96 + 32).toLowerCase() !==
        Hex.fromNumber(leanSphincsScheme, { size: 32 })
      )
        throw new InvalidError(
          'Proof frame dependencies must use the leanSPHINCS scheme (0x10).',
        )
    if (frame.to !== undefined || flags_ !== 0)
      throw new InvalidError('Proof frames cannot have a target or flags.')
    if (executionGas !== BigInt(count) * proofDependencyGas || stateGas !== 0n)
      throw new InvalidError(
        'Proof frames must budget 3000 execution gas per dependency and no state gas.',
      )
  }
}

export declare namespace assert {
  type ErrorType =
    | InvalidError
    | Address.assert.ErrorType
    | Hex.assert.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Coerces a frame object into a {@link ox#Frame.Frame}.
 *
 * Validates the frame and returns a copy, preserving literal types and the supplied
 * numeric or named mode and flags. Omitted fields stay omitted;
 * {@link ox#Frame.(toTuple:function)} supplies their defaults when encoding.
 *
 * @example
 * ### Basic Usage
 *
 * Construct a verification frame that approves execution and payment.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.from({
 *   executionGas: 50_000n,
 *   flags: 'approveExecutionAndPayment',
 *   mode: 'verify'
 * })
 * ```
 *
 * @param frame - The frame object to convert.
 * @returns The validated frame.
 */
export function from<const frame extends Frame>(frame: frame | Frame): frame {
  assert(frame)
  return { ...frame } as frame
}

export declare namespace from {
  type ErrorType = assert.ErrorType
}

/**
 * Creates an EIP-8504 proof frame that declares leanSPHINCS dependencies.
 *
 * Each dependency states that `payload` is signed under the 32-byte `publicKey`.
 * An omitted `payload` stands for the signing hash of the enclosing transaction.
 * The frame budgets 3,000 execution gas per dependency and no state gas; its
 * signatures travel beside the transaction as witnesses.
 *
 * @example
 * ### Basic Usage
 *
 * Declare a signature of the transaction's signing hash under one key.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.fromDependencies([
 *   { publicKey: '0x94432d993a41e34326a119a6694f1700689dd0c5434a4cfec0da0cc01501e5ca' }
 * ])
 * ```
 *
 * @param dependencies - The keys, and optionally explicit 32-byte payloads, to declare.
 * @returns The proof frame.
 */
export function fromDependencies(
  dependencies: readonly fromDependencies.Dependency[],
): Frame {
  const data = Hex.concat(
    ...dependencies.flatMap((dependency) => {
      const { payload = Hex.fromNumber(0, { size: 32 }), publicKey } =
        dependency
      if (Hex.size(payload) !== 32 || Hex.size(publicKey) !== 32)
        throw new InvalidError(
          'Dependency payloads and public keys must contain 32 bytes.',
        )
      return [
        Hex.fromNumber(leanSphincsScheme, { size: 32 }),
        payload,
        publicKey,
      ]
    }),
  )
  return from({
    data,
    executionGas: BigInt(dependencies.length) * proofDependencyGas,
    mode: 'proof',
    stateGas: 0n,
  })
}

export declare namespace fromDependencies {
  type Dependency = {
    /**
     * The signed 32-byte message.
     * @default the signing hash of the enclosing transaction
     */
    payload?: Hex.Hex | undefined
    /** The 32-byte leanSPHINCS public key. */
    publicKey: Hex.Hex
  }
  type ErrorType =
    | InvalidError
    | from.ErrorType
    | Hex.concat.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an RPC frame to a frame.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.fromRpc({
 *   data: '0x',
 *   executionGas: '0xc350',
 *   flags: '0x3',
 *   mode: '0x1',
 *   stateGas: '0x0',
 *   value: '0x0'
 * })
 * ```
 *
 * @param frame - The value to convert.
 * @returns The converted value.
 */
export function fromRpc(frame: Rpc): Frame {
  return from({
    data: frame.data,
    executionGas: Hex.toBigInt(frame.executionGas),
    flags: Hex.toNumber(frame.flags),
    mode: Hex.toNumber(frame.mode),
    stateGas: Hex.toBigInt(frame.stateGas),
    ...(frame.target == null ? {} : { to: frame.target }),
    value: Hex.toBigInt(frame.value),
  })
}

export declare namespace fromRpc {
  type ErrorType =
    | from.ErrorType
    | Hex.toBigInt.ErrorType
    | Hex.toNumber.ErrorType
}

/**
 * Converts a frame to its JSON-RPC representation.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.from({ executionGas: 50_000n, mode: 'verify' })
 * const rpc = Frame.toRpc(frame)
 * ```
 *
 * @param frame - The value to convert.
 * @returns The converted value.
 */
export function toRpc(frame: toRpc.Input): Rpc {
  const { flags: flags_ = 0, mode = 0 } = frame
  return {
    data: frame.data ?? '0x',
    executionGas: Quantity.fromNumberish(frame.executionGas ?? 0n),
    flags: Hex.fromNumber(typeof flags_ === 'string' ? flags[flags_] : flags_),
    mode: Hex.fromNumber(typeof mode === 'string' ? modes[mode] : mode),
    stateGas: Quantity.fromNumberish(frame.stateGas ?? 0n),
    ...(frame.to === undefined ? {} : { target: frame.to }),
    value: Quantity.fromNumberish(frame.value ?? 0n),
  }
}

export declare namespace toRpc {
  type Input = Frame<Hex.Hex | bigint | number>
  type ErrorType = Hex.fromNumber.ErrorType | Errors.GlobalErrorType
}

/**
 * Converts a {@link ox#Frame.Tuple} to a {@link ox#Frame.Frame}.
 *
 * Returns numeric mode and flags. An empty target becomes an omitted `to`.
 * Integer fields must use minimal whole-byte encodings, with empty bytes for zero.
 *
 * @example
 * ### Basic Usage
 *
 * Decode a frame tuple with separate execution and state gas limits.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.fromTuple([
 *   '0x01',
 *   '0x03',
 *   '0x',
 *   ['0xc350', '0x'],
 *   '0x',
 *   '0x'
 * ])
 * // @log: {
 * // @log:   data: '0x',
 * // @log:   executionGas: 50000n,
 * // @log:   flags: 3,
 * // @log:   mode: 1,
 * // @log:   stateGas: 0n,
 * // @log:   value: 0n
 * // @log: }
 * ```
 *
 * @param tuple - The frame tuple to convert.
 * @returns The decoded frame.
 */
export function fromTuple(tuple: Tuple): Frame {
  if (
    !Array.isArray(tuple) ||
    tuple.length !== 6 ||
    !Array.isArray(tuple[3]) ||
    tuple[3].length !== 2
  )
    throw new InvalidError(
      'Expected [mode, flags, target, [execution, state], value, data].',
    )
  const [mode, flags, target, [execution, state], value, data] = tuple
  Hex.assert(target, { strict: true })
  Hex.assert(data, { strict: true })
  const quantities = [mode, flags, execution, state, value]
  for (const quantity of quantities) {
    Hex.assert(quantity, { strict: true })
    if (quantity.length % 2 !== 0 || quantity.startsWith('0x00'))
      throw new InvalidError(
        'Integers must use minimal whole-byte encodings, with empty bytes for zero.',
      )
  }
  const frame = {
    ...(target === '0x' ? {} : { to: target }),
    data,
    executionGas: execution === '0x' ? 0n : Hex.toBigInt(execution),
    flags: flags === '0x' ? 0 : Hex.toNumber(flags),
    mode: mode === '0x' ? 0 : Hex.toNumber(mode),
    stateGas: state === '0x' ? 0n : Hex.toBigInt(state),
    value: value === '0x' ? 0n : Hex.toBigInt(value),
  }
  assert(frame)
  return frame
}

export declare namespace fromTuple {
  type ErrorType =
    | assert.ErrorType
    | Hex.toNumber.ErrorType
    | Hex.toBigInt.ErrorType
}

/**
 * Converts a {@link ox#Frame.Frame} to its RLP-ready {@link ox#Frame.Tuple}.
 *
 * Named mode and flags are encoded as integers. An omitted target and zero integer
 * fields are encoded as empty bytes. Omitted mode and flags default to zero;
 * omitted gas limits and value default to `0n`, and data defaults to `'0x'`.
 *
 * @example
 * ### Basic Usage
 *
 * Encode a verification frame in the field order required by EIP-8141.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const tuple = Frame.toTuple({
 *   executionGas: 50_000n,
 *   flags: 'approveExecutionAndPayment',
 *   mode: 'verify'
 * })
 * // @log: ['0x01', '0x03', '0x', ['0xc350', '0x'], '0x', '0x']
 * ```
 *
 * @param frame - The frame to convert.
 * @returns The encoded frame tuple.
 */
export function toTuple(frame: Frame): Tuple {
  assert(frame)
  const mode =
    typeof frame.mode === 'string' ? modes[frame.mode] : (frame.mode ?? 0)
  const flags_ =
    typeof frame.flags === 'string' ? flags[frame.flags] : (frame.flags ?? 0)
  return [
    mode ? Hex.fromBytes(Bytes.fromNumber(mode)) : '0x',
    flags_ ? Hex.fromBytes(Bytes.fromNumber(flags_)) : '0x',
    frame.to ?? '0x',
    [
      frame.executionGas
        ? Hex.fromBytes(Bytes.fromNumber(frame.executionGas))
        : '0x',
      frame.stateGas ? Hex.fromBytes(Bytes.fromNumber(frame.stateGas)) : '0x',
    ],
    frame.value ? Hex.fromBytes(Bytes.fromNumber(frame.value)) : '0x',
    frame.data ?? '0x',
  ]
}

export declare namespace toTuple {
  type ErrorType =
    | assert.ErrorType
    | Bytes.fromNumber.ErrorType
    | Hex.fromBytes.ErrorType
}

/**
 * Returns whether a {@link ox#Frame.Frame} satisfies frame-local constraints.
 *
 * Performs the same checks as {@link ox#Frame.(assert:function)}, returning `false`
 * instead of throwing when the frame is invalid.
 *
 * @example
 * ### Basic Usage
 *
 * Check whether a frame is structurally valid.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const valid = Frame.validate({
 *   executionGas: 50_000n,
 *   flags: 'approveExecutionAndPayment',
 *   mode: 'verify'
 * })
 * // @log: true
 * ```
 *
 * @param frame - The frame to validate.
 * @returns Whether the frame satisfies frame-local constraints.
 */
export function validate(frame: Frame): boolean {
  try {
    assert(frame)
    return true
  } catch {
    return false
  }
}

export declare namespace validate {
  type ErrorType = Errors.GlobalErrorType
}

/** Thrown when an EIP-8141 frame is structurally invalid. */
export class InvalidError extends Errors.BaseError {
  override readonly name = 'Frame.InvalidError'

  constructor(details: string) {
    super('Invalid frame.', { details })
  }
}
