import * as Address from './Address.js'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as Quantity from './internal/quantity.js'

const zero = `0x${'00'.repeat(32)}` as Hex.Hex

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
   * Approval scope and atomic batching bits, or the committed proof bit of a proof frame.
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

/** Frame execution modes. */
export const modes = { default: 0, proof: 3, sender: 2, verify: 1 } as const

/** A numeric or named frame execution mode. */
export type Mode = number | keyof typeof modes

/** Approval, atomic batching, and committed proof flags. */
export const flags = {
  approveExecution: 2,
  approveExecutionAndPayment: 3,
  approvePayment: 1,
  atomicBatch: 4,
  commitProof: 8,
  none: 0,
} as const

/** Numeric frame flag bits, or a named flag value. */
export type Flags = number | keyof typeof flags

/** Claim-only protocol verifier addresses. Provisional devnet assignments. */
export const verifiers = {
  leanSphincs: '0x00000000000000000000000000000000000081a3',
  p256: '0x00000000000000000000000000000000000081a2',
  secp256k1: '0x00000000000000000000000000000000000081a1',
} as const

/** A protocol verifier name. */
export type Verifier = keyof typeof verifiers

/**
 * Execution gas a proof frame needs to evaluate each protocol verifier: the warm
 * access charge for the verifier plus its verification cost.
 */
export const verifierGas = {
  leanSphincs: 13_300n,
  p256: 7_000n,
  secp256k1: 3_100n,
} as const satisfies Record<Verifier, bigint>

/** Proof byte length of each protocol verifier. */
export const verifierProofSize = {
  leanSphincs: 7740,
  p256: 128,
  secp256k1: 65,
} as const satisfies Record<Verifier, number>

