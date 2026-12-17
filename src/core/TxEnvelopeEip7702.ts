import * as AccessList from './AccessList.js'
import * as Address from './Address.js'
import * as Authorization from './Authorization.js'
import type * as Bytes from './Bytes.js'
import type * as Errors from './Errors.js'
import * as Hash from './Hash.js'
import * as Hex from './Hex.js'
import * as Quantity from './internal/quantity.js'
import * as Tx from './internal/tx.js'
import type {
  Assign,
  Compute,
  PartialBy,
  UnionPartialBy,
} from './internal/types.js'
import * as Rlp from './Rlp.js'
import * as Signature from './Signature.js'
import * as TransactionEnvelope from './TxEnvelope.js'
import * as TxEnvelopeEip1559 from './TxEnvelopeEip1559.js'

export type TxEnvelopeEip7702<
  signed extends boolean = boolean,
  bigintType = bigint,
  numberType = number,
  type extends string = Type,
> = Compute<
  TransactionEnvelope.Base<type, signed, bigintType, numberType> & {
    /** EIP-2930 Access List. */
    accessList?: AccessList.AccessList | undefined
    /** EIP-7702 Authorization List. */
    authorizationList: Authorization.ListSigned<bigintType, numberType>
    /** Total fee per gas in wei (gasPrice/baseFeePerGas + maxPriorityFeePerGas). */
    maxFeePerGas?: bigintType | undefined
    /** Max priority fee per gas (in wei). */
    maxPriorityFeePerGas?: bigintType | undefined
  }
>

export type Rpc<signed extends boolean = boolean> = TxEnvelopeEip7702<
  signed,
  Hex.Hex,
  Hex.Hex,
  '0x4'
>

export type Serialized = `${SerializedType}${string}`

export type Signed = TxEnvelopeEip7702<true>

export const serializedType = '0x04' as const
export type SerializedType = typeof serializedType

export const type = 'eip7702' as const
export type Type = typeof type

/**
 * Asserts a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702} is valid.
 *
 * @example
 * ```ts twoslash
 * import { TxEnvelopeEip7702, Value } from 'ox'
 *
 * TxEnvelopeEip7702.assert({
 *   authorizationList: [],
 *   maxFeePerGas: 2n ** 256n - 1n + 1n,
 *   chainId: 1,
 *   to: '0x0000000000000000000000000000000000000000',
 *   value: Value.fromEther('1')
 * })
 * // @error: FeeCapTooHighError:
 * // @error: The fee cap (`masFeePerGas` = 115792089237316195423570985008687907853269984665640564039457584007913 gwei) cannot be
 * // @error: higher than the maximum allowed value (2^256-1).
 * ```
 *
 * @param envelope - The transaction envelope to assert.
 */
export function assert(envelope: PartialBy<TxEnvelopeEip7702, 'type'>) {
  const { authorizationList } = envelope
  if (authorizationList) {
    for (const authorization of authorizationList) {
      const { address, chainId } = authorization
      if (address) Address.assert(address, { strict: false })
      if (Number(chainId) < 0)
        throw new TransactionEnvelope.InvalidChainIdError({ chainId })
    }
  }
  TxEnvelopeEip1559.assert(
    envelope as {} as TxEnvelopeEip1559.TxEnvelopeEip1559,
  )
}

export declare namespace assert {
  type ErrorType =
    | Address.assert.ErrorType
    | TransactionEnvelope.InvalidChainIdError
    | Errors.GlobalErrorType
}

/**
 * Deserializes a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702} from its serialized form.
 *
 * @example
 * ```ts twoslash
 * import { TxEnvelopeEip7702 } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.deserialize(
 *   '0x04ef0182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0'
 * )
 * // @log: {
 * // @log:   authorizationList: [...],
 * // @log:   type: 'eip7702',
 * // @log:   nonce: 785n,
 * // @log:   maxFeePerGas: 2000000000n,
 * // @log:   gas: 1000000n,
 * // @log:   to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 * // @log:   value: 1000000000000000000n,
 * // @log: }
 * ```
 *
 * @param serialized - The serialized transaction.
 * @returns Deserialized Transaction Envelope.
 */
