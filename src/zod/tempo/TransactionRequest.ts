/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_Hex from '../../core/Hex.js'
import type * as core_TransactionRequest from '../../tempo/TransactionRequest.js'
import * as z_AccessList from '../AccessList.js'
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import * as z_TransactionRequest from '../TransactionRequest.js'
import {
  encodeNumberish,
  uintBigintNumberish,
  uintNumberNumberish,
} from '../internal/Integer.js'
import * as z from 'zod/mini'
import * as z_AccountSimulation from './AccountSimulation.js'
import * as z_AuthorizationTempo from './AuthorizationTempo.js'
import * as z_KeyAuthorization from './KeyAuthorization.js'
import * as z_SignatureEnvelope from './SignatureEnvelope.js'

const fromRpcType = { '0x76': 'tempo' } as const
const toRpcType = { tempo: '0x76' } as const

const KeyType = z.union([
  /* @__PURE__ */ z.literal('secp256k1'),
  /* @__PURE__ */ z.literal('p256'),
  /* @__PURE__ */ z.literal('webAuthn'),
  /* @__PURE__ */ z.literal('slhDsa128'),
  /* @__PURE__ */ z.literal('slhDsa256'),
  /* @__PURE__ */ z.literal('configurable'),
])

// The node's wire format names the configurable account key type `configurableAccount` and SLH-DSA-SHAKE-128s `slhDsa128s`.
const KeyTypeRpc = z.union([
  /* @__PURE__ */ z.literal('secp256k1'),
  /* @__PURE__ */ z.literal('p256'),
  /* @__PURE__ */ z.literal('webAuthn'),
  /* @__PURE__ */ z.literal('slhDsa128s'),
  /* @__PURE__ */ z.literal('slhDsa256'),
  /* @__PURE__ */ z.literal('configurableAccount'),
])

const SignatureRpc = z.object({
  r: z_Hex.Hex,
  s: z_Hex.Hex,
  v: /* @__PURE__ */ z.optional(z_Hex.Hex),
  yParity: z_Hex.Hex,
})

const SignatureDecoded = z.object({
  r: z_Hex.Hex,
  s: z_Hex.Hex,
  v: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  yParity: /* @__PURE__ */ z.number(),
})

const CallRpc = z.object({
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  to: /* @__PURE__ */ z.optional(z_Address.Address),
  value: /* @__PURE__ */ z.optional(z_Hex.Hex),
})

const Call = z.object({
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  to: /* @__PURE__ */ z.optional(z_Address.Address),
  value: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
})

const CallToRpc = z.object({
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  to: /* @__PURE__ */ z.optional(z_Address.Address),
  value: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintBigintNumberish()),
})

const Capabilities = z.record(z.string(), z.unknown())

