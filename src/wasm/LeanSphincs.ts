import type * as Engine from '../core/Engine.js'
import * as Errors from '../core/Errors.js'
import type * as internal from './internal/instantiate.js'
import * as leansphincs from './internal/leansphincs.js'

export * from '../core/LeanSphincs.js'
export { MemoryError } from './internal/instantiate.js'

const privateKeySize = 32
const publicKeySize = 32
const payloadSize = 32
const signatureSize = 7740

/**
 * Compiles a WASM implementation of [`LeanSphincs`](/api/LeanSphincs), without
 * installing it.
 *
 * The C follows the algorithm that `proofs/lean` models and proves equal to
 * EIP-8504's Lean specification. It runs more than ten times faster than
 * the default TypeScript implementation.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { LeanSphincs } from 'ox/wasm'
 *
 * await Engine.install({ LeanSphincs: LeanSphincs.engine() })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @returns The WASM implementation of the `LeanSphincs` slot.
 */
export async function engine(): Promise<engine.ReturnType> {
  const module = await leansphincs.load()

  return {
    getPublicKey(privateKey) {
      assertLength(privateKey, privateKeySize, 'private key')
      const size = privateKeySize + publicKeySize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const publicKeyPtr = privateKeyPtr + privateKeySize
      try {
        module.view().set(privateKey, privateKeyPtr)
        module.exports.leansphincs_get_public_key(privateKeyPtr, publicKeyPtr)
        return module.view().slice(publicKeyPtr, publicKeyPtr + publicKeySize)
      } finally {
        module.exports.zero(privateKeyPtr, size)
      }
    },
    sign(payload, privateKey) {
      assertLength(payload, payloadSize, 'payload')
      assertLength(privateKey, privateKeySize, 'private key')
      const size = privateKeySize + payloadSize + signatureSize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const payloadPtr = privateKeyPtr + privateKeySize
      const signaturePtr = payloadPtr + payloadSize
      try {
        const memory = module.view()
        memory.set(privateKey, privateKeyPtr)
        memory.set(payload, payloadPtr)
        if (
          module.exports.leansphincs_sign(
            privateKeyPtr,
            payloadPtr,
            signaturePtr,
          ) !== 1
        )
          // EIP-8504 puts the chance of this below `exp(-2^18)`.
          throw new Errors.BaseError(
            'No admissible WOTS+C encoding in 2^32 counters.',
          )
        return module.view().slice(signaturePtr, signaturePtr + signatureSize)
      } finally {
        module.exports.zero(privateKeyPtr, size)
      }
    },
    verify(signature, payload, publicKey) {
      // A malformed input is a verification failure, not an error.
      if (
        signature.length !== signatureSize ||
        payload.length !== payloadSize ||
        publicKey.length !== publicKeySize
      )
        return false
      const size = publicKeySize + payloadSize + signatureSize
      module.reserve(size)
      const publicKeyPtr = module.heapBase
      const payloadPtr = publicKeyPtr + publicKeySize
      const signaturePtr = payloadPtr + payloadSize
      try {
        const memory = module.view()
        memory.set(publicKey, publicKeyPtr)
        memory.set(payload, payloadPtr)
        memory.set(signature, signaturePtr)
        return (
          module.exports.leansphincs_verify(
            publicKeyPtr,
            payloadPtr,
            signaturePtr,
          ) === 1
        )
      } finally {
        module.exports.zero(publicKeyPtr, size)
      }
    },
  }
}

export declare namespace engine {
  /** Every `LeanSphincs` primitive this module implements. */
  type ReturnType = {
    [key in 'getPublicKey' | 'sign' | 'verify']-?: NonNullable<
      Engine.LeanSphincs[key]
    >
  }

  type ErrorType =
    | Errors.BaseError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

function assertLength(value: Uint8Array, length: number, name: string): void {
  if (value.length !== length)
    throw new RangeError(
      `leanSPHINCS ${name} must be ${length} bytes, got ${value.length}`,
    )
}
