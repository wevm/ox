/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_AccountConfig from '../../tempo/AccountConfig.js'
import * as core_AccountSimulation from '../../tempo/AccountSimulation.js'
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import * as z from 'zod/mini'
import * as z_AccountConfig from './AccountConfig.js'
import * as z_SignatureEnvelope from './SignatureEnvelope.js'

const PrimitiveApproval = z.strictObject({
  keyData: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyType: /* @__PURE__ */ z.optional(z_SignatureEnvelope.Type),
  owner: z_Address.Address,
})

// The node names an SLH-DSA-SHAKE-128s key `slhDsa128s`.
const PrimitiveApprovalRpc = z.strictObject({
  keyData: /* @__PURE__ */ z.optional(z_Hex.Hex),
  keyType: /* @__PURE__ */ z.optional(
    /* @__PURE__ */ z.union([
      /* @__PURE__ */ z.literal('secp256k1'),
      /* @__PURE__ */ z.literal('p256'),
      /* @__PURE__ */ z.literal('webAuthn'),
      /* @__PURE__ */ z.literal('slhDsa128s'),
      /* @__PURE__ */ z.literal('mlDsa65'),
    ]),
  ),
  owner: z_Address.Address,
})

/** Account simulation spec schema. */
export const Domain = z.object({
  approvals: /* @__PURE__ */ z.readonly(
    /* @__PURE__ */ z
      .array(PrimitiveApproval)
      .check(/* @__PURE__ */ z.maxLength(core_AccountConfig.maxSignatures)),
  ),
  config: z_AccountConfig.Config,
  signer: /* @__PURE__ */ z.optional(z_Address.Address),
})

const Rpc_ = /* @__PURE__ */ z
  .object({
    approvals: /* @__PURE__ */ z.readonly(
      /* @__PURE__ */ z
        .array(PrimitiveApprovalRpc)
        .check(/* @__PURE__ */ z.maxLength(core_AccountConfig.maxSignatures)),
    ),
    config: z_Hex.Hex,
    signer: /* @__PURE__ */ z.optional(z_Address.Address),
  })
  .check(
    z.refine((value) => {
      try {
        core_AccountSimulation.fromRpc(value)
        return true
      } catch {
        return false
      }
    }, 'expected valid account simulation spec'),
  )

/** Codec decoding an RPC account simulation spec into its domain representation. */
export const AccountSimulation = z.codec(Rpc_, Domain, {
  decode: (value) => core_AccountSimulation.fromRpc(value),
  encode: (value) => core_AccountSimulation.toRpc(value),
})

/** RPC account simulation spec schema. */
export const Rpc = Rpc_