export function deserialize(
  serialized: Serialized,
): Compute<TxEnvelopeEip7702> {
  const transactionArray = Rlp.toBytes(Hex.slice(serialized, 1))

  const [
    chainId,
    nonce,
    maxPriorityFeePerGas,
    maxFeePerGas,
    gas,
    to,
    value,
    data,
    accessList,
    authorizationList,
    yParity,
    r,
    s,
  ] = transactionArray as readonly Bytes.Bytes[]

  if (
    !(transactionArray.length === 10 || transactionArray.length === 13) ||
    // Fields are byte strings, except the lists the envelope defines.
    !Tx.hasFieldShapes(transactionArray, { 8: 'accessList', 9: 'list' })
  )
    throw new TransactionEnvelope.InvalidSerializedError({
      attributes: {
        chainId,
        nonce,
        maxPriorityFeePerGas,
        maxFeePerGas,
        gas,
        to,
        value,
        data,
        accessList,
        authorizationList,
        ...(transactionArray.length > 9
          ? {
              yParity,
              r,
              s,
            }
          : {}),
      },
      serialized,
      type,
    })

  // A set-code transaction cannot create a contract, so `to` is never empty.
  if ((to as Bytes.Bytes).length === 0)
    throw new TransactionEnvelope.MissingToError({ type })

  let transaction = {
    chainId: Number(Tx.bytesToBigIntOrZero(chainId)),
    type,
  } as TxEnvelopeEip7702
  const to_ = Tx.bytesToHexOrUndefined(to)
  if (to_) transaction.to = to_
  const gas_ = Tx.bytesToBigIntOrUndefined(gas)
  if (gas_ !== undefined) transaction.gas = gas_
  const data_ = Tx.bytesToHexOrUndefined(data)
  if (data_) transaction.data = data_
  if (nonce !== undefined) transaction.nonce = Tx.bytesToBigIntOrZero(nonce, 8)
  const value_ = Tx.bytesToBigIntOrUndefined(value, 32)
  if (value_ !== undefined) transaction.value = value_
  const maxFeePerGas_ = Tx.bytesToBigIntOrUndefined(maxFeePerGas)
  if (maxFeePerGas_ !== undefined) transaction.maxFeePerGas = maxFeePerGas_
  const maxPriorityFeePerGas_ =
    Tx.bytesToBigIntOrUndefined(maxPriorityFeePerGas)
  if (maxPriorityFeePerGas_ !== undefined)
    transaction.maxPriorityFeePerGas = maxPriorityFeePerGas_
  // An empty `maxFeePerGas` encodes zero, so a tip above it is rejected.
  if (
    transaction.maxPriorityFeePerGas &&
    typeof transaction.maxFeePerGas === 'undefined'
  )
    transaction.maxFeePerGas = 0n
  if ((accessList as unknown as readonly unknown[]).length !== 0)
    transaction.accessList = AccessList.fromTupleList(
      Tx.bytesTreeToHex(accessList as never) as never,
    )
  // Authorization list is preserved even when empty for round-trip parity
  // with the legacy `authorizationList !== '0x'` hex check.
  if (Array.isArray(authorizationList)) {
    // A transaction holds signed authorizations only.
    for (const tuple of authorizationList) {
      if (
        !Array.isArray(tuple) ||
        tuple.length !== 6 ||
        tuple.some((item) => !(item instanceof Uint8Array))
      )
        throw new Authorization.InvalidError(
          'Expected [chainId, address, nonce, yParity, r, s].',
        )
      // Integer fields are canonical, and `nonce` is a `uint64`.
      const [chainId, , nonce, yParity, r, s] = tuple as readonly Bytes.Bytes[]
      Tx.assertScalar(chainId!)
      Tx.assertScalar(nonce!, 8)
      Tx.assertScalar(yParity!)
      Tx.assertScalar(r!)
      Tx.assertScalar(s!)
    }
    transaction.authorizationList = Authorization.fromTupleList(
      Tx.bytesTreeToHex(authorizationList as never) as never,
    )
  }

  const signature =
    r && s && yParity
      ? Signature.fromTuple([
          Tx.scalarToHex(yParity),
          Tx.scalarToHex(r),
          Tx.scalarToHex(s),
        ])
      : undefined
  if (signature)
    transaction = {
      ...transaction,
      ...signature,
    } as TxEnvelopeEip7702

  assert(transaction)

  return transaction
}

export declare namespace deserialize {
  type ErrorType =
    | Authorization.InvalidError
    | TransactionEnvelope.MissingToError
    | Errors.GlobalErrorType
}

