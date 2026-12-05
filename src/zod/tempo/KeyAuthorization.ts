/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_KeyAuthorization from '../../tempo/KeyAuthorization.js'
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import {
  uintBigintNumberish,
  uintNumberNumberish,
} from '../internal/Integer.js'
import * as z from 'zod/mini'
import * as z_SignatureEnvelope from './SignatureEnvelope.js'

/** RPC token spending limit schema. */
export const RpcTokenLimit = z.object({
  limit: z_Hex.Hex,
  period: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.nullable(z_Hex.Hex)),
  token: z_Address.Address,
})

/** RPC selector rule schema. */
export const RpcSelectorRule = z.object({
  recipients: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(
      /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Address.Address)),
    ),
  ),
  selector: z_Hex.Hex,
})

/** RPC call scope schema. */
export const RpcCallScope = z.object({
  selectorRules: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(
      /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(RpcSelectorRule)),
    ),
  ),
  target: z_Address.Address,
})

/** RPC key authorization schema. */
export const Rpc = z.object({
  account: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(z_Address.Address),
  ),
  allowedCalls: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(
      /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(RpcCallScope)),
    ),
  ),
  chainId: z_Hex.Hex,
  expiry: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.nullable(z_Hex.Hex)),
  isAdmin: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(/* @__PURE__ */ z.boolean()),
  ),
  keyId: z_Address.Address,
  keyType: /* @__PURE__ */ z.union([
    /* @__PURE__ */ z.literal('secp256k1'),
    /* @__PURE__ */ z.literal('p256'),
    /* @__PURE__ */ z.literal('webAuthn'),
    /* @__PURE__ */ z.literal('slhDsa128'),
    /* @__PURE__ */ z.literal('slhDsa128s'),
    /* @__PURE__ */ z.literal('configurableAccount'),
  ]),
  limits: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.nullable(
      /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(RpcTokenLimit)),
    ),
  ),
  signature: /* @__PURE__ */ z.union([
    z_SignatureEnvelope.Secp256k1Rpc,
    z_SignatureEnvelope.P256Rpc,
    z_SignatureEnvelope.WebAuthnRpc,
    z_SignatureEnvelope.SlhDsa128Rpc,
    z_SignatureEnvelope.ConfigurableRpc,
  ]),
  witness: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.nullable(z_Hex.Hex)),
})

/** Token spending limit schema. */
export const TokenLimit = z.object({
  limit: /* @__PURE__ */ z.bigint(),
  period: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  token: z_Address.Address,
})

/** Encode-only token spending limit schema accepting numberish `toRpc` inputs. */
export const TokenLimitToRpc = z.object({
  limit: /* @__PURE__ */ uintBigintNumberish(),
  period: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintNumberNumberish()),
  token: z_Address.Address,
})

/** Call scope schema. */
export const Scope = /* @__PURE__ */ z
  .object({
    address: z_Address.Address,
    recipients: /* @__PURE__ */ z.optional(
      /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(z_Address.Address)),
    ),
    selector: /* @__PURE__ */ z.optional(
      /* @__PURE__ */ z.union([z_Hex.Hex, /* @__PURE__ */ z.string()]),
    ),
  })
  .check(
    z.refine(
      (value) => Boolean(value.selector) || !value.recipients?.length,
      'recipients require a selector',
    ),
  )

const domainShape = {
  address: z_Address.Address,
  chainId: /* @__PURE__ */ z.bigint(),
  expiry: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.number()),
  limits: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(TokenLimit)),
  ),
  scopes: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(Scope)),
  ),
  signature: /* @__PURE__ */ z.union([
    z_SignatureEnvelope.Secp256k1,
    z_SignatureEnvelope.P256,
    z_SignatureEnvelope.WebAuthn,
    z_SignatureEnvelope.SlhDsa128,
    z_SignatureEnvelope.Configurable,
  ]),
  type: /* @__PURE__ */ z.union([
    /* @__PURE__ */ z.literal('secp256k1'),
    /* @__PURE__ */ z.literal('p256'),
    /* @__PURE__ */ z.literal('webAuthn'),
    /* @__PURE__ */ z.literal('slhDsa128'),
    /* @__PURE__ */ z.literal('configurable'),
  ]),
  witness: /* @__PURE__ */ z.optional(z_Hex.Hex),
}

/** Decoded key authorization schema. */
export const Domain = z.object({
  ...domainShape,
  account: /* @__PURE__ */ z.optional(z_Address.Address),
  isAdmin: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.boolean()),
})

const domainToRpcShape = {
  ...domainShape,
  chainId: /* @__PURE__ */ uintBigintNumberish(),
  expiry: /* @__PURE__ */ z.optional(/* @__PURE__ */ uintNumberNumberish()),
  limits: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(TokenLimitToRpc)),
  ),
}

/** Encode-only decoded key authorization schema accepting numberish `toRpc` inputs. */
export const DomainToRpc = z.object({
  ...domainToRpcShape,
  account: /* @__PURE__ */ z.optional(z_Address.Address),
  isAdmin: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.boolean()),
})

/** Codec decoding an RPC key authorization into a signed key authorization. */
export const KeyAuthorization = z.codec(Rpc, Domain, {
  decode: (value) => core_KeyAuthorization.fromRpc(value as never) as never,
  encode: (value) => core_KeyAuthorization.toRpc(value as never) as never,
})

/** Encode-only key authorization codec accepting numberish `toRpc` inputs. */
export const KeyAuthorizationToRpc = z.codec(Rpc, DomainToRpc, {
  decode: (value) => core_KeyAuthorization.fromRpc(value as never) as never,
  encode: (value) => core_KeyAuthorization.toRpc(value as never) as never,
})

/** Signed key authorization schema. */
export const Signed = KeyAuthorization

/** Encode-only signed key authorization schema accepting numberish `toRpc` inputs. */
export const SignedToRpc = KeyAuthorizationToRpc