/** A claim and proof carried by a proof frame. */
export type Proof = {
  /** Whether the signature hash commits to the proof's digest. Requires an explicit `message`. */
  commit: boolean
  /** The 32-byte key that authorizes `message`: a public key, or a left-padded address. */
  key: Hex.Hex
  /** The 32-byte message, or `undefined` for the transaction's signature hash. */
  message: Hex.Hex | undefined
  /** The witness the verifier checks. */
  proof: Hex.Hex
  /** The verifier address. */
  verifier: Address.Address
}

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
  if (!Number.isInteger(mode) || mode < 0 || mode > 3)
    throw new InvalidError('mode must be a supported name or 0, 1, 2, or 3.')
  const flags_ = typeof flagsValue === 'string' ? flags[flagsValue] : flagsValue
  if (!Number.isInteger(flags_) || flags_ < 0 || flags_ > 15)
    throw new InvalidError(
      'flags must be a supported name or an integer from 0 to 15.',
    )
  if (mode === modes.proof) {
    if (flags_ & ~flags.commitProof)
      throw new InvalidError('Proof frames only accept the commitProof flag.')
    if (stateGas !== 0n)
      throw new InvalidError('Proof frames cannot have a state gas budget.')
    Hex.assert(data, { strict: true })
    if (data.length < 130 || Hex.slice(data, 0, 32) === zero)
      throw new InvalidError(
        'Proof frame data must start with a non-zero 32-byte key and a 32-byte message.',
      )
    if (flags_ & flags.commitProof && Hex.slice(data, 32, 64) === zero)
      throw new InvalidError('A committed proof requires an explicit message.')
  } else if (flags_ & flags.commitProof)
    throw new InvalidError('Only proof frames can commit to their proof.')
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
 * Creates a proof frame that asserts the claim `(verifier, key, message)`.
 *
 * Proof frames lead a frame transaction and prove claims that `VERIFY` code checks
 * with `HASCLAIM`. Omit `message` to claim the transaction's signature hash. For a
 * protocol verifier, omitted `proof` becomes a zero placeholder of the verifier's
 * proof length, and omitted `executionGas` becomes {@link ox#Frame.verifierGas}.
 * The signature hash commits only to each uncommitted proof's length, so sign with
 * the placeholder and replace it with the proof afterwards.
 *
 * @example
 * ### Basic Usage
 *
 * Prove that an EOA signed the transaction's signature hash.
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.fromProof({
 *   key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   verifier: 'secp256k1'
 * })
 * ```
 *
 * @example
 * ### leanSPHINCS
 *
 * Prove a leanSPHINCS signature over the signature hash.
 *
 * ```ts twoslash
 * import { Frame, Hex } from 'ox'
 *
 * const publicKey = Hex.random(32) // a 32-byte leanSPHINCS public key
 * const frame = Frame.fromProof({
 *   key: publicKey,
 *   verifier: 'leanSphincs'
 * })
 * ```
 *
 * @param options - The claim and proof.
 * @returns The proof frame.
 */
export function fromProof(options: fromProof.Options): Frame {
  const { commit = false, key, message } = options
  const name = (Object.keys(verifiers) as Verifier[]).find(
    (name) =>
      name === options.verifier ||
      verifiers[name] === options.verifier.toLowerCase(),
  )
  const verifier = name
    ? verifiers[name]
    : (options.verifier as Address.Address)
  const proof =
    options.proof ??
    (name ? Hex.fromBytes(new Uint8Array(verifierProofSize[name])) : '0x')
  const executionGas =
    options.executionGas ?? (name ? verifierGas[name] : undefined)
  return from({
    data: Hex.concat(
      Hex.padLeft(key, 32),
      message ? Hex.padLeft(message, 32) : zero,
      proof,
    ),
    ...(executionGas === undefined ? {} : { executionGas }),
    ...(commit ? { flags: flags.commitProof } : {}),
    mode: modes.proof,
    to: verifier,
  })
}

export declare namespace fromProof {
  type Options = {
    /** Whether the signature hash commits to the proof's digest. Requires `message`. @default false */
    commit?: boolean | undefined
    /** Execution gas budget. Defaults to {@link ox#Frame.verifierGas} for protocol verifiers. */
    executionGas?: bigint | undefined
    /** The key that authorizes `message`: a 32-byte public key, or an address. */
    key: Hex.Hex
    /** The 32-byte message. Omit to claim the transaction's signature hash. */
    message?: Hex.Hex | undefined
    /** The witness. Defaults to a zero placeholder for protocol verifiers. */
    proof?: Hex.Hex | undefined
    /** A protocol verifier name, or a contract verifier address. */
    verifier: Verifier | Address.Address
  }
  type ErrorType =
    | from.ErrorType
    | Hex.concat.ErrorType
    | Hex.padLeft.ErrorType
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
 * Reads the claim and proof of a proof frame.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame } from 'ox'
 *
 * const frame = Frame.fromProof({
 *   key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   verifier: 'secp256k1'
 * })
 * const { key, verifier } = Frame.toProof(frame)
 * ```
 *
 * @param frame - The proof frame.
 * @returns The claim and proof.
 */
export function toProof(frame: Frame): Proof {
  assert(frame)
  const mode = typeof frame.mode === 'string' ? modes[frame.mode] : frame.mode
  if (mode !== modes.proof || frame.to === undefined)
    throw new InvalidError('Expected a proof frame with a verifier target.')
  const data = frame.data!
  const message = Hex.slice(data, 32, 64)
  const flags_ =
    typeof frame.flags === 'string' ? flags[frame.flags] : (frame.flags ?? 0)
  return {
    commit: (flags_ & flags.commitProof) !== 0,
    key: Hex.slice(data, 0, 32),
    message: message === zero ? undefined : message,
    proof: Hex.size(data) === 64 ? '0x' : Hex.slice(data, 64),
    verifier: frame.to,
  }
}

export declare namespace toProof {
  type ErrorType = assert.ErrorType | Hex.slice.ErrorType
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
 * const frame = Frame.from({
 *   executionGas: 50_000n,
 *   mode: 'verify'
 * })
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
