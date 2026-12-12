import * as Address from './Address.js'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Frame from './Frame.js'
import * as Hex from './Hex.js'
import type { PartialBy } from './internal/types.js'

const zero = `0x${'00'.repeat(32)}` as Hex.Hex

/**
 * An EIP-8141 proof: a claim `(verifier, key, message)` and the witness that proves it.
 *
 * A transaction encodes each proof as a leading proof frame, which `VERIFY` code
 * checks with `HASCLAIM`.
 */
export type FrameProof<bigintType = bigint> = {
  /**
   * Execution gas budget for the verifier.
   * @default 0n
   */
  executionGas?: bigintType | undefined
  /** The 32-byte key that authorizes `message`: a left-padded address, or a public key hash. */
  key: Hex.Hex
  /** The 32-byte message. Omit to claim the transaction's signature hash. */
  message?: Hex.Hex | undefined
  /** The witness the verifier checks. */
  proof: Hex.Hex
  /** The verifier address. */
  verifier: Address.Address
}

/** Execution mode of a proof frame. */
export const mode = 3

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
  leanSphincs: 21_300n,
  p256: 7_000n,
  secp256k1: 3_100n,
} as const satisfies Record<Verifier, bigint>

/**
 * Proof byte length of each protocol verifier. A leanSPHINCS proof is the
 * 36-byte public key followed by the 5646-byte signature.
 */
export const verifierProofSize = {
  leanSphincs: 5682,
  p256: 128,
  secp256k1: 65,
} as const satisfies Record<Verifier, number>

/**
 * Asserts that a {@link ox#FrameProof.FrameProof} is structurally valid.
 *
 * Does not check the witness against its verifier.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * FrameProof.assert({
 *   key: `0x${'11'.repeat(32)}`,
 *   proof: '0x',
 *   verifier: '0x1111111111111111111111111111111111111111'
 * })
 * ```
 *
 * @param proof - The proof to assert.
 */
export function assert(proof: FrameProof): void {
  const { executionGas = 0n, key, message } = proof
  Address.assert(proof.verifier, { strict: false })
  Hex.assert(key, { strict: true })
  if (Hex.size(key) !== 32 || key === zero)
    throw new InvalidError('key must be a non-zero 32-byte value.')
  if (message !== undefined) {
    Hex.assert(message, { strict: true })
    if (Hex.size(message) !== 32 || message === zero)
      throw new InvalidError(
        'message must be a non-zero 32-byte value; omit it to claim the signature hash.',
      )
  }
  if (
    typeof executionGas !== 'bigint' ||
    executionGas < 0n ||
    executionGas >= 2n ** 64n
  )
    throw new InvalidError('executionGas must be an unsigned 64-bit integer.')
  Hex.assert(proof.proof, { strict: true })
  if (proof.proof.length % 2 !== 0)
    throw new InvalidError('proof must contain whole bytes.')
}