/** RPC tempo transaction request schema. */
export const Rpc = z.object({
  accessList: /* @__PURE__ */ z.optional(z_AccessList.AccessList),
  authorizationList: /* @__PURE__ */ z.optional(z_AuthorizationTempo.ListRpc),
  blobVersionedHashes: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  blobs: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  calls: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(CallRpc)),
  ),
  capabilities: /* @__PURE__ */ z.optional(Capabilities),
  chainId: /* @__PURE__ */ z.optional(z_Hex.Hex),
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  feePayer: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.boolean()),
  feePayerSignature: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([SignatureRpc, /* @__PURE__ */ z.null()]),
  ),
  feeToken: /* @__PURE__ */ z.optional(z_Hex.Hex),
  from: /* @__PURE__ */ z.optional(z_Address.Address),
  gas: /* @__PURE__ */ z.optional(z_Hex.Hex),
  gasPrice: /* @__PURE__ */ z.optional(z_Hex.Hex),
  input: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyAuthorization: /* @__PURE__ */ z.optional(z_KeyAuthorization.Rpc),
  keyData: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyId: /* @__PURE__ */ z.optional(z_Address.Address),
  keyType: /* @__PURE__ */ z.optional(KeyTypeRpc),
  maxFeePerBlobGas: /* @__PURE__ */ z.optional(z_Hex.Hex),
  maxFeePerGas: /* @__PURE__ */ z.optional(z_Hex.Hex),
  maxPriorityFeePerGas: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyAuthorizationSimulation: /* @__PURE__ */ z.optional(
    z_AccountSimulation.Rpc,
  ),
  configurableAccountSimulation: /* @__PURE__ */ z.optional(
    z_AccountSimulation.Rpc,
  ),
  nonce: /* @__PURE__ */ z.optional(z_Hex.Hex),
  nonceKey: /* @__PURE__ */ z.optional(z_Hex.Hex),
  r: /* @__PURE__ */ z.optional(z_Hex.Hex),
  s: /* @__PURE__ */ z.optional(z_Hex.Hex),
  signature: /* @__PURE__ */ z.optional(z_SignatureEnvelope.Rpc),
  to: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([z_Address.Address, /* @__PURE__ */ z.null()]),
  ),
  type: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.string()),
  v: /* @__PURE__ */ z.optional(z_Hex.Hex),
  validAfter: /* @__PURE__ */ z.optional(z_Hex.Hex),
  validBefore: /* @__PURE__ */ z.optional(z_Hex.Hex),
  value: /* @__PURE__ */ z.optional(z_Hex.Hex),
  yParity: /* @__PURE__ */ z.optional(z_Hex.Hex),
})

const AuthorizationSigned = z.object({
  address: z_Address.Address,
  chainId: /* @__PURE__ */ z.number(),
  nonce: /* @__PURE__ */ z.bigint(),
  signature: z_SignatureEnvelope.Domain,
})

const AuthorizationSignedToRpc = z.object({
  address: z_Address.Address,
  chainId: /* @__PURE__ */ uintNumberNumberish(),
  nonce: /* @__PURE__ */ uintBigintNumberish(),
  signature: z_SignatureEnvelope.Domain,
})

/** Decoded tempo transaction request schema. */
export const Domain = z.object({
  accessList: /* @__PURE__ */ z.optional(z_AccessList.AccessList),
  accountSimulation: /* @__PURE__ */ z.optional(z_AccountSimulation.Domain),
  authorizationList: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(AuthorizationSigned)),
  ),
  blobVersionedHashes: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  blobs: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  calls: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(Call)),
  ),
  capabilities: /* @__PURE__ */ z.optional(Capabilities),
  chainId: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  feePayer: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.boolean()),
  feePayerSignature: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([SignatureDecoded, /* @__PURE__ */ z.null()]),
  ),
  feeToken: /* @__PURE__ */ z.optional(z_Address.Address),
  from: /* @__PURE__ */ z.optional(z_Address.Address),
  gas: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  gasPrice: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  input: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyAuthorization: /* @__PURE__ */ z.optional(z_KeyAuthorization.Domain),
  keyData: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyId: /* @__PURE__ */ z.optional(z_Address.Address),
  keyType: /* @__PURE__ */ z.optional(KeyType),
  maxFeePerBlobGas: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  maxFeePerGas: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  maxPriorityFeePerGas: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  keyAuthorizationSimulation: /* @__PURE__ */ z.optional(
    z_AccountSimulation.Domain,
  ),
  nonce: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  nonceKey: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([
      /* @__PURE__ */ z.bigint(),
      /* @__PURE__ */ z.literal('random'),
    ]),
  ),
  r: /* @__PURE__ */ z.optional(z_Hex.Hex),
  s: /* @__PURE__ */ z.optional(z_Hex.Hex),
  signature: /* @__PURE__ */ z.optional(z_SignatureEnvelope.Domain),
  to: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([z_Address.Address, /* @__PURE__ */ z.null()]),
  ),
  type: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.string()),
  v: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  validAfter: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  validBefore: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  value: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.bigint()),
  yParity: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
})

