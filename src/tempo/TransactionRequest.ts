import type * as Errors from '../core/Errors.js'
import * as Hex from '../core/Hex.js'
import type { Compute } from '../core/internal/types.js'
import * as ox_TransactionRequest from '../core/TransactionRequest.js'
import * as AccountSimulation from './AccountSimulation.js'
import * as AuthorizationTempo from './AuthorizationTempo.js'
import * as KeyAuthorization from './KeyAuthorization.js'
import * as NonceKey from './NonceKey.js'
import type * as SignatureEnvelope from './SignatureEnvelope.js'
import * as TempoAddress from './TempoAddress.js'
import * as TokenId from './TokenId.js'
import * as Transaction from './Transaction.js'
import type { Call } from './TxEnvelopeTempo.js'

type KeyType = SignatureEnvelope.Type | 'configurable'

/**
 * A Transaction Request that is generic to all transaction types.
 *
 * Extends the [Execution API specification](https://github.com/ethereum/execution-apis/blob/4aca1d7a3e5aab24c8f6437131289ad386944eaa/src/schemas/transaction.yaml#L358-L423)
 * with Tempo-specific fields for batched calls, fee tokens, access keys, and scheduled execution.
 *
 * @see {@link https://docs.tempo.xyz/protocol/transactions}
 */
export type TransactionRequest<
  bigintType = bigint,
  numberType = number,
  type extends string = string,
  addressType = TempoAddress.Address,
> = Compute<
  Omit<
    ox_TransactionRequest.TransactionRequest<bigintType, numberType, type>,
    'authorizationList'
  > & {
    accountSimulation?: AccountSimulation.Spec | undefined
    authorizationList?:
      | AuthorizationTempo.ListSigned<bigintType, numberType>
      | undefined
    calls?: readonly Call<bigintType, addressType>[] | undefined
    feePayer?: boolean | undefined
    feeToken?: TokenId.TokenIdOrAddress<addressType> | undefined
    keyAuthorization?: KeyAuthorization.KeyAuthorization<true> | undefined
    keyAuthorizationSimulation?: AccountSimulation.Spec | undefined
    keyData?: Hex.Hex | undefined
    keyType?: KeyType | undefined
    nonceKey?: 'random' | bigintType | undefined
    validAfter?: numberType | undefined
    validBefore?: numberType | undefined
  }
>

/** RPC representation of a {@link ox#TransactionRequest.TransactionRequest}. */
export type Rpc = Omit<
  TransactionRequest<Hex.Hex, Hex.Hex, string, Hex.Hex>,
  | 'accountSimulation'
  | 'authorizationList'
  | 'feeToken'
  | 'keyAuthorization'
  | 'keyAuthorizationSimulation'
  | 'keyType'
> & {
  authorizationList?: AuthorizationTempo.ListRpc | undefined
  feeToken?: Hex.Hex | undefined
  keyAuthorization?: KeyAuthorization.Rpc | undefined
  keyAuthorizationSimulation?: AccountSimulation.Rpc | undefined
  /** Key type. Configurable accounts use the node's `configurableAccount` key type, and SLH-DSA-SHAKE-128s keys its `slhDsa128s`. */
  keyType?:
    | Exclude<SignatureEnvelope.Type, 'slhDsa128'>
    | 'configurableAccount'
    | 'slhDsa128s'
    | undefined
  configurableAccountSimulation?: AccountSimulation.Rpc | undefined
  nonceKey?: Hex.Hex | undefined
}

/**
 * Converts a {@link ox#TransactionRequest.Rpc} to a {@link ox#TransactionRequest.TransactionRequest}.
 *
 * @example
 * ```ts twoslash
 * import { TransactionRequest } from 'ox/tempo'
 *
 * const request = TransactionRequest.fromRpc({
 *   calls: [{
 *     data: '0xdeadbeef',
 *     to: '0xcafebabecafebabecafebabecafebabecafebabe',
 *   }],
 *   feeToken: '0x20c0000000000000000000000000000000000000',
 *   type: '0x76',
 * })
 * ```
 *
 * @param request - The RPC request to convert.
 * @returns A transaction request.
 */
