import * as Address from './Address.js'
import * as Blobs from './Blobs.js'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Frame from './Frame.js'
import * as FrameSignature from './FrameSignature.js'
import * as Hash from './Hash.js'
import * as Hex from './Hex.js'
import * as FrameNonce from './internal/frameNonce.js'
import * as Quantity from './internal/quantity.js'
import type { Assign, Compute, PartialBy } from './internal/types.js'
import * as Rlp from './Rlp.js'

/**
 * An EIP-8141 transaction containing independently budgeted call frames.
 *
 * Omitted `nonceKeys` preserves the original EIP-8141 encoding. Supplying keys,
 * including `[]`, selects EIP-8250 encoding and changes the signing hash.
 */
export type TxEnvelopeEip8141 = {
  /** Versioned blob hashes. @default [] */
  blobVersionedHashes?: readonly Hex.Hex[] | undefined
  /** Chain ID. Use bigint for IDs beyond the safe integer range. */
  chainId: number | bigint
  /** Frames to execute, in order. */
  frames: readonly Frame.Frame[]
  /** Maximum total fee, in wei, across execution, state, and blob gas. @default 0n */
  maxFee?: bigint | undefined
  /** Maximum priority fee per gas, in wei. @default 0n */
  maxPriorityFeePerGas?: bigint | undefined
  /** Sender nonce or shared sequence. Less than 2^64 - 1, except that non-empty `nonceKeys` accept 2^64 - 1 to mark single-use keys. @default 0n */
  nonce?: bigint | undefined
  /** EIP-8250 domains: up to 16 strictly increasing uint256 keys. `[]` selects the legacy account nonce. */
  nonceKeys?: readonly bigint[] | undefined
  /** Account authorizing execution. */
  sender: Address.Address
  /** PeerDAS sidecars. Excluded from transaction and signing hashes. */
  sidecars?:
    | {
        blobs: readonly Hex.Hex[]
        cellProofs: readonly Hex.Hex[]
        commitments: readonly Hex.Hex[]
      }
    | undefined
  /** Signature entries, including unsigned placeholders before signing. @default [] */
  signatures?: readonly FrameSignature.FrameSignature[] | undefined
  /** Transaction type. */
  type: Type
  /**
   * EIP-8504 witnesses: one leanSPHINCS signature for each entry of
   * {@link ox#TxEnvelopeEip8141.(getDependencies:function)}, in that order.
   * Excluded from transaction and signing hashes; serialized in the submission form.
   */
  witnesses?: readonly Hex.Hex[] | undefined
}

/** JSON-RPC representation of an EIP-8141 envelope. */
export type Rpc = {
  /** Versioned blob hashes. */
  blobVersionedHashes: readonly Hex.Hex[]
  /** Chain ID. */
  chainId: Hex.Hex
  /** Frames in execution order. */
  frames: readonly Frame.Rpc[]
  /** Account authorizing execution. */
  from: Address.Address
  /** Maximum total fee across execution, state, and blob gas. */
  maxFee: Hex.Hex
  /** Maximum priority fee per gas. */
  maxPriorityFeePerGas: Hex.Hex
  /** Sender nonce or shared EIP-8250 sequence. */
  nonce: Hex.Hex
  /** EIP-8250 domains. Omitted for the original EIP-8141 encoding. */
  nonceKeys?: readonly Hex.Hex[] | undefined
  /** Frame signature entries. */
  signatures: readonly FrameSignature.Rpc[]
  /** RPC transaction type. */
  type: '0x6'
}

/** Serialized EIP-8141 transaction envelope. */
export type Serialized = `${SerializedType}${string}`

/** Serialized EIP-8141 transaction type prefix. */
export const serializedType = '0x06' as const

/** Serialized EIP-8141 transaction type. */
export type SerializedType = typeof serializedType

/** EIP-8141 transaction type. */
export const type = 'eip8141' as const

/** EIP-8141 transaction type identifier. */
export type Type = typeof type

const expiryVerifier = '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff'

/**
 * Asserts that an EIP-8141 envelope satisfies structural transaction constraints.
 *
 * Accepts unsigned signature entries for construction. Does not verify signatures,
 * account authorization, balances, or blob proofs.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { TxEnvelopeEip8141 } from 'ox'
 *
 * TxEnvelopeEip8141.assert({
 *   chainId: 1,
 *   frames: [{ executionGas: 50_000n, mode: 'verify' }],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * ```
 *
 * @param envelope - The transaction envelope to assert.
 */