/** Encode-only decoded tempo transaction request schema accepting numberish `toRpc` inputs. */
export const DomainToRpc = z.object({
  accessList: /* @__PURE__ */ z.optional(z_AccessList.AccessList),
  accountSimulation: /* @__PURE__ */ z.optional(z_AccountSimulation.Domain),
  authorizationList: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(
      /* @__PURE__ */ z.array(AuthorizationSignedToRpc),
    ),
  ),
  blobVersionedHashes: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  blobs: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Hex.Hex)),
  ),
  calls: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(CallToRpc)),
  ),
  capabilities: /* @__PURE__ */ z.optional(Capabilities),
  chainId: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintNumberNumberish()),
  data: /* @__PURE__ */ z.optional(z_Hex.Hex),
  feePayer: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.boolean()),
  feePayerSignature: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([SignatureDecoded, /* @__PURE__ */ z.null()]),
  ),
  feeToken: /* @__PURE__ */ z.optional(z_Address.Address),
  from: /* @__PURE__ */ z.optional(z_Address.Address),
  gas: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintBigintNumberish()),
  gasPrice: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintBigintNumberish()),
  input: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyAuthorization: /* @__PURE__ */ z.optional(z_KeyAuthorization.DomainToRpc),
  keyData: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyId: /* @__PURE__ */ z.optional(z_Address.Address),
  keyType: /* @__PURE__ */ z.optional(KeyType),
  maxFeePerBlobGas: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ uintBigintNumberish(),
  ),
  maxFeePerGas: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ uintBigintNumberish(),
  ),
  maxPriorityFeePerGas: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ uintBigintNumberish(),
  ),
  keyAuthorizationSimulation: /* @__PURE__ */ z.optional(
    z_AccountSimulation.Domain,
  ),
  nonce: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintBigintNumberish()),
  nonceKey: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([
      /* @__PURE__ */ uintBigintNumberish(),
      /* @__PURE__ */ z.literal('random'),
    ]),
  ),
  r: /* @__PURE__ */ z.optional(z_Hex.Hex),
  s: /* @__PURE__ */ z.optional(z_Hex.Hex),
  signature: /* @__PURE__ */ z.optional(z_SignatureEnvelope.Domain),
  to: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([z_Address.Address, /* @__PURE__ */ z.null()]),
  ),
  type: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.string()),
  v: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  validAfter: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintNumberNumberish()),
  validBefore: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ uintNumberNumberish(),
  ),
  value: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintBigintNumberish()),
  yParity: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
})

/** Codec decoding an RPC tempo transaction request into a transaction request. */
export const TransactionRequest = z.codec(Rpc, Domain, {
  decode: (value) => fromRpc(value as never) as never,
  encode: (value) => toRpc(value as never) as never,
})

/** Encode-only tempo transaction request codec accepting numberish `toRpc` inputs. */
export const TransactionRequestToRpc = z.codec(Rpc, DomainToRpc, {
  decode: (value) => fromRpc(value as never) as never,
  encode: (value) => toRpc(value as never) as never,
})