/**
 * Converts an arbitrary transaction object into an EIP-7702 Transaction Envelope.
 *
 * @example
 * ```ts twoslash
 * import {
 *   Authorization,
 *   Secp256k1,
 *   TxEnvelopeEip7702,
 *   Value
 * } from 'ox'
 *
 * const authorization = Authorization.from({
 *   address: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   chainId: 1,
 *   nonce: 0n
 * })
 *
 * const signature = Secp256k1.sign({
 *   payload: Authorization.getSignPayload(authorization),
 *   privateKey: '0x...'
 * })
 *
 * const authorizationList = [
 *   Authorization.from(authorization, { signature })
 * ]
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   // [!code focus]
 *   authorizationList, // [!code focus]
 *   chainId: 1, // [!code focus]
 *   maxFeePerGas: Value.fromGwei('10'), // [!code focus]
 *   maxPriorityFeePerGas: Value.fromGwei('1'), // [!code focus]
 *   to: '0x0000000000000000000000000000000000000000', // [!code focus]
 *   value: Value.fromEther('1') // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @example
 * ### Attaching Signatures
 *
 * It is possible to attach a `signature` to the transaction envelope.
 *
 * ```ts twoslash
 * // @noErrors
 * import { Secp256k1, TxEnvelopeEip7702, Value } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList: [...],
 *   chainId: 1,
 *   maxFeePerGas: Value.fromGwei('10'),
 *   maxPriorityFeePerGas: Value.fromGwei('1'),
 *   to: '0x0000000000000000000000000000000000000000',
 *   value: Value.fromEther('1'),
 * })
 *
 * const signature = Secp256k1.sign({
 *   payload: TxEnvelopeEip7702.getSignPayload(envelope),
 *   privateKey: '0x...',
 * })
 *
 * const envelope_signed = TxEnvelopeEip7702.from(envelope, { // [!code focus]
 *   signature, // [!code focus]
 * }) // [!code focus]
 * // @log: {
 * // @log:   authorizationList: [...],
 * // @log:   chainId: 1,
 * // @log:   maxFeePerGas: 10000000000n,
 * // @log:   maxPriorityFeePerGas: 1000000000n,
 * // @log:   to: '0x0000000000000000000000000000000000000000',
 * // @log:   type: 'eip7702',
 * // @log:   value: 1000000000000000000n,
 * // @log:   r: 125...n,
 * // @log:   s: 642...n,
 * // @log:   yParity: 0,
 * // @log: }
 * ```
 *
 * @example
 * ### From Serialized
 *
 * It is possible to instantiate an EIP-7702 Transaction Envelope from a {@link ox#TxEnvelopeEip7702.Serialized} value.
 *
 * ```ts twoslash
 * import { TxEnvelopeEip7702 } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from(
 *   '0x04f858018203118502540be4008504a817c800809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c08477359400e1a001627c687261b0e7f8638af1112efa8a77e23656f6e7945275b19e9deed80261'
 * )
 * // @log: {
 * // @log:   authorizationList: [...],
 * // @log:   chainId: 1,
 * // @log:   maxFeePerGas: 10000000000n,
 * // @log:   to: '0x0000000000000000000000000000000000000000',
 * // @log:   type: 'eip7702',
 * // @log:   value: 1000000000000000000n,
 * // @log: }
 * ```
 *
 * @param envelope - The transaction object to convert.
 * @param options - Options.
 * @returns An EIP-7702 Transaction Envelope.
 */
export function from<
  const envelope extends UnionPartialBy<TxEnvelopeEip7702, 'type'> | Serialized,
  const signature extends Signature.Signature | undefined = undefined,
>(
  envelope: envelope | UnionPartialBy<TxEnvelopeEip7702, 'type'> | Serialized,
  options: from.Options<signature> = {},
): from.ReturnType<envelope, signature> {
  const { signature } = options

  const envelope_ = (
    typeof envelope === 'string' ? deserialize(envelope) : envelope
  ) as TxEnvelopeEip7702

  assert(envelope_)

  return {
    ...envelope_,
    ...(signature ? Signature.from(signature) : {}),
    type: 'eip7702',
  } as never
}

export declare namespace from {
  type Options<signature extends Signature.Signature | undefined = undefined> =
    {
      signature?: signature | Signature.Signature | undefined
    }

  type ReturnType<
    envelope extends UnionPartialBy<TxEnvelopeEip7702, 'type'> | Hex.Hex =
      | TxEnvelopeEip7702
      | Hex.Hex,
    signature extends Signature.Signature | undefined = undefined,
  > = Compute<
    envelope extends Hex.Hex
      ? TxEnvelopeEip7702
      : Assign<
          envelope,
          (signature extends Signature.Signature ? Readonly<signature> : {}) & {
            readonly type: 'eip7702'
          }
        >
  >

