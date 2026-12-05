/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import * as z_Number from '../Number.js'
import * as z_Uint from '../Uint.js'
import * as z from 'zod/mini'
import * as z_SignatureEnvelope from './SignatureEnvelope.js'

const slhDsaAuthorizationMessage =
  'SLH-DSA signatures are not supported in EIP-7702 authorizations.'

const isSupportedAuthorizationSignature = (value: string | { type: string }) =>
  typeof value === 'string' ||
  (value.type !== 'slhDsa128' &&
    value.type !== 'slhDsa128s' &&
    value.type !== 'slhDsa256')

const AuthorizationSignatureRpc = /* @__PURE__ */ z_SignatureEnvelope.Rpc.check(
  /* @__PURE__ */ z.refine(
    isSupportedAuthorizationSignature,
    slhDsaAuthorizationMessage,
  ),
)

const AuthorizationSignatureDomain =
  /* @__PURE__ */ z_SignatureEnvelope.Domain.check(
    /* @__PURE__ */ z.refine(
      isSupportedAuthorizationSignature,
      slhDsaAuthorizationMessage,
    ),
  )

const AuthorizationSignature = z.codec(
  AuthorizationSignatureRpc,
  AuthorizationSignatureDomain,
  {
    decode: (value, ctx) => {
      if (!isSupportedAuthorizationSignature(value)) {
        ctx.issues.push({
          code: 'custom',
          input: value,
          message: slhDsaAuthorizationMessage,
        })
        return z.NEVER
      }
      return z.decode(
        z_SignatureEnvelope.SignatureEnvelope,
        value as never,
      ) as never
    },
    encode: (value, ctx) => {
      if (!isSupportedAuthorizationSignature(value)) {
        ctx.issues.push({
          code: 'custom',
          input: value,
          message: slhDsaAuthorizationMessage,
        })
        return z.NEVER
      }
      return z.encode(
        z_SignatureEnvelope.SignatureEnvelope,
        value as never,
      ) as never
    },
  },
)

/** Unsigned AA authorization schema. */
export const Unsigned = z.object({
  address: z_Address.Address,
  chainId: z_Number.Number,
  nonce: z_Uint.Uint,
  signature: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.undefined()),
})

/** Encode-only unsigned AA authorization schema accepting numberish `toRpc` inputs. */
export const UnsignedToRpc = z.object({
  address: z_Address.Address,
  chainId: z_Number.NumberToRpc,
  nonce: z_Uint.UintToRpc,
  signature: /* @__PURE__ */ z.optional(/* @__PURE__ */ z.undefined()),
})

/** Signed AA authorization schema. */
export const Signed = z.object({
  address: z_Address.Address,
  chainId: z_Number.Number,
  nonce: z_Uint.Uint,
  signature: AuthorizationSignature,
})

/** Encode-only signed AA authorization schema accepting numberish `toRpc` inputs. */
export const SignedToRpc = z.object({
  address: z_Address.Address,
  chainId: z_Number.NumberToRpc,
  nonce: z_Uint.UintToRpc,
  signature: AuthorizationSignature,
})

/** Decoded signed AA authorization schema. */
export const Domain = z.object({
  address: z_Address.Address,
  chainId: /* @__PURE__ */ z.number(),
  nonce: /* @__PURE__ */ z.bigint(),
  signature: AuthorizationSignatureDomain,
})

/** Decoded signed AA authorization list schema. */
export const DomainList = z.readonly(z.array(Domain))

/** AA authorization schema. */
export const AuthorizationTempo = z.union([Signed, Unsigned])

/** Encode-only AA authorization schema accepting numberish `toRpc` inputs. */
export const AuthorizationTempoToRpc = z.union([SignedToRpc, UnsignedToRpc])

/** AA authorization list schema. */
export const List = z.readonly(z.array(AuthorizationTempo))

/** Encode-only AA authorization list schema accepting numberish `toRpc` inputs. */
export const ListToRpc = z.readonly(z.array(AuthorizationTempoToRpc))

/** Signed AA authorization list schema. */
export const ListSigned = z.readonly(z.array(Signed))

/** Encode-only signed AA authorization list schema accepting numberish `toRpc` inputs. */
export const ListSignedToRpc = z.readonly(z.array(SignedToRpc))

/** RPC AA authorization schema. */
export const Rpc = z.object({
  address: z_Address.Address,
  chainId: z_Hex.Hex,
  nonce: z_Hex.Hex,
  signature: AuthorizationSignatureRpc,
})

/** RPC AA authorization list schema. */
export const ListRpc = z.readonly(z.array(Rpc))

/** Unsigned AA authorization tuple schema. */
export const TupleUnsigned = z.readonly(
  z.tuple([z_Hex.Hex, z_Address.Address, z_Hex.Hex]),
)

/** Signed AA authorization tuple schema. */
export const TupleSigned = z.readonly(
  z.tuple([z_Hex.Hex, z_Address.Address, z_Hex.Hex, z_Hex.Hex]),
)

/** AA authorization tuple schema. */
export const Tuple = z.union([TupleSigned, TupleUnsigned])

/** AA authorization tuple list schema. */
export const TupleList = z.readonly(z.array(Tuple))

/** Signed AA authorization tuple list schema. */
export const TupleListSigned = z.readonly(z.array(TupleSigned))