export function fromRpc(request: Rpc): TransactionRequest {
  const {
    authorizationList: _,
    keyAuthorizationSimulation: __,
    keyType: ___,
    configurableAccountSimulation: ____,
    ...rest
  } = request
  const request_ = ox_TransactionRequest.fromRpc(
    rest as any,
  ) as TransactionRequest

  if (typeof request.type !== 'undefined')
    request_.type =
      (Object.hasOwn(Transaction.fromRpcType, request.type) &&
        Transaction.fromRpcType[
          request.type as keyof typeof Transaction.fromRpcType
        ]) ||
      request_.type

  if (request.authorizationList)
    request_.authorizationList = AuthorizationTempo.fromRpcList(
      request.authorizationList,
    )
  if (request.calls)
    request_.calls = request.calls.map((call) => {
      const mapped: Call<bigint, TempoAddress.Address> = {
        to: call.to,
        data: call.data,
      }
      if (call.value && call.value !== '0x')
        mapped.value = Hex.toBigInt(call.value)
      return mapped
    })
  if (typeof request.feeToken !== 'undefined')
    request_.feeToken = request.feeToken
  if (request.keyAuthorization)
    request_.keyAuthorization = KeyAuthorization.fromRpc(
      request.keyAuthorization,
    )
  if (request.keyAuthorizationSimulation)
    request_.keyAuthorizationSimulation = AccountSimulation.fromRpc(
      request.keyAuthorizationSimulation,
    )
  if (typeof request.keyType !== 'undefined')
    request_.keyType =
      request.keyType === 'configurableAccount'
        ? 'configurable'
        : request.keyType === 'slhDsa128s'
          ? 'slhDsa128'
          : request.keyType
  if (request.configurableAccountSimulation)
    request_.accountSimulation = AccountSimulation.fromRpc(
      request.configurableAccountSimulation,
    )
  if (typeof request.validBefore !== 'undefined')
    request_.validBefore = Hex.toNumber(request.validBefore as Hex.Hex)
  if (typeof request.validAfter !== 'undefined')
    request_.validAfter = Hex.toNumber(request.validAfter as Hex.Hex)
  if (typeof request.nonceKey !== 'undefined')
    request_.nonceKey = Hex.toBigInt(request.nonceKey as Hex.Hex)

  return request_
}

