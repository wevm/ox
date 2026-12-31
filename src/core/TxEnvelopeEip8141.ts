import { shake256 } from '@noble/hashes/sha3.js'
import * as Address from './Address.js'
import * as Blobs from './Blobs.js'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Frame from './Frame.js'
import * as FrameProof from './FrameProof.js'
import * as Hex from './Hex.js'
import * as FrameNonce from './internal/frameNonce.js'
import * as FrameProofs from './internal/frameProofs.js'
import * as Quantity from './internal/quantity.js'
import type { Assign, Compute, PartialBy } from './internal/types.js'
import * as Rlp from './Rlp.js'

/**
 * An EIP-8141 transaction containing independently budgeted call frames.
 *
 * Transactions use the EIP-8250 encoding. Omitted `nonceKeys` encode as `[]`,
 * which selects the account nonce.
 */
export type TxEnvelopeEip8141 = {
  /** Versioned blob hashes. @default [] */
  blobVersionedHashes?: readonly Hex.Hex[] | undefined
  /** Chain ID. Use bigint for IDs beyond the safe integer range. */
  chainId: number | bigint
  /** Frames to execute, in order, after the proof frames. */
  frames: readonly Frame.Frame[]
  /** Maximum total fee, in wei, across execution, state, and blob gas. @default 0n */
  maxFee?: bigint | undefined
  /** Maximum priority fee per gas, in wei. @default 0n */
  maxPriorityFeePerGas?: bigint | undefined
  /** Sender nonce or shared sequence. Less than 2^64 - 1, except that non-empty `nonceKeys` accept 2^64 - 1 to mark single-use keys. @default 0n */
  nonce?: bigint | undefined
  /** EIP-8250 domains: up to 16 strictly increasing uint256 keys. `[]` selects the legacy account nonce. @default [] */
  nonceKeys?: readonly bigint[] | undefined
  /** Proofs of the claims `VERIFY` frames check, encoded as leading proof frames. @default [] */
  proofs?: readonly FrameProof.FrameProof[] | undefined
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
  /** Transaction type. */
  type: Type
}