export function assert(envelope: PartialBy<TxEnvelopeEip8141, 'type'>): void {
  const {
    blobVersionedHashes = [],
    chainId,
    frames,
    maxFee = 0n,
    maxPriorityFeePerGas = 0n,
    nonce = 0n,
    nonceKeys,
    sender,
    signatures = [],
  } = envelope
  if (
    (typeof chainId !== 'bigint' &&
      (typeof chainId !== 'number' || !Number.isSafeInteger(chainId))) ||
    BigInt(chainId) < 0n ||
    BigInt(chainId) >= 2n ** 256n
  )
    throw new InvalidError(
      'chainId must be an unsigned 256-bit integer; use bigint for large IDs.',
    )
  if (nonceKeys !== undefined) FrameNonce.assert(nonceKeys, nonce)
  Address.assert(sender, { strict: false })
  for (const [field, value, bits] of [
    ['maxFee', maxFee, 256n],
    ['maxPriorityFeePerGas', maxPriorityFeePerGas, 256n],
    ['nonce', nonce, 64n],
  ] as const)
    if (typeof value !== 'bigint' || value < 0n || value >= 2n ** bits)
      throw new InvalidError(
        `${field} must be an unsigned ${bits}-bit integer.`,
      )
  if (nonceKeys === undefined && nonce === 2n ** 64n - 1n)
    throw new InvalidError('Nonce must be less than 2^64 - 1.')
  if (!Array.isArray(frames) || frames.length === 0 || frames.length > 64)
    throw new InvalidError('Expected between 1 and 64 frames.')
  if (!Array.isArray(signatures) || !Array.isArray(blobVersionedHashes))
    throw new InvalidError(
      'Signatures and blob versioned hashes must be lists.',
    )
  for (const hash of blobVersionedHashes) {
    Hex.assert(hash, { strict: true })
    if (hash.length !== 66 || Hex.slice(hash, 0, 1) !== '0x01')
      throw new InvalidError(
        'Blob versioned hashes must contain 32 bytes and version 0x01.',
      )
  }
  let executionGas = 0n
  let stateGas = 0n
  let previousBatch = false
  let expiry = false
  let tokens = 0n
  let size = 0n
  let intrinsic = 12_000n + BigInt(frames.length) * 475n
  const count = (data: Hex.Hex) => {
    for (const byte of Hex.toBytes(data)) tokens += byte === 0 ? 1n : 4n
    size += BigInt(Hex.size(data))
  }
  if (nonceKeys !== undefined) {
    count(
      Rlp.fromHex(
        nonceKeys.map((key) =>
          key === 0n ? '0x' : Hex.fromBytes(Bytes.fromNumber(key)),
        ),
      ),
    )
    // A single-use key set (`nonce` of 2^64 - 1) does not price its sequence.
    if (nonceKeys.length === 0 || nonce !== 2n ** 64n - 1n)
      count(
        Rlp.fromHex(
          nonce === 0n ? '0x' : Hex.fromBytes(Bytes.fromNumber(nonce)),
        ),
      )
    intrinsic += BigInt(nonceKeys.length) * 12_100n
  }
  for (const [index, frame] of (frames as readonly Frame.Frame[]).entries()) {
    Frame.assert(frame)
    const flags =
      typeof frame.flags === 'string'
        ? Frame.flags[frame.flags]
        : (frame.flags ?? 0)
    const batch = (flags & 4) !== 0
    if (
      flags & 2 &&
      frame.to !== undefined &&
      !Address.isEqual(frame.to, sender)
    )
      throw new InvalidError('Execution approval must target the sender.')
    if ((batch || previousBatch) && flags & 3)
      throw new InvalidError('Atomic batches cannot contain approval frames.')
    if (batch) {
      const next = frames[index + 1]
      if (!next || next.mode === 1 || next.mode === 'verify')
        throw new InvalidError(
          'An atomic batch requires a following non-verify frame.',
        )
    }
    previousBatch = batch
    if (
      (frame.mode === 1 || frame.mode === 'verify') &&
      frame.to?.toLowerCase() === expiryVerifier
    ) {
      if (
        expiry ||
        flags !== 0 ||
        (frame.stateGas ?? 0n) !== 0n ||
        Hex.size(frame.data ?? '0x') !== 8
      )
        throw new InvalidError('Invalid or duplicate expiry verifier frame.')
      expiry = true
    }
    executionGas += frame.executionGas ?? 0n
    stateGas += frame.stateGas ?? 0n
    count(frame.data ?? '0x')
    if (
      (frame.value ?? 0n) > 0n &&
      frame.to !== undefined &&
      !Address.isEqual(frame.to, sender)
    )
      intrinsic += 6_000n
  }
  // EIP-8504 prices each distinct dependency's witness in both the intrinsic
  // cost and the calldata floor.
  const witnessGas =
    BigInt(getDependencyKeys(frames).size) * witnessGasPerDependency
  intrinsic += witnessGas
  for (const entry of signatures) {
    const [scheme, signer, payload, signature] = FrameSignature.toTuple(entry)
    intrinsic += scheme === '0x' ? 100n : scheme === '0x01' ? 2_800n : 6_700n
    count(signer)
    count(payload)
    // Bytes elided from the signing hash are priced as if all were non-zero.
    if (payload === '0x') {
      tokens += BigInt(Hex.size(signature)) * 4n
      size += BigInt(Hex.size(signature))
    } else count(signature)
  }
  if (executionGas + stateGas >= 2n ** 64n)
    throw new InvalidError('Combined frame gas must be less than 2^64.')
  if (
    intrinsic + tokens * 4n + executionGas > 16_777_216n ||
    intrinsic + size * 64n > 16_777_216n
  )
    throw new InvalidError('Transaction execution gas exceeds 16777216.')
}
export declare namespace assert {
  type ErrorType =
    | InvalidError
    | FrameNonce.InvalidError
    | Frame.assert.ErrorType
    | FrameSignature.toTuple.ErrorType
    | Address.assert.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Deserializes an EIP-8141 transaction body or PeerDAS network wrapper.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [Frame.from({})],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 *
 * const serialized = TxEnvelopeEip8141.serialize(envelope)
 * const decoded = TxEnvelopeEip8141.deserialize(serialized)
 * ```
 *
 * @param serialized - Serialized transaction or network wrapper.
 * @returns The transaction envelope.
 */
export function deserialize(serialized: Serialized): TxEnvelopeEip8141 {
  Hex.assert(serialized, { strict: true })
  if (Hex.slice(serialized, 0, 1) !== serializedType)
    throw new InvalidError('Expected transaction type 0x06.')
  const decoded = Rlp.toHex(Hex.slice(serialized, 1))
  if (!Array.isArray(decoded))
    throw new InvalidError('Expected a transaction list.')
  const wrapped = Array.isArray(decoded[0])
  const body = wrapped ? decoded[0] : decoded
  if (!Array.isArray(body) || (body.length !== 7 && body.length !== 8))
    throw new InvalidError('Expected seven or eight transaction fields.')
  const keyed = body.length === 8
  const [chainId, ...fields] = body
  const keys = keyed ? fields.shift() : undefined
  if (keyed && !Array.isArray(keys))
    throw new InvalidError('Expected a nonce key list.')
  const [nonce, sender, frames, signatures, fees, hashes] = fields
  if (
    typeof sender !== 'string' ||
    !Array.isArray(frames) ||
    !Array.isArray(signatures) ||
    !Array.isArray(fees) ||
    fees.length !== 2 ||
    !Array.isArray(hashes) ||
    hashes.some((hash) => typeof hash !== 'string')
  )
    throw new InvalidError('Invalid transaction field shape.')
  const integer = (value: unknown): bigint => {
    if (
      typeof value !== 'string' ||
      (value !== '0x' && value.startsWith('0x00'))
    )
      throw new InvalidError('Expected a minimally encoded integer.')
    return value === '0x' ? 0n : Hex.toBigInt(value as Hex.Hex)
  }
  const id = integer(chainId)
  const envelope: TxEnvelopeEip8141 = {
    blobVersionedHashes: hashes as Hex.Hex[],
    chainId: id <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(id) : id,
    frames: frames.map((frame) => Frame.fromTuple(frame as Frame.Tuple)),
    maxFee: integer(fees[0]),
    maxPriorityFeePerGas: integer(fees[1]),
    nonce: integer(nonce),
    ...(Array.isArray(keys) ? { nonceKeys: keys.map(integer) } : {}),
    sender: sender as Address.Address,
    signatures: signatures.map((entry) =>
      FrameSignature.fromTuple(entry as FrameSignature.Tuple),
    ),
    type,
  }
  if (wrapped) {
    // EIP-8504 submissions append the witness list: `[body, witnesses]`, or
    // the PeerDAS wrapper's items followed by `witnesses`.
    const withWitnesses = decoded.length === 2 || decoded.length === 6
    const witnesses = withWitnesses ? decoded[decoded.length - 1] : undefined
    if (withWitnesses) {
      if (
        !Array.isArray(witnesses) ||
        witnesses.some((witness) => typeof witness !== 'string')
      )
        throw new InvalidError('Expected a witness list.')
      envelope.witnesses = witnesses as Hex.Hex[]
    }
    if (decoded.length !== 2) {
      if (
        (decoded.length !== 5 && decoded.length !== 6) ||
        decoded[1] !== '0x01' ||
        !Array.isArray(decoded[2]) ||
        !Array.isArray(decoded[3]) ||
        !Array.isArray(decoded[4])
      )
        throw new InvalidError('Expected a version 1 PeerDAS wrapper.')
      envelope.sidecars = {
        blobs: decoded[2] as Hex.Hex[],
        cellProofs: decoded[4] as Hex.Hex[],
        commitments: decoded[3] as Hex.Hex[],
      }
    }
  }
  assert(envelope)
  // Re-encoding rejects nonminimal RLP lengths as well as malformed nested lists.
  if (serialize(envelope).toLowerCase() !== serialized.toLowerCase())
    throw new InvalidError('Noncanonical transaction encoding.')
  return envelope
}
export declare namespace deserialize {
  type ErrorType =
    | assert.ErrorType
    | Hex.slice.ErrorType
    | Rlp.toHex.ErrorType
    | serialize.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Creates an EIP-8141 transaction envelope from an object or serialized transaction.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { TxEnvelopeEip8141 } from 'ox'
 *
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [
 *     {
 *       executionGas: 50_000n,
 *       flags: 'approveExecutionAndPayment',
 *       mode: 'verify'
 *     }
 *   ],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * ```
 *
 * @param envelope - An envelope object or serialized transaction.
 * @returns The envelope with its transaction type.
 */
export function from<
  const envelope extends PartialBy<TxEnvelopeEip8141, 'type'> | Serialized,
>(envelope: envelope): from.ReturnType<envelope> {
  const value = (
    typeof envelope === 'string' ? deserialize(envelope) : envelope
  ) as PartialBy<TxEnvelopeEip8141, 'type'>
  assert(value)
  return { ...value, type } as from.ReturnType<envelope>
}
export declare namespace from {
  type ReturnType<
    envelope extends PartialBy<TxEnvelopeEip8141, 'type'> | Serialized,
  > = envelope extends Serialized
    ? TxEnvelopeEip8141
    : Compute<Assign<envelope, { readonly type: Type }>>
  type ErrorType =
    | assert.ErrorType
    | deserialize.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an RPC envelope to an EIP-8141 envelope without losing chain ID precision.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const rpc = TxEnvelopeEip8141.toRpc(
 *   TxEnvelopeEip8141.from({
 *     chainId: 1,
 *     frames: [Frame.from({})],
 *     sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 *   })
 * )
 * const envelope = TxEnvelopeEip8141.fromRpc(rpc)
 * ```
 *
 * @param envelope - The value to convert.
 * @returns The converted value.
 */
export function fromRpc(envelope: Rpc): TxEnvelopeEip8141 {
  const chainId = Hex.toBigInt(envelope.chainId)
  return from({
    blobVersionedHashes: envelope.blobVersionedHashes,
    chainId:
      chainId <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(chainId) : chainId,
    frames: envelope.frames.map(Frame.fromRpc),
    maxFee: Hex.toBigInt(envelope.maxFee),
    maxPriorityFeePerGas: Hex.toBigInt(envelope.maxPriorityFeePerGas),
    nonce: Hex.toBigInt(envelope.nonce),
    ...(envelope.nonceKeys !== undefined
      ? { nonceKeys: FrameNonce.fromRpc(envelope.nonceKeys, envelope.nonce) }
      : {}),
    sender: envelope.from,
    signatures: envelope.signatures.map(FrameSignature.fromRpc),
  })
}

export declare namespace fromRpc {
  type ErrorType =
    | FrameNonce.InvalidError
    | from.ErrorType
    | Frame.fromRpc.ErrorType
    | FrameSignature.fromRpc.ErrorType
    | Hex.toBigInt.ErrorType
}

/**
 * Converts an EIP-8141 envelope to RPC fields. Sidecars are excluded.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [Frame.from({})],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * const rpc = TxEnvelopeEip8141.toRpc(envelope)
 * ```
 *
 * @param envelope - The value to convert.
 * @returns The converted value.
 */
export function toRpc(envelope: toRpc.Input): Rpc {
  return {
    blobVersionedHashes: envelope.blobVersionedHashes ?? [],
    chainId: Quantity.fromNumberish(envelope.chainId),
    frames: envelope.frames.map(Frame.toRpc),
    from: envelope.sender,
    maxFee: Quantity.fromNumberish(envelope.maxFee ?? 0n),
    maxPriorityFeePerGas: Quantity.fromNumberish(
      envelope.maxPriorityFeePerGas ?? 0n,
    ),
    nonce: Quantity.fromNumberish(envelope.nonce ?? 0n),
    ...(envelope.nonceKeys !== undefined
      ? { nonceKeys: FrameNonce.toRpc(envelope.nonceKeys, envelope.nonce) }
      : {}),
    signatures: (envelope.signatures ?? []).map(FrameSignature.toRpc),
    type: '0x6',
  }
}

export declare namespace toRpc {
  type Input = Omit<
    TxEnvelopeEip8141,
    | 'chainId'
    | 'frames'
    | 'maxFee'
    | 'maxPriorityFeePerGas'
    | 'nonce'
    | 'nonceKeys'
    | 'type'
  > & {
    chainId: Hex.Hex | bigint | number
    frames: readonly Frame.toRpc.Input[]
    maxFee?: Hex.Hex | bigint | number | undefined
    maxPriorityFeePerGas?: Hex.Hex | bigint | number | undefined
    nonce?: Hex.Hex | bigint | number | undefined
    nonceKeys?: readonly (Hex.Hex | bigint | number)[] | undefined
    type?: Type | undefined
  }
  type ErrorType =
    | FrameNonce.InvalidError
    | Frame.toRpc.ErrorType
    | FrameSignature.toRpc.ErrorType
    | Hex.fromNumber.ErrorType
}

/**
 * Returns the canonical signing payload of an EIP-8141 envelope.
 *
 * Replaces the signature bytes of entries with an empty payload by their byte
 * length, so signers commit to a length before signing. Unsigned `secp256k1` and
 * `p256` entries commit to 65 and 128 bytes. Explicit-payload signatures remain
 * committed. The envelope is not mutated.
 *
 * @example
 * ### Signing
 *
 * ```ts twoslash
 * import {
 *   Address,
 *   FrameSignature,
 *   Secp256k1,
 *   TxEnvelopeEip8141
 * } from 'ox'
 *
 * const privateKey = Secp256k1.randomPrivateKey()
 * const sender = Address.fromPublicKey(
 *   Secp256k1.getPublicKey({ privateKey })
 * )
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [
 *     {
 *       executionGas: 50_000n,
 *       flags: 'approveExecutionAndPayment',
 *       mode: 'verify'
 *     }
 *   ],
 *   sender,
 *   signatures: [FrameSignature.from({ scheme: 'secp256k1' })]
 * })
 *
 * const payload = TxEnvelopeEip8141.getSignPayload(envelope)
 * const signature = Secp256k1.sign({ payload, privateKey })
 * const signed = TxEnvelopeEip8141.from({
 *   ...envelope,
 *   signatures: [
 *     FrameSignature.from({ scheme: 'secp256k1', signature })
 *   ]
 * })
 * ```
 *
 * @param envelope - The transaction envelope to sign.
 * @returns The canonical signing digest.
 */
export function getSignPayload(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
): Hex.Hex {
  return hash(envelope, { presign: true })
}
export declare namespace getSignPayload {
  type ErrorType = hash.ErrorType
}

/**
 * Hashes an EIP-8141 transaction, excluding its blob sidecars.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const hash = TxEnvelopeEip8141.hash({
 *   chainId: 1,
 *   frames: [Frame.from({})],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * ```
 *
 * @param envelope - The transaction envelope to hash.
 * @param options - Hashing options.
 * @returns The transaction hash or signing digest.
 */
export function hash(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
  options: hash.Options = {},
): Hex.Hex {
  assert(envelope)
  const body = toTuple(envelope)
  if (options.presign) {
    const signatures = body.length === 8 ? body[5] : body[4]
    for (const [index, entry] of signatures.entries())
      if (entry[2] === '0x') {
        // Unsigned protocol-validated entries commit to their scheme's fixed length.
        const length =
          entry[3] !== '0x'
            ? Hex.size(entry[3])
            : entry[0] === '0x01'
              ? 65
              : entry[0] === '0x02'
                ? 128
                : 0
        signatures[index] = [
          entry[0],
          entry[1],
          entry[2],
          length ? Hex.fromBytes(Bytes.fromNumber(length)) : '0x',
        ]
      }
  }
  return Hash.keccak256(Hex.concat(serializedType, Rlp.fromHex(body)))
}
export declare namespace hash {
  type Options = {
    /** Whether to compute the canonical signing digest. @default false */
    presign?: boolean | undefined
  }
  type ErrorType =
    | assert.ErrorType
    | Hash.keccak256.ErrorType
    | Rlp.fromHex.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Returns the EIP-8504 dependencies of an EIP-8141 transaction, the messages its
 * proof frames declare as signed under leanSPHINCS keys.
 *
 * A zero payload is replaced with the transaction's signing hash. The result is
 * sorted by payload, then public key, and deduplicated; supply `witnesses` in
 * this order.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const dependencies = TxEnvelopeEip8141.getDependencies({
 *   chainId: 1,
 *   frames: [
 *     Frame.fromDependencies([
 *       { publicKey: '0x94432d993a41e34326a119a6694f1700689dd0c5434a4cfec0da0cc01501e5ca' }
 *     ])
 *   ],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * ```
 *
 * @param envelope - The transaction envelope.
 * @returns The transaction's dependencies, in witness order.
 */
export function getDependencies(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
): readonly getDependencies.Dependency[] {
  const keys = getDependencyKeys(envelope.frames)
  if (keys.size === 0) return []
  const zero = Hex.fromNumber(0, { size: 32 })
  const signPayload = [...keys].some((key) => key.startsWith(zero))
    ? getSignPayload(envelope).toLowerCase()
    : undefined
  const dependencies = new Map<string, getDependencies.Dependency>()
  for (const key of keys) {
    const payload = key.slice(0, 66) as Hex.Hex
    const publicKey = `0x${key.slice(66)}` as Hex.Hex
    const resolved = payload === zero ? signPayload! : payload
    dependencies.set(`${resolved}${publicKey.slice(2)}`, {
      payload: resolved as Hex.Hex,
      publicKey,
    })
  }
  return [...dependencies.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, dependency]) => dependency)
}
export declare namespace getDependencies {
  type Dependency = {
    /** The signed 32-byte message. */
    payload: Hex.Hex
    /** The 32-byte leanSPHINCS public key. */
    publicKey: Hex.Hex
  }
  type ErrorType = getSignPayload.ErrorType | Errors.GlobalErrorType
}

/**
 * Serializes an EIP-8141 envelope, including a PeerDAS wrapper when sidecars exist
 * and the EIP-8504 submission form when witnesses exist.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { TxEnvelopeEip8141 } from 'ox'
 *
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [{ executionGas: 50_000n, mode: 'sender' }],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * const serialized = TxEnvelopeEip8141.serialize(envelope)
 * ```
 *
 * @param envelope - The transaction envelope to serialize.
 * @returns The serialized transaction.
 */
export function serialize(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
): Serialized {
  assert(envelope)
  const body = toTuple(envelope)
  const { sidecars, witnesses } = envelope
  if (witnesses) {
    if (witnesses.length !== getDependencies(envelope).length)
      throw new InvalidError(
        'Expected one witness for each dependency of the transaction.',
      )
    for (const witness of witnesses) Hex.assert(witness, { strict: true })
  }
  const suffix = witnesses ? [witnesses] : []
  if (sidecars) {
    const { blobs, cellProofs, commitments } = sidecars
    const hashes = envelope.blobVersionedHashes ?? []
    if (
      hashes.length === 0 ||
      blobs.length !== hashes.length ||
      commitments.length !== hashes.length ||
      cellProofs.length !== hashes.length * 128
    )
      throw new InvalidError('PeerDAS sidecar counts do not match blob hashes.')
    for (const [index, blob] of blobs.entries()) {
      Hex.assert(blob, { strict: true })
      const commitment = commitments[index]!
      Hex.assert(commitment, { strict: true })
      if (
        blob.length !== 2 + Blobs.bytesPerBlob * 2 ||
        commitment.length !== 98 ||
        Blobs.commitmentToVersionedHash(commitment).toLowerCase() !==
          hashes[index]!.toLowerCase()
      )
        throw new InvalidError('Invalid blob size or commitment.')
    }
    for (const proof of cellProofs) {
      Hex.assert(proof, { strict: true })
      if (proof.length !== 98)
        throw new InvalidError('Cell proofs must contain 48 bytes.')
    }
    return Hex.concat(
      serializedType,
      Rlp.fromHex([body, '0x01', blobs, commitments, cellProofs, ...suffix]),
    ) as Serialized
  }
  if (witnesses)
    return Hex.concat(
      serializedType,
      Rlp.fromHex([body, witnesses]),
    ) as Serialized
  return Hex.concat(serializedType, Rlp.fromHex(body)) as Serialized
}
export declare namespace serialize {
  type ErrorType =
    | assert.ErrorType
    | Rlp.fromHex.ErrorType
    | Hex.concat.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Returns whether an EIP-8141 envelope satisfies structural constraints.
 *
 * @example
 * ### Basic Usage
 *
 * ```ts twoslash
 * import { Frame, TxEnvelopeEip8141 } from 'ox'
 *
 * const valid = TxEnvelopeEip8141.validate({
 *   chainId: 1,
 *   frames: [Frame.from({})],
 *   sender: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
 * })
 * ```
 *
 * @param envelope - The transaction envelope to validate.
 * @returns Whether the envelope is structurally valid.
 */
export function validate(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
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

/** Thrown when an EIP-8141 envelope is structurally invalid. */
export class InvalidError extends Errors.BaseError {
  override readonly name = 'TxEnvelopeEip8141.InvalidError'
}

/** Intrinsic gas charged per distinct EIP-8504 dependency for its witness. */
const witnessGasPerDependency = 495_360n

/**
 * Lowercase `payload ‖ publicKey` of each declared dependency, before substituting the signing hash.
 *
 * @internal
 */
function getDependencyKeys(frames: readonly Frame.Frame[]) {
  const keys = new Set<string>()
  for (const frame of frames) {
    if (frame.mode !== 'proof' && frame.mode !== Frame.modes.proof) continue
    const data = (frame.data ?? '0x').toLowerCase()
    for (let offset = 2; offset < data.length; offset += 192)
      keys.add(`0x${data.slice(offset + 64, offset + 192)}`)
  }
  return keys
}

function toTuple(envelope: PartialBy<TxEnvelopeEip8141, 'type'>) {
  const quantity = (value: bigint | number | undefined): Hex.Hex =>
    value ? Hex.fromBytes(Bytes.fromNumber(value)) : '0x'
  const fields = [
    quantity(envelope.nonce),
    envelope.sender,
    envelope.frames.map((frame) => Frame.toTuple(frame)),
    (envelope.signatures ?? []).map((entry) => FrameSignature.toTuple(entry)),
    [quantity(envelope.maxFee), quantity(envelope.maxPriorityFeePerGas)],
    envelope.blobVersionedHashes ?? [],
  ] satisfies [
    Hex.Hex,
    Address.Address,
    Frame.Tuple[],
    FrameSignature.Tuple[],
    Hex.Hex[],
    readonly Hex.Hex[],
  ]
  return envelope.nonceKeys === undefined
    ? ([quantity(envelope.chainId), ...fields] as const)
    : ([
        quantity(envelope.chainId),
        envelope.nonceKeys.map(quantity),
        ...fields,
      ] as const)
}