  type ErrorType =
    | deserialize.ErrorType
    | assert.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Returns the payload to sign for a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702}.
 *
 * @example
 * The example below demonstrates how to compute the sign payload which can be used
 * with ECDSA signing utilities like {@link ox#Secp256k1.(sign:function)}.
 *
 * ```ts twoslash
 * // @noErrors
 * import { Secp256k1, TxEnvelopeEip7702 } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList: [...],
 *   chainId: 1,
 *   nonce: 0n,
 *   maxFeePerGas: 1000000000n,
 *   gas: 21000n,
 *   to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   value: 1000000000000000000n,
 * })
 *
 * const payload = TxEnvelopeEip7702.getSignPayload(envelope) // [!code focus]
 * // @log: '0x...'
 *
 * const signature = Secp256k1.sign({ payload, privateKey: '0x...' })
 * ```
 *
 * @param envelope - The transaction envelope to get the sign payload for.
 * @returns The sign payload.
 */
export function getSignPayload(
  envelope: TxEnvelopeEip7702,
): getSignPayload.ReturnType {
  return hash(envelope, { presign: true })
}

export declare namespace getSignPayload {
  type ReturnType = Hex.Hex

  type ErrorType = hash.ErrorType | Errors.GlobalErrorType
}

/**
 * Hashes a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702}. This is the "transaction hash".
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Secp256k1, TxEnvelopeEip7702 } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList: [...],
 *   chainId: 1,
 *   nonce: 0n,
 *   maxFeePerGas: 1000000000n,
 *   gas: 21000n,
 *   to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   value: 1000000000000000000n,
 * })
 *
 * const signature = Secp256k1.sign({
 *   payload: TxEnvelopeEip7702.getSignPayload(envelope),
 *   privateKey: '0x...'
 * })
 *
 * const envelope_signed = TxEnvelopeEip7702.from(envelope, { signature })
 *
 * const hash = TxEnvelopeEip7702.hash(envelope_signed) // [!code focus]
 * ```
 *
 * @param envelope - The EIP-7702 Transaction Envelope to hash.
 * @param options - Options.
 * @returns The hash of the transaction envelope.
 */
export function hash<presign extends boolean = false>(
  envelope: TxEnvelopeEip7702<presign extends true ? false : true>,
  options: hash.Options<presign> = {},
): hash.ReturnType {
  const { presign } = options
  return Hash.keccak256(
    serialize({
      ...envelope,
      ...(presign
        ? {
            r: undefined,
            s: undefined,
            yParity: undefined,
          }
        : {}),
    }),
  )
}

export declare namespace hash {
  type Options<presign extends boolean = false> = {
    /** Whether to hash this transaction for signing. @default false */
    presign?: presign | boolean | undefined
  }

  type ReturnType = Hex.Hex

  type ErrorType =
    | Hash.keccak256.ErrorType
    | serialize.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Serializes a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702}.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import {
 *   Authorization,
 *   Secp256k1,
 *   TxEnvelopeEip7702,
 *   Value
 * } from 'ox'
 *
 * const authorization = Authorization.from({
 *   address: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   chainId: 1,
 *   nonce: 0n
 * })
 *
 * const signature = Secp256k1.sign({
 *   payload: Authorization.getSignPayload(authorization),
 *   privateKey: '0x...'
 * })
 *
 * const authorizationList = [
 *   Authorization.from(authorization, { signature })
 * ]
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList,
 *   chainId: 1,
 *   maxFeePerGas: Value.fromGwei('10'),
 *   to: '0x0000000000000000000000000000000000000000',
 *   value: Value.fromEther('1')
 * })
 *
 * const serialized = TxEnvelopeEip7702.serialize(envelope) // [!code focus]
 * ```
 *
 * @example
 * ### Attaching Signatures
 *
 * It is possible to attach a `signature` to the serialized Transaction Envelope.
 *
 * ```ts twoslash
 * // @noErrors
 * import { Secp256k1, TxEnvelopeEip7702, Value } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList: [...],
 *   chainId: 1,
 *   maxFeePerGas: Value.fromGwei('10'),
 *   to: '0x0000000000000000000000000000000000000000',
 *   value: Value.fromEther('1'),
 * })
 *
 * const signature = Secp256k1.sign({
 *   payload: TxEnvelopeEip7702.getSignPayload(envelope),
 *   privateKey: '0x...',
 * })
 *
 * const serialized = TxEnvelopeEip7702.serialize(envelope, { // [!code focus]
 *   signature, // [!code focus]
 * }) // [!code focus]
 *
 * // ... send `serialized` transaction to JSON-RPC `eth_sendRawTransaction`
 * ```
 *
 * @param envelope - The Transaction Envelope to serialize.
 * @param options - Options.
 * @returns The serialized Transaction Envelope.
 */
export function serialize(
  envelope: PartialBy<TxEnvelopeEip7702, 'type'>,
  options: serialize.Options = {},
): Serialized {
  const {
    authorizationList,
    chainId,
    gas,
    nonce,
    to,
    value,
    maxFeePerGas,
    maxPriorityFeePerGas,
    accessList,
    data,
    input,
  } = envelope

  assert(envelope)

  const accessTupleList = AccessList.toTupleList(accessList)
  const authorizationTupleList = Authorization.toTupleList(authorizationList)

  const signature = Signature.extract(options.signature || envelope)

  const serialized = [
    Hex.fromNumber(chainId),
    Tx.quantityToHex(nonce),
    Tx.quantityToHex(maxPriorityFeePerGas),
    Tx.quantityToHex(maxFeePerGas),
    Tx.quantityToHex(gas),
    to ?? '0x',
    Tx.quantityToHex(value),
    data ?? input ?? '0x',
    accessTupleList,
    authorizationTupleList,
    ...(signature ? Signature.toTuple(signature) : []),
  ]

  return Hex.concat(serializedType, Rlp.fromHex(serialized)) as Serialized
}

export declare namespace serialize {
  type Options = {
    /** Signature to append to the serialized Transaction Envelope. */
    signature?: Signature.Signature | undefined
  }

  type ErrorType =
    | assert.ErrorType
    | Hex.fromNumber.ErrorType
    | Signature.toTuple.ErrorType
    | Hex.concat.ErrorType
    | Rlp.fromHex.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts an {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702} to an {@link ox#TxEnvelopeEip7702.Rpc}.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Authorization, RpcRequest, TxEnvelopeEip7702, Value } from 'ox'
 *
 * const envelope = TxEnvelopeEip7702.from({
 *   authorizationList: [...],
 *   chainId: 1,
 *   nonce: 0n,
 *   gas: 21000n,
 *   maxFeePerGas: Value.fromGwei('10'),
 *   to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
 *   value: Value.fromEther('1'),
 * })
 *
 * const envelope_rpc = TxEnvelopeEip7702.toRpc(envelope) // [!code focus]
 *
 * const request = RpcRequest.from({
 *   id: 0,
 *   method: 'eth_sendTransaction',
 *   params: [envelope_rpc],
 * })
 * ```
 *
 * @param envelope - The EIP-7702 transaction envelope to convert.
 * @returns An RPC-formatted EIP-7702 transaction envelope.
 */