export declare namespace assert {
  type ErrorType =
    | InvalidError
    | Address.assert.ErrorType
    | Hex.assert.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Creates a {@link ox#FrameProof.FrameProof}.
 *
 * Omit `message` to claim the transaction's signature hash. For a protocol
 * verifier, omitted `proof` becomes a zero placeholder of the verifier's proof
 * length, and omitted `executionGas` becomes {@link ox#FrameProof.verifierGas}.
 * The signature hash commits only to each proof's length, so sign with
 * the placeholder and replace `proof` afterwards.
 *
 * @example
 * ### Basic Usage
 *
 * Prove that an EOA signed the transaction's signature hash.
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const proof = FrameProof.from({
 *   key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   verifier: 'secp256k1'
 * })
 * ```
 *
 * @example
 * ### leanSPHINCS
 *
 * Prove a leanSPHINCS signature over the signature hash. The key is the
 * Keccak-256 hash of the 36-byte public key, and the proof is the public key
 * followed by the signature of the 32-byte message and four zero bytes.
 *
 * ```ts twoslash
 * import {
 *   FrameProof,
 *   Hash,
 *   Hex,
 *   LeanSphincs,
 *   TxEnvelopeEip8141
 * } from 'ox'
 *
 * const { privateKey, publicKey } =
 *   LeanSphincs.createKeyPair()
 * const key = Hash.keccak256(publicKey)
 *
 * // Sign over the placeholder proof of `FrameProof.from`.
 * const unsigned = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [{ executionGas: 50_000n }],
 *   proofs: [
 *     FrameProof.from({ key, verifier: 'leanSphincs' })
 *   ],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * const signature = LeanSphincs.sign({
 *   payload: Hex.concat(
 *     TxEnvelopeEip8141.getSignPayload(unsigned),
 *     '0x00000000'
 *   ),
 *   privateKey
 * })
 * const proof = FrameProof.from({
 *   key,
 *   proof: Hex.concat(publicKey, signature),
 *   verifier: 'leanSphincs'
 * })
 * ```
 *
 * @param options - The claim and proof.
 * @returns The proof.
 */
export function from(options: from.Options): FrameProof {
  const { message } = options
  const name = (Object.keys(verifiers) as Verifier[]).find(
    (name) =>
      name === options.verifier ||
      verifiers[name] === options.verifier.toLowerCase(),
  )
  const executionGas =
    options.executionGas ?? (name ? verifierGas[name] : undefined)
  const proof: FrameProof = {
    ...(executionGas === undefined ? {} : { executionGas }),
    key: Hex.padLeft(options.key, 32),
    ...(message === undefined ? {} : { message: Hex.padLeft(message, 32) }),
    proof:
      options.proof ??
      (name ? Hex.fromBytes(new Uint8Array(verifierProofSize[name])) : '0x'),
    verifier: name ? verifiers[name] : (options.verifier as Address.Address),
  }
  assert(proof)
  return proof
}

export declare namespace from {
  type Options = {
    /** Execution gas budget. Defaults to {@link ox#FrameProof.verifierGas} for protocol verifiers. */
    executionGas?: bigint | undefined
    /** The key that authorizes `message`: an address or a public key hash, left-padded to 32 bytes. */
    key: Hex.Hex
    /** The message, left-padded to 32 bytes. Omit to claim the transaction's signature hash. */
    message?: Hex.Hex | undefined
    /** The witness. Defaults to a zero placeholder for protocol verifiers. */
    proof?: Hex.Hex | undefined
    /** A protocol verifier name, or a contract verifier address. */
    verifier: Verifier | Address.Address
  }
  type ErrorType =
    | assert.ErrorType
    | Hex.padLeft.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts the JSON-RPC proof frame of a proof to a {@link ox#FrameProof.FrameProof}.
 *
 * An omitted execution gas budget stays omitted, as in a transaction request.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const proof = FrameProof.fromRpc(
 *   FrameProof.toRpc(
 *     FrameProof.from({
 *       key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *       verifier: 'secp256k1'
 *     })
 *   )
 * )
 * ```
 *
 * @param frame - The JSON-RPC proof frame.
 * @returns The proof.
 */
export function fromRpc(frame: fromRpc.Input): FrameProof {
  if (Hex.toNumber(frame.mode) !== mode)
    throw new InvalidError('Expected a proof frame (mode 3).')
  return decode({
    data: frame.data ?? '0x',
    ...(frame.executionGas === undefined
      ? {}
      : { executionGas: Hex.toBigInt(frame.executionGas) }),
    flags: frame.flags === undefined ? 0 : Hex.toNumber(frame.flags),
    stateGas: frame.stateGas === undefined ? 0n : Hex.toBigInt(frame.stateGas),
    target: frame.target ?? undefined,
    value: frame.value === undefined ? 0n : Hex.toBigInt(frame.value),
  })
}

export declare namespace fromRpc {
  type Input = PartialBy<
    Frame.Rpc,
    'data' | 'executionGas' | 'flags' | 'stateGas' | 'value'
  >
  type ErrorType =
    | InvalidError
    | assert.ErrorType
    | Hex.toBigInt.ErrorType
    | Hex.toNumber.ErrorType
}

/**
 * Decodes the RLP proof frame tuple of a proof to a {@link ox#FrameProof.FrameProof}.
 *
 * Integer fields must use minimal whole-byte encodings, with empty bytes for zero.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const proof = FrameProof.fromTuple(
 *   FrameProof.toTuple(
 *     FrameProof.from({
 *       key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *       verifier: 'secp256k1'
 *     })
 *   )
 * )
 * ```
 *
 * @param tuple - The proof frame tuple.
 * @returns The proof.
 */
export function fromTuple(tuple: Frame.Tuple): FrameProof {
  if (
    !Array.isArray(tuple) ||
    tuple.length !== 6 ||
    !Array.isArray(tuple[3]) ||
    tuple[3].length !== 2
  )
    throw new InvalidError(
      'Expected [mode, flags, target, [execution, state], value, data].',
    )
  const [mode_, flags, target, [execution, state], value, data] = tuple
  Hex.assert(target, { strict: true })
  const integer = (value: Hex.Hex) => {
    Hex.assert(value, { strict: true })
    if (value.length % 2 !== 0 || value.startsWith('0x00'))
      throw new InvalidError(
        'Integers must use minimal whole-byte encodings, with empty bytes for zero.',
      )
    return value === '0x' ? 0n : Hex.toBigInt(value)
  }
  if (integer(mode_) !== BigInt(mode))
    throw new InvalidError('Expected a proof frame (mode 3).')
  return decode({
    data,
    executionGas: integer(execution),
    flags: Number(integer(flags)),
    stateGas: integer(state),
    target: target === '0x' ? undefined : target,
    value: integer(value),
  })
}

export declare namespace fromTuple {
  type ErrorType =
    | InvalidError
    | assert.ErrorType
    | Hex.toBigInt.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts a {@link ox#FrameProof.FrameProof} to its JSON-RPC proof frame.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const rpc = FrameProof.toRpc(
 *   FrameProof.from({
 *     key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *     verifier: 'secp256k1'
 *   })
 * )
 * ```
 *
 * @param proof - The proof.
 * @returns The JSON-RPC proof frame.
 */
export function toRpc(proof: toRpc.Input): Frame.Rpc {
  const { executionGas, ...rest } = proof
  assert({
    ...rest,
    ...(executionGas === undefined
      ? {}
      : { executionGas: BigInt(executionGas) }),
  })
  return Frame.toRpc(toFrame(proof))
}

export declare namespace toRpc {
  type Input = FrameProof<Hex.Hex | bigint | number>
  type ErrorType = assert.ErrorType | Frame.toRpc.ErrorType
}

/**
 * Encodes a {@link ox#FrameProof.FrameProof} as its RLP-ready proof frame tuple.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const tuple = FrameProof.toTuple(
 *   FrameProof.from({
 *     key: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *     verifier: 'secp256k1'
 *   })
 * )
 * ```
 *
 * @param proof - The proof.
 * @returns The proof frame tuple.
 */
export function toTuple(proof: FrameProof): Frame.Tuple {
  assert(proof)
  const { executionGas = 0n } = proof
  return [
    Hex.fromBytes(Bytes.fromNumber(mode)),
    '0x',
    proof.verifier,
    [executionGas ? Hex.fromBytes(Bytes.fromNumber(executionGas)) : '0x', '0x'],
    '0x',
    toFrame(proof).data,
  ]
}

export declare namespace toTuple {
  type ErrorType =
    | assert.ErrorType
    | Bytes.fromNumber.ErrorType
    | Hex.fromBytes.ErrorType
}

/**
 * Returns whether a {@link ox#FrameProof.FrameProof} is structurally valid.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { FrameProof } from 'ox'
 *
 * const valid = FrameProof.validate({
 *   key: `0x${'11'.repeat(32)}`,
 *   proof: '0x',
 *   verifier: '0x1111111111111111111111111111111111111111'
 * })
 * // @log: true
 * ```
 *
 * @param proof - The proof to validate.
 * @returns Whether the proof is structurally valid.
 */
export function validate(proof: FrameProof): boolean {
  try {
    assert(proof)
    return true
  } catch {
    return false
  }
}

export declare namespace validate {
  type ErrorType = Errors.GlobalErrorType
}

/** Thrown when an EIP-8141 proof is structurally invalid. */
export class InvalidError extends Errors.BaseError {
  override readonly name = 'FrameProof.InvalidError'

  constructor(details: string) {
    super('Invalid frame proof.', { details })
  }
}

function decode(frame: {
  data: Hex.Hex
  executionGas?: bigint | undefined
  flags: number
  stateGas: bigint
  target: Address.Address | undefined
  value: bigint
}): FrameProof {
  const { data, executionGas, flags, target } = frame
  if (flags !== 0) throw new InvalidError('Proof frames cannot set flags.')
  if (frame.stateGas !== 0n)
    throw new InvalidError('Proof frames cannot have a state gas budget.')
  if (frame.value !== 0n)
    throw new InvalidError('Proof frames cannot transfer value.')
  if (target === undefined)
    throw new InvalidError('Proof frames must target a verifier.')
  Hex.assert(data, { strict: true })
  if (Hex.size(data) < 64)
    throw new InvalidError(
      'Proof frame data must start with a 32-byte key and a 32-byte message.',
    )
  const message = Hex.slice(data, 32, 64)
  const proof: FrameProof = {
    ...(executionGas === undefined ? {} : { executionGas }),
    key: Hex.slice(data, 0, 32),
    ...(message === zero ? {} : { message }),
    proof: Hex.size(data) === 64 ? '0x' : Hex.slice(data, 64),
    verifier: target,
  }
  assert(proof)
  return proof
}

function toFrame(proof: toRpc.Input) {
  return {
    data: Hex.concat(proof.key, proof.message ?? zero, proof.proof),
    executionGas: proof.executionGas ?? 0n,
    flags: 0,
    mode,
    to: proof.verifier,
  }
}
