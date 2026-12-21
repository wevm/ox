/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import type * as core_FrameProof from '../../core/FrameProof.js'
import * as Hex from '../../core/Hex.js'
import * as FrameNonce from '../../core/internal/frameNonce.js'
import * as Quantity from '../../core/internal/quantity.js'
import type { Compute } from '../../core/internal/types.js'
import { quantityHex, uintBigint, uintNumber } from './Integer.js'
import * as z from 'zod/mini'

export const chainId = z.codec(
  quantityHex(),
  z.union([/* @__PURE__ */ uintNumber(), /* @__PURE__ */ uintBigint()]),
  {
    decode(value) {
      const id = /* @__PURE__ */ Hex.toBigInt(value)
      return id <= /* @__PURE__ */ BigInt(Number.MAX_SAFE_INTEGER)
        ? /* @__PURE__ */ Number(id)
        : id
    },
    encode: (value) => Hex.fromNumber(value),
  },
)

export const chainIdToRpc = z.codec(
  quantityHex(),
  z.union([
    /* @__PURE__ */ quantityHex(),
    /* @__PURE__ */ uintNumber(),
    /* @__PURE__ */ uintBigint(),
  ]),
  {
    decode: (value) => z.decode(chainId, value),
    encode: (value) => Quantity.fromNumberish(value),
  },
)

export const nonceKeysRpc = /* @__PURE__ */ z
  .readonly(z.array(quantityHex(256)))
  .check(
    z.refine((keys) => {
      try {
        FrameNonce.fromRpc(keys)
        return true
      } catch {
        return false
      }
    }, 'Invalid nonce keys'),
  )

export const nonceKeys = z.codec(
  nonceKeysRpc,
  z.readonly(z.array(uintBigint(256))),
  {
    decode: (keys) => FrameNonce.fromRpc(keys),
    encode: (keys) => FrameNonce.toRpc(keys),
  },
)

export const nonceKeysToRpc = z.codec(
  nonceKeysRpc,
  z.readonly(
    z.array(
      z.union([
        /* @__PURE__ */ quantityHex(256),
        /* @__PURE__ */ uintBigint(256),
        /* @__PURE__ */ uintNumber(),
      ]),
    ),
  ),
  {
    decode: (keys) => FrameNonce.fromRpc(keys),
    encode: (keys) => FrameNonce.toRpc(keys),
  },
)

export function validNonce(value: {
  nonceKeys?: readonly (Hex.Hex | bigint | number)[] | undefined
  nonce?: Hex.Hex | bigint | number | undefined
}): boolean {
  if (value.nonceKeys === undefined) return true
  try {
    FrameNonce.toRpc(value.nonceKeys, value.nonce)
    return true
  } catch {
    return false
  }
}

type Proofs<output> = output extends {
  frames: readonly (infer frame)[]
}
  ? Compute<
      Omit<output, 'frames'> & {
        frames: readonly Exclude<frame, core_FrameProof.FrameProof<any>>[]
        proofs?:
          | readonly Extract<frame, core_FrameProof.FrameProof<any>>[]
          | undefined
      }
    >
  : output extends { frames?: readonly (infer frame)[] | undefined }
    ? Compute<
        Omit<output, 'frames'> & {
          frames?:
            | readonly Exclude<frame, core_FrameProof.FrameProof<any>>[]
            | undefined
          proofs?:
            | readonly Extract<frame, core_FrameProof.FrameProof<any>>[]
            | undefined
        }
      >
    : never

/**
 * Moves the leading proof frames of a schema's decoded `frames` into `proofs`, when
 * there are any, and back when encoding. Decode `frames` with a union that tries the proof codec first.
 */
// @__NO_SIDE_EFFECTS__
export function withProofs<
  schema extends z.ZodMiniType<{
    frames?: readonly unknown[] | undefined
  }>,
>(schema: schema) {
  type output = z.output<schema>
  return z.pipe(
    schema,
    z.codec(z.custom<output>(), z.custom<Proofs<output>>(), {
      decode(value, ctx) {
        if (value.frames === undefined) return value as never
        const isProof = (frame: unknown) =>
          typeof frame === 'object' && frame !== null && 'key' in frame
        const index = value.frames.findIndex((frame) => !isProof(frame))
        const count = index === -1 ? value.frames.length : index
        const frames = value.frames.slice(count)
        if (frames.some(isProof))
          ctx.issues.push({
            code: 'custom',
            input: value,
            message: 'Proof frames must lead the frame list',
          })
        return {
          ...value,
          frames,
          ...(count ? { proofs: value.frames.slice(0, count) } : {}),
        } as never
      },
      encode(value) {
        const { proofs, ...rest } = value as {
          frames?: readonly unknown[] | undefined
          proofs?: readonly unknown[] | undefined
        }
        if (proofs === undefined) return rest as never
        return { ...rest, frames: [...proofs, ...(rest.frames ?? [])] } as never
      },
    }),
  )
}