export function toRpc(envelope: toRpc.Input): Rpc {
  const signature = Signature.extract(envelope)

  return {
    ...envelope,
    authorizationList: Authorization.toRpcList(envelope.authorizationList),
    chainId: Quantity.fromNumberish(envelope.chainId),
    data: envelope.data ?? envelope.input,
    type: '0x4',
    ...(envelope.gas !== undefined
      ? { gas: Quantity.fromNumberish(envelope.gas) }
      : {}),
    ...(envelope.nonce !== undefined
      ? { nonce: Quantity.fromNumberish(envelope.nonce) }
      : {}),
    ...(envelope.value !== undefined
      ? { value: Quantity.fromNumberish(envelope.value) }
      : {}),
    ...(envelope.maxFeePerGas !== undefined
      ? { maxFeePerGas: Quantity.fromNumberish(envelope.maxFeePerGas) }
      : {}),
    ...(envelope.maxPriorityFeePerGas !== undefined
      ? {
          maxPriorityFeePerGas: Quantity.fromNumberish(
            envelope.maxPriorityFeePerGas,
          ),
        }
      : {}),
    ...(signature ? Signature.toRpc(signature) : {}),
  } as never
}

export declare namespace toRpc {
  /** Numberish input accepted by {@link ox#TxEnvelopeEip7702.(toRpc:function)}. */
  export type Input = Omit<
    TxEnvelopeEip7702<boolean, Hex.Hex | bigint | number, Hex.Hex | number>,
    'type'
  >

  export type ErrorType = Signature.extract.ErrorType | Errors.GlobalErrorType
}

/**
 * Validates a {@link ox#TxEnvelopeEip7702.TxEnvelopeEip7702}. Returns `true` if the envelope is valid, `false` otherwise.
 *
 * @example
 * ```ts twoslash
 * import { TxEnvelopeEip7702, Value } from 'ox'
 *
 * const valid = TxEnvelopeEip7702.validate({
 *   authorizationList: [],
 *   maxFeePerGas: 2n ** 256n - 1n + 1n,
 *   chainId: 1,
 *   to: '0x0000000000000000000000000000000000000000',
 *   value: Value.fromEther('1')
 * })
 * // @log: false
 * ```
 *
 * @param envelope - The transaction envelope to validate.
 */
export function validate(envelope: PartialBy<TxEnvelopeEip7702, 'type'>) {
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