export declare namespace fromRpc {
  export type ErrorType =
    | AuthorizationTempo.fromRpcList.ErrorType
    | Hex.toBigInt.ErrorType
    | Hex.toNumber.ErrorType
    | AccountSimulation.fromRpc.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Converts a {@link ox#TransactionRequest.TransactionRequest} to a {@link ox#TransactionRequest.Rpc}.
 *
 * @see {@link https://docs.tempo.xyz/protocol/transactions}
 *
 * @example
 * ```ts twoslash
 * import { Value } from 'ox'
 * import { TransactionRequest } from 'ox/tempo'
 *
 * const request = TransactionRequest.toRpc({
 *   calls: [{
 *     data: '0xdeadbeef',
 *     to: '0xcafebabecafebabecafebabecafebabecafebabe',
 *   }],
 *   feeToken: '0x20c0000000000000000000000000000000000000',
 * })
 * ```
 *
 * @example
 * ### Using with a Provider
 *
 * You can use {@link ox#Provider.(from:function)} to instantiate an EIP-1193 Provider and
 * send a transaction to the Wallet using the `eth_sendTransaction` method.
 *
 * ```ts twoslash
 * import 'ox/window'
 * import { Provider, Value } from 'ox'
 * import { TransactionRequest } from 'ox/tempo'
 *
 * const provider = Provider.from(window.ethereum!)
 *
 * const request = TransactionRequest.toRpc({
 *   calls: [{
 *     data: '0xdeadbeef',
 *     to: '0xcafebabecafebabecafebabecafebabecafebabe',
 *   }],
 *   feeToken: '0x20c0000000000000000000000000000000000000',
 * })
 *
 * const hash = await provider.request({ // [!code focus]
 *   method: 'eth_sendTransaction', // [!code focus]
 *   params: [request], // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param request - The request to convert.
 * @returns An RPC request.
 */
export function toRpc(request: TransactionRequest): Rpc {
  const tempo =
    typeof request.accountSimulation !== 'undefined' ||
    typeof request.calls !== 'undefined' ||
    typeof request.feePayer !== 'undefined' ||
    typeof request.feeToken !== 'undefined' ||
    typeof request.keyAuthorization !== 'undefined' ||
    typeof request.nonceKey !== 'undefined' ||
    typeof request.validBefore !== 'undefined' ||
    typeof request.validAfter !== 'undefined' ||
    request.type === 'tempo'

  // A Tempo request carries `data`, `to` and `value` in `calls`, so leave
  // them out rather than deleting them afterwards.
  const request_rpc = ox_TransactionRequest.toRpc(
    tempo
      ? {
          ...request,
          authorizationList: undefined,
          data: undefined,
          input: undefined,
          to: undefined,
          value: undefined,
        }
      : { ...request, authorizationList: undefined },
  ) as Rpc

  if (request.authorizationList)
    request_rpc.authorizationList = AuthorizationTempo.toRpcList(
      request.authorizationList,
    )
  if (request.calls)
    request_rpc.calls = request.calls.map((call) => ({
      to: call.to ? TempoAddress.resolve(call.to) : call.to,
      value: call.value ? Hex.fromNumber(call.value) : '0x',
      data: call.data ?? '0x',
    }))
  else if (request.to || request.data || request.value)
    request_rpc.calls = [
      {
        to: request.to ? TempoAddress.resolve(request.to) : undefined,
        value: request.value ? Hex.fromNumber(request.value) : '0x',
        data: request.data ?? '0x',
      },
    ]
  if (typeof request.feeToken !== 'undefined')
    request_rpc.feeToken = TokenId.toAddress(request.feeToken)
  if (request.keyAuthorization)
    request_rpc.keyAuthorization = KeyAuthorization.toRpc(
      request.keyAuthorization,
    )
  if (request.keyAuthorizationSimulation)
    request_rpc.keyAuthorizationSimulation = AccountSimulation.toRpc(
      request.keyAuthorizationSimulation,
    )
  if (typeof request.keyType !== 'undefined')
    request_rpc.keyType =
      request.keyType === 'configurable'
        ? 'configurableAccount'
        : request.keyType === 'slhDsa128'
          ? 'slhDsa128s'
          : request.keyType
  if (request.accountSimulation)
    request_rpc.configurableAccountSimulation = AccountSimulation.toRpc(
      request.accountSimulation,
    )
  if (typeof request.validBefore !== 'undefined')
    request_rpc.validBefore = Hex.fromNumber(request.validBefore)
  if (typeof request.validAfter !== 'undefined')
    request_rpc.validAfter = Hex.fromNumber(request.validAfter)

  const nonceKey = (() => {
    if (request.nonceKey === 'random') return Hex.random(6)
    if (typeof request.nonceKey === 'bigint')
      return Hex.fromNumber(request.nonceKey)
    return undefined
  })()
  if (nonceKey) {
    NonceKey.assert(Hex.toBigInt(nonceKey))
    request_rpc.nonceKey = nonceKey
  }

  if (tempo) request_rpc.type = Transaction.toRpcType.tempo

  return request_rpc
}

export declare namespace toRpc {
  export type ErrorType =
    | AuthorizationTempo.toRpcList.ErrorType
    | AccountSimulation.toRpc.ErrorType
    | Hex.fromNumber.ErrorType
    | NonceKey.assert.ErrorType
    | Errors.GlobalErrorType
}