/** Decodes an RPC tempo transaction request into a transaction request. */
function fromRpc(
  request: core_TransactionRequest.Rpc,
): core_TransactionRequest.TransactionRequest {
  const {
    authorizationList: _,
    configurableAccountSimulation: __,
    ...rest
  } = request
  const request_ = z.decode(
    z_TransactionRequest.TransactionRequest,
    rest as never,
  ) as core_TransactionRequest.TransactionRequest

  if (typeof request.type !== 'undefined')
    request_.type =
      fromRpcType[request.type as keyof typeof fromRpcType] || request_.type

  if (request.authorizationList)
    request_.authorizationList = z.decode(
      z_AuthorizationTempo.ListSigned,
      request.authorizationList as never,
    ) as never
  if (request.signature)
    request_.signature = z.decode(
      z_SignatureEnvelope.SignatureEnvelope,
      request.signature as never,
    ) as never
  if (request.feePayerSignature)
    request_.feePayerSignature = signatureFromRpc(request.feePayerSignature)
  if (request.calls)
    request_.calls = request.calls.map((call) => ({
      to: call.to,
      data: call.data,
      ...(call.value && call.value !== '0x'
        ? { value: core_Hex.toBigInt(call.value) }
        : {}),
    }))
  if (typeof request.feeToken !== 'undefined')
    request_.feeToken = request.feeToken
  if (request.keyAuthorization)
    request_.keyAuthorization = z.decode(
      z_KeyAuthorization.KeyAuthorization,
      request.keyAuthorization as never,
    ) as never
  if (typeof request.capabilities !== 'undefined')
    request_.capabilities = request.capabilities
  if (typeof request.feePayer !== 'undefined')
    request_.feePayer = request.feePayer
  if (typeof request.keyData !== 'undefined') request_.keyData = request.keyData
  if (typeof request.keyId !== 'undefined') request_.keyId = request.keyId
  if (typeof request.keyType !== 'undefined')
    request_.keyType =
      request.keyType === 'configurableAccount'
        ? 'configurable'
        : request.keyType === 'slhDsa128s'
          ? 'slhDsa128'
          : request.keyType
  if (typeof request.keyAuthorizationSimulation !== 'undefined')
    request_.keyAuthorizationSimulation = z.decode(
      z_AccountSimulation.AccountSimulation,
      request.keyAuthorizationSimulation,
    )
  if (typeof request.configurableAccountSimulation !== 'undefined')
    request_.accountSimulation = z.decode(
      z_AccountSimulation.AccountSimulation,
      request.configurableAccountSimulation,
    )
  if (typeof request.validBefore !== 'undefined')
    request_.validBefore = core_Hex.toNumber(request.validBefore)
  if (typeof request.validAfter !== 'undefined')
    request_.validAfter = core_Hex.toNumber(request.validAfter)
  if (typeof request.nonceKey !== 'undefined')
    request_.nonceKey = core_Hex.toBigInt(request.nonceKey)

  return request_
}