/** JSON-RPC representation of an EIP-8141 envelope. */
export type Rpc = {
  /** Versioned blob hashes. */
  blobVersionedHashes: readonly Hex.Hex[]
  /** Chain ID. */
  chainId: Hex.Hex
  /** Frames in execution order, starting with the proof frames. */
  frames: readonly Frame.Rpc[]
  /** Account authorizing execution. */
  from: Address.Address
  /** Maximum total fee across execution, state, and blob gas. */
  maxFee: Hex.Hex
  /** Maximum priority fee per gas. */
  maxPriorityFeePerGas: Hex.Hex
  /** Sender nonce or shared EIP-8250 sequence. */
  nonce: Hex.Hex
  /** EIP-8250 domains. Some clients omit an empty list. */
  nonceKeys?: readonly Hex.Hex[] | undefined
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

// Marks an elided proof frame in the signature hash preimage. Invalid in a transaction.
const elidedFlag = 0x40

/**
 * Asserts that an EIP-8141 envelope satisfies structural transaction constraints.
 *
 * Accepts placeholder proofs for construction. Does not verify proofs, account
 * authorization, balances, or blob proofs.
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
    nonceKeys = [],
    proofs = [],
    sender,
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
  Address.assert(sender, { strict: false })
  for (const [field, value, bits] of [
    ['maxFee', maxFee, 128n],
    ['maxPriorityFeePerGas', maxPriorityFeePerGas, 128n],
    ['nonce', nonce, 64n],
  ] as const)
    if (typeof value !== 'bigint' || value < 0n || value >= 2n ** bits)
      throw new InvalidError(
        `${field} must be an unsigned ${bits}-bit integer.`,
      )
  FrameNonce.assert(nonceKeys, nonce)
  if (
    !Array.isArray(frames) ||
    !Array.isArray(proofs) ||
    frames.length + proofs.length === 0 ||
    frames.length + proofs.length > 64
  )
    throw new InvalidError(
      'Expected between 1 and 64 frames, including proofs.',
    )
  if (!Array.isArray(blobVersionedHashes))
    throw new InvalidError('Blob versioned hashes must be a list.')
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
  // The calldata floor prices every encoded frame byte at 64 gas, except the
  // proof bytes of a protocol verifier at 48. hegota-devnet-1 keeps the 12,000
  // gas intrinsic cost; EIP-8141 lowers it to 9,000 for a later devnet.
  let floor = 12_000n
  let intrinsic = 12_000n + BigInt(frames.length + proofs.length) * 475n
  const count = (data: Hex.Hex) => {
    for (const byte of Hex.toBytes(data)) tokens += byte === 0 ? 1n : 4n
  }
  // EIP-8141 reserves an empty `nonce_keys` without pricing it. EIP-8250 keys
  // price the key list and shared sequence as data.
  if (nonceKeys.length > 0) {
    const keys = Rlp.fromHex(
      nonceKeys.map((key) =>
        key === 0n ? '0x' : Hex.fromBytes(Bytes.fromNumber(key)),
      ),
    )
    // A single-use key set (`nonce` of 2^64 - 1) does not price its sequence.
    const data =
      nonce === 2n ** 64n - 1n
        ? keys
        : Hex.concat(
            keys,
            Rlp.fromHex(
              nonce === 0n ? '0x' : Hex.fromBytes(Bytes.fromNumber(nonce)),
            ),
          )
    count(data)
    floor += BigInt(Hex.size(data)) * 64n + BigInt(nonceKeys.length) * 12_100n
    intrinsic += BigInt(nonceKeys.length) * 12_100n
  }
  for (const proof of proofs as readonly FrameProof.FrameProof[]) {
    const tuple = FrameProof.toTuple(proof)
    const size = BigInt(Hex.size(proof.proof))
    // A protocol verifier's proof bytes are floored at 48 gas instead of 64.
    floor +=
      BigInt(Hex.size(Rlp.fromHex(tuple))) * 64n -
      (Object.values(FrameProof.verifiers).includes(
        proof.verifier?.toLowerCase() as never,
      )
        ? size * 16n
        : 0n)
    executionGas += proof.executionGas ?? 0n
    // A proof is elided from the signature hash, so it is priced as if all non-zero.
    count(Hex.slice(tuple[5], 0, Hex.size(tuple[5]) - Number(size)))
    tokens += size * 4n
  }
  for (const [index, frame] of (frames as readonly Frame.Frame[]).entries()) {
    floor += BigInt(Hex.size(Rlp.fromHex(Frame.toTuple(frame)))) * 64n
    const mode =
      typeof frame.mode === 'string'
        ? Frame.modes[frame.mode]
        : (frame.mode ?? 0)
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
      const next: Frame.Mode = frames[index + 1]?.mode ?? 0
      const nextMode = typeof next === 'string' ? Frame.modes[next] : next
      if (index + 1 === frames.length || nextMode === Frame.modes.verify)
        throw new InvalidError(
          'An atomic batch requires a following DEFAULT or SENDER frame.',
        )
    }
    previousBatch = batch
    if (
      mode === Frame.modes.verify &&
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
  const maxExecutionGas =
    intrinsic + tokens * 4n + executionGas > floor
      ? intrinsic + tokens * 4n + executionGas
      : floor
  if (maxExecutionGas > 16_777_216n)
    throw new InvalidError('Transaction execution gas exceeds 16777216.')
  if (maxExecutionGas + stateGas > 4_294_967_295n)
    throw new InvalidError('Transaction gas exceeds 4294967295.')
}
export declare namespace assert {
  type ErrorType =
    | InvalidError
    | FrameNonce.InvalidError
    | Frame.assert.ErrorType
    | FrameProof.assert.ErrorType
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
  if (!Array.isArray(body) || body.length !== 7)
    throw new InvalidError('Expected seven transaction fields.')
  const [chainId, keys, nonce, sender, frames, fees, hashes] = body
  if (!Array.isArray(keys)) throw new InvalidError('Expected a nonce key list.')
  if (
    typeof sender !== 'string' ||
    !Array.isArray(frames) ||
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
  const [proofs, rest] = FrameProofs.split(frames, (frame) =>
    Array.isArray(frame) ? frame[0] : undefined,
  )
  const envelope: TxEnvelopeEip8141 = {
    blobVersionedHashes: hashes as Hex.Hex[],
    chainId: id <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(id) : id,
    frames: rest.map((frame) => Frame.fromTuple(frame as Frame.Tuple)),
    maxFee: integer(fees[0]),
    maxPriorityFeePerGas: integer(fees[1]),
    nonce: integer(nonce),
    nonceKeys: keys.map(integer),
    ...(proofs.length
      ? {
          proofs: proofs.map((proof) =>
            FrameProof.fromTuple(proof as Frame.Tuple),
          ),
        }
      : {}),
    sender: sender as Address.Address,
    type,
  }
  if (wrapped) {
    if (
      decoded.length !== 5 ||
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
  const [proofs, frames] = FrameProofs.split(
    envelope.frames,
    (frame) => frame.mode,
  )
  return from({
    blobVersionedHashes: envelope.blobVersionedHashes,
    chainId:
      chainId <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(chainId) : chainId,
    frames: frames.map(Frame.fromRpc),
    maxFee: Hex.toBigInt(envelope.maxFee),
    maxPriorityFeePerGas: Hex.toBigInt(envelope.maxPriorityFeePerGas),
    nonce: Hex.toBigInt(envelope.nonce),
    // Clients that omit `nonceKeys` still encode the reserved key list.
    nonceKeys: FrameNonce.fromRpc(envelope.nonceKeys ?? [], envelope.nonce),
    ...(proofs.length ? { proofs: proofs.map(FrameProof.fromRpc) } : {}),
    sender: envelope.from,
  })
}

export declare namespace fromRpc {
  type ErrorType =
    | FrameNonce.InvalidError
    | from.ErrorType
    | Frame.fromRpc.ErrorType
    | FrameProof.fromRpc.ErrorType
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
    frames: [
      ...(envelope.proofs ?? []).map(FrameProof.toRpc),
      ...envelope.frames.map(Frame.toRpc),
    ],
    from: envelope.sender,
    maxFee: Quantity.fromNumberish(envelope.maxFee ?? 0n),
    maxPriorityFeePerGas: Quantity.fromNumberish(
      envelope.maxPriorityFeePerGas ?? 0n,
    ),
    nonce: Quantity.fromNumberish(envelope.nonce ?? 0n),
    ...(envelope.nonceKeys !== undefined
      ? { nonceKeys: FrameNonce.toRpc(envelope.nonceKeys, envelope.nonce) }
      : {}),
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
    | 'proofs'
    | 'type'
  > & {
    chainId: Hex.Hex | bigint | number
    frames: readonly Frame.toRpc.Input[]
    maxFee?: Hex.Hex | bigint | number | undefined
    maxPriorityFeePerGas?: Hex.Hex | bigint | number | undefined
    nonce?: Hex.Hex | bigint | number | undefined
    nonceKeys?: readonly (Hex.Hex | bigint | number)[] | undefined
    proofs?: readonly FrameProof.toRpc.Input[] | undefined
    type?: Type | undefined
  }
  type ErrorType =
    | FrameNonce.InvalidError
    | Frame.toRpc.ErrorType
    | FrameProof.toRpc.ErrorType
    | Hex.fromNumber.ErrorType
}

/**
 * Returns the canonical signature hash of an EIP-8141 envelope.
 *
 * The 40-byte signature hash is `shake256(0x06 || rlp(tx), 40)`, with every proof
 * frame's data elided to `claim || uint32be(len(proof))` and its `0x40` flag set. The
 * 32-byte signature hash is its first 32 bytes and is also the transaction hash.
 * secp256k1 signs the 32-byte hash and leanSPHINCS the 40-byte hash (`wide`). Sign
 * with placeholder proofs of the final length, then replace them.
 * The envelope is not mutated.
 *
 * @example
 * ### Signing
 *
 * ```ts twoslash
 * import {
 *   Address,
 *   FrameProof,
 *   Hex,
 *   Secp256k1,
 *   TxEnvelopeEip8141
 * } from 'ox'
 *
 * const privateKey = Secp256k1.randomPrivateKey()
 * const sender = Address.fromPublicKey(
 *   Secp256k1.getPublicKey({ privateKey })
 * )
 * const proof = FrameProof.from({
 *   key: sender,
 *   verifier: 'secp256k1'
 * })
 * const envelope = TxEnvelopeEip8141.from({
 *   chainId: 1,
 *   frames: [
 *     {
 *       executionGas: 50_000n,
 *       flags: 'approveExecutionAndPayment',
 *       mode: 'verify'
 *     }
 *   ],
 *   proofs: [proof],
 *   sender
 * })
 *
 * const payload = TxEnvelopeEip8141.getSignPayload(envelope)
 * const { r, s, yParity } = Secp256k1.sign({
 *   payload,
 *   privateKey
 * })
 * const signed = TxEnvelopeEip8141.from({
 *   ...envelope,
 *   proofs: [
 *     {
 *       ...proof,
 *       proof: Hex.concat(
 *         Hex.fromNumber(yParity, { size: 1 }),
 *         Hex.fromNumber(r, { size: 32 }),
 *         Hex.fromNumber(s, { size: 32 })
 *       )
 *     }
 *   ]
 * })
 * ```
 *
 * @param envelope - The transaction envelope to sign.
 * @returns The canonical signature hash.
 */
export function getSignPayload(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
  options: getSignPayload.Options = {},
): Hex.Hex {
  const sigHash = hash(envelope, { presign: 'wide' })
  return options.wide ? sigHash : Hex.slice(sigHash, 0, 32)
}
export declare namespace getSignPayload {
  type Options = {
    /** Whether to return the 40-byte signature hash instead of the 32-byte one. @default false */
    wide?: boolean | undefined
  }
  type ErrorType = hash.ErrorType
}

/**
 * Hashes an EIP-8141 transaction, excluding its blob sidecars.
 *
 * The transaction hash is the 32-byte signature hash, so transactions that differ
 * only in proofs of the same length share it. With `presign: 'wide'`, returns the
 * 40-byte signature hash.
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
 * @returns The transaction hash or signature hash.
 */
export function hash(
  envelope: PartialBy<TxEnvelopeEip8141, 'type'>,
  options: hash.Options = {},
): Hex.Hex {
  assert(envelope)
  const body = toTuple(envelope)
  const index = body.length - 3
  const frames = body[index] as Frame.Tuple[]
  // Each proof frame is elided to `claim || uint32be(len(proof))` with `ELIDED_FLAG` set.
  const elided = frames.map((tuple, i) => {
    if (i >= (envelope.proofs?.length ?? 0)) return tuple
    const data = tuple[5]
    const size = Hex.size(envelope.proofs![i]!.proof)
    return [
      tuple[0],
      Hex.fromBytes(Bytes.fromNumber(elidedFlag)),
      ...tuple.slice(2, 5),
      Hex.concat(
        Hex.slice(data, 0, Hex.size(data) - size),
        Hex.fromNumber(size, { size: 4 }),
      ),
    ]
  })
  const wideSigHash = Hex.fromBytes(
    shake256(
      Hex.toBytes(
        Hex.concat(
          serializedType,
          Rlp.fromHex([
            ...body.slice(0, index),
            elided,
            ...body.slice(index + 1),
          ]),
        ),
      ),
      { dkLen: 40 },
    ),
  )
  return options.presign === 'wide'
    ? wideSigHash
    : Hex.slice(wideSigHash, 0, 32)
}
export declare namespace hash {
  type Options = {
    /** Pass `'wide'` to compute the 40-byte signature hash. The 32-byte signature hash is also the transaction hash. @default false */
    presign?: boolean | 'wide' | undefined
  }
  type ErrorType =
    | assert.ErrorType
    | Rlp.fromHex.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Serializes an EIP-8141 envelope, including a PeerDAS wrapper when sidecars exist.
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
  const { sidecars } = envelope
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
      Rlp.fromHex([body, '0x01', blobs, commitments, cellProofs]),
    ) as Serialized
  }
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

function toTuple(envelope: PartialBy<TxEnvelopeEip8141, 'type'>) {
  const quantity = (value: bigint | number | undefined): Hex.Hex =>
    value ? Hex.fromBytes(Bytes.fromNumber(value)) : '0x'
  const fields = [
    quantity(envelope.nonce),
    envelope.sender,
    [
      ...(envelope.proofs ?? []).map((proof) => FrameProof.toTuple(proof)),
      ...envelope.frames.map((frame) => Frame.toTuple(frame)),
    ],
    [quantity(envelope.maxFee), quantity(envelope.maxPriorityFeePerGas)],
    envelope.blobVersionedHashes ?? [],
  ] satisfies [
    Hex.Hex,
    Address.Address,
    Frame.Tuple[],
    Hex.Hex[],
    readonly Hex.Hex[],
  ]
  return [
    quantity(envelope.chainId),
    (envelope.nonceKeys ?? []).map(quantity),
    ...fields,
  ] as const
}
