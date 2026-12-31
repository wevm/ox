/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_FrameProof from '../core/FrameProof.js'
import * as z_Address from './Address.js'
import * as z_Frame from './Frame.js'
import * as z_FrameRequest from './FrameRequest.js'
import * as z_Hex from './Hex.js'
import * as z from 'zod/mini'

/** Decoded frame proof schema. */
export const Decoded: z.ZodMiniType<
  core_FrameProof.FrameProof,
  core_FrameProof.FrameProof
> = /* @__PURE__ */ z
  .object(fields(z.bigint()))
  .check(z.refine(core_FrameProof.validate, 'Invalid frame proof'))

/** RPC proof frame schema. */
export const Rpc: typeof z_Frame.Rpc = /* @__PURE__ */ z
  .object(z_Frame.Rpc.shape)
  .check(z.refine(validRpc, 'Invalid frame proof'))

/** Codec between RPC proof frames and decoded frame proofs. */
export const FrameProof = z.codec(Rpc, Decoded, {
  decode: core_FrameProof.fromRpc,
  encode: core_FrameProof.toRpc,
})

/** Decoded frame proof schema accepting a numberish execution gas budget. */
export const DecodedToRpc = /* @__PURE__ */ z
  .object(
    fields(
      z.union([
        z_Hex.Hex,
        /* @__PURE__ */ z.bigint(),
        /* @__PURE__ */ z.number(),
      ]),
    ),
  )
  .check(
    z.refine((value) => {
      try {
        core_FrameProof.fromRpc(core_FrameProof.toRpc(value))
        return true
      } catch {
        return false
      }
    }, 'Invalid frame proof'),
  )

/** Encode-only frame proof codec accepting a numberish execution gas budget. */
export const FrameProofToRpc = z.codec(Rpc, DecodedToRpc, {
  decode: core_FrameProof.fromRpc,
  encode: core_FrameProof.toRpc,
})

const requestRpc: typeof z_FrameRequest.FrameRequest.def.in = /* @__PURE__ */ z
  .object(z_FrameRequest.FrameRequest.def.in.shape)
  .check(z.refine(validRpc, 'Invalid frame proof'))

/** Codec between request proof frames and decoded frame proofs, preserving an omitted execution gas budget. */
export const FrameProofRequest = z.codec(requestRpc, Decoded, {
  decode: core_FrameProof.fromRpc,
  encode: toRequestRpc,
})

/** Encode-only request frame proof codec accepting a numberish execution gas budget. */
export const FrameProofRequestToRpc = z.codec(requestRpc, DecodedToRpc, {
  decode: core_FrameProof.fromRpc,
  encode: toRequestRpc,
})

// @__NO_SIDE_EFFECTS__
function fields<uint extends z.ZodMiniType>(uint: uint) {
  return {
    executionGas: z.optional(uint),
    key: z_Hex.Hex,
    message: z.optional(z_Hex.Hex),
    proof: z_Hex.Hex,
    verifier: z.optional(z_Address.Address),
    wide: z.optional(z.boolean()),
  }
}

function toRequestRpc(proof: core_FrameProof.toRpc.Input) {
  const { executionGas, ...rpc } = core_FrameProof.toRpc(proof)
  return proof.executionGas === undefined ? rpc : { ...rpc, executionGas }
}

function validRpc(value: core_FrameProof.fromRpc.Input) {
  try {
    core_FrameProof.fromRpc(value)
    return true
  } catch {
    return false
  }
}