/** Encodes a transaction request into an RPC tempo transaction request. */
function toRpc(
  request: core_TransactionRequest.TransactionRequest,
): core_TransactionRequest.Rpc {
  const request_rpc = z.encode(z_TransactionRequest.TransactionRequestToRpc, {
    ...request,
    authorizationList: undefined,
  } as never) as core_TransactionRequest.Rpc

  const tempo =
    typeof request.accountSimulation !== 'undefined' ||
    typeof request.calls !== 'undefined' ||
    typeof request.capabilities !== 'undefined' ||
    typeof request.feePayer !== 'undefined' ||
    typeof request.feeToken !== 'undefined' ||
    typeof request.keyAuthorization !== 'undefined' ||
    typeof request.keyData !== 'undefined' ||
    typeof request.keyId !== 'undefined' ||
    typeof request.keyType !== 'undefined' ||
    typeof request.nonceKey !== 'undefined' ||
    typeof request.validBefore !== 'undefined' ||
    typeof request.validAfter !== 'undefined' ||
    request.type === 'tempo'

  if (request.authorizationList)
    request_rpc.authorizationList = z.encode(
      z_AuthorizationTempo.ListSignedToRpc,
      request.authorizationList as never,
    ) as never
  if (request.signature)
    request_rpc.signature = z.encode(
      z_SignatureEnvelope.SignatureEnvelope,
      request.signature as never,
    ) as never
  if (request.feePayerSignature)
    request_rpc.feePayerSignature = signatureToRpc(request.feePayerSignature)
  if (request.calls)
    request_rpc.calls = request.calls.map((call) => ({
      to: call.to,
      value: call.value ? encodeNumberish(call.value) : '0x',
      data: call.data ?? '0x',
    }))
  else if (request.to || request.data || request.value || tempo)
    request_rpc.calls = [
      {
        to:
          request.to ||
          (tempo && (!request.data || request.data === '0x')
            ? '0x0000000000000000000000000000000000000000'
            : undefined),
        value: request.value ? encodeNumberish(request.value) : '0x',
        data: request.data ?? '0x',
      },
    ]
  if (
    typeof request.feeToken !== 'undefined' &&
    !(request.feePayer === true && !request.feePayerSignature)
  )
    request_rpc.feeToken = request.feeToken
  if (request.keyAuthorization)
    request_rpc.keyAuthorization = z.encode(
      z_KeyAuthorization.KeyAuthorizationToRpc,
      request.keyAuthorization as never,
    ) as never
  if (typeof request.capabilities !== 'undefined')
    request_rpc.capabilities = request.capabilities
  if (typeof request.feePayer !== 'undefined')
    request_rpc.feePayer = request.feePayer
  if (typeof request.keyData !== 'undefined')
    request_rpc.keyData = shimKeyData(request.keyData)
  if (typeof request.keyId !== 'undefined') request_rpc.keyId = request.keyId
  if (typeof request.keyType !== 'undefined')
    request_rpc.keyType =
      request.keyType === 'configurable'
        ? 'configurableAccount'
        : request.keyType === 'slhDsa128'
          ? 'slhDsa128s'
          : request.keyType
  if (typeof request.keyAuthorizationSimulation !== 'undefined')
    request_rpc.keyAuthorizationSimulation = z.encode(
      z_AccountSimulation.AccountSimulation,
      request.keyAuthorizationSimulation,
    )
  if (typeof request.accountSimulation !== 'undefined')
    request_rpc.configurableAccountSimulation = z.encode(
      z_AccountSimulation.AccountSimulation,
      request.accountSimulation,
    )
  if (typeof request.validBefore !== 'undefined')
    request_rpc.validBefore = encodeNumberish(request.validBefore)
  if (typeof request.validAfter !== 'undefined')
    request_rpc.validAfter = encodeNumberish(request.validAfter)

  const nonceKey = (() => {
    if (request.nonceKey === 'random') return core_Hex.random(24)
    if (typeof request.nonceKey !== 'undefined')
      return encodeNumberish(request.nonceKey)
    return undefined
  })()
  if (nonceKey) request_rpc.nonceKey = nonceKey

  if (tempo) {
    request_rpc.type = toRpcType.tempo
    delete request_rpc.data
    delete request_rpc.input
    delete request_rpc.to
    delete request_rpc.value
  }

  return request_rpc
}

/**
 * Shims key data longer than 4 bytes into a 2-byte big-endian length hint
 * (the node's gas estimator only accepts 1, 2, or 4-byte key data).
 */
function shimKeyData(data: core_Hex.Hex): core_Hex.Hex {
  const byteLength = core_Hex.size(data)
  if (byteLength <= 4) return data
  return core_Hex.fromNumber(byteLength, { size: 2 })
}

/** Decodes an RPC signature into a recovered signature. */
function signatureFromRpc(signature: {
  r: core_Hex.Hex
  s: core_Hex.Hex
  v?: core_Hex.Hex | undefined
  yParity: core_Hex.Hex
}) {
  const v = signature.v ? Number(signature.v) : undefined
  let yParity = signature.yParity ? Number(signature.yParity) : undefined
  if (typeof v === 'number' && typeof yParity !== 'number') {
    if (v === 0 || v === 27) yParity = 0
    else if (v === 1 || v === 28) yParity = 1
    else if (v >= 35) yParity = v % 2 === 0 ? 1 : 0
  }
  return {
    r: core_Hex.padLeft(signature.r, 32),
    s: core_Hex.padLeft(signature.s, 32),
    yParity: yParity as number,
  }
}

/** Encodes a recovered signature into an RPC signature. */
function signatureToRpc(signature: {
  r: core_Hex.Hex
  s: core_Hex.Hex
  yParity: number
}) {
  return {
    r: signature.r,
    s: signature.s,
    yParity: signature.yParity === 0 ? '0x0' : '0x1',
  } as const
}
