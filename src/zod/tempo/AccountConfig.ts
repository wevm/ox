/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_AccountConfig from '../../tempo/AccountConfig.js'
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import * as z from 'zod/mini'

/** Account config format tag schema (`0` for `configV0`, `1` for `configV1`). */
export const Format = z.union([
  /* @__PURE__ */ z.literal(0),
  /* @__PURE__ */ z.literal(1),
])

/** Account config owner schema (20-byte address or 32-byte owner ID). */
export const Owner = z.object({
  owner: /* @__PURE__ */ z.union([z_Address.Address, z_Hex.Hex32]),
  weight: /* @__PURE__ */ z.number(),
})

/** Account configuration domain schema. */
export const Config = /* @__PURE__ */ z
  .object({
    format: /* @__PURE__ */ z.optional(Format),
    owners: /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(Owner)),
    salt: z_Hex.Hex,
    threshold: /* @__PURE__ */ z.number(),
    version: /* @__PURE__ */ z.bigint(),
  })
  .check(
    z.refine(
      (value) => core_AccountConfig.validate(value),
      'expected valid account configuration',
    ),
  )

/** Account configuration RPC schema. */
export const Rpc = /* @__PURE__ */ z
  .object({
    format: /* @__PURE__ */ z.optional(Format),
    owners: /* @__PURE__ */ z.readonly(/* @__PURE__ */ z.array(Owner)),
    salt: z_Hex.Hex,
    threshold: /* @__PURE__ */ z.number(),
    version: z_Hex.Hex,
  })
  .check(
    z.refine((value) => {
      try {
        core_AccountConfig.fromRpc(value)
        return true
      } catch {
        return false
      }
    }, 'expected valid account configuration'),
  )

/** Codec decoding an RPC account configuration into a domain configuration. */
export const AccountConfig = z.codec(Rpc, Config, {
  decode: (value) => core_AccountConfig.fromRpc(value),
  encode: (value) => core_AccountConfig.toRpc(value),
})
