import * as Errors from '../core/Errors.js'
import { overrides, type Primitives } from '../core/internal/leanSphincs.js'
import type * as internal from './internal/instantiate.js'
import * as leansphincs from './internal/leansphincs.js'

export { MemoryError } from './internal/instantiate.js'

const privateKeySize = 32
const publicKeySize = 36
const payloadSize = 36
const signatureSize = 5646

/**
 * Compiles a WASM implementation of [`LeanSphincs`](/api/LeanSphincs), without
 * installing it. Use {@link install} to route `LeanSphincs` through it.
 *
 * The C follows `formal/Scheme/Spec.lean` of ethereum/lean-sphincs and hashes
 * two Keccak lanes at once with WASM SIMD. It runs about ten times faster
 * than the default TypeScript implementation.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox/wasm'
 *
 * const engine = await LeanSphincs.engine()
 * ```
 *
 * @returns The WASM implementation of the `LeanSphincs` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  const module = await leansphincs.load()

  return {
    getSigningKey(privateKey, options) {
      assertLength(privateKey, privateKeySize, 'private key')
      const { b } = options
      if (!Number.isInteger(b) || b < 0 || b > 18)
        throw new RangeError(`leanSPHINCS b must be from 0 to 18, got ${b}`)
      const signingKeySize = module.exports.leansphincs_signing_key_size(b)
      const size = privateKeySize + signingKeySize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const signingKeyPtr = privateKeyPtr + privateKeySize
      try {
        module.view().set(privateKey, privateKeyPtr)
        module.exports.leansphincs_keygen(privateKeyPtr, b, signingKeyPtr)
        return module
          .view()
          .slice(signingKeyPtr, signingKeyPtr + signingKeySize)
      } finally {
        module.exports.zero(privateKeyPtr, size)
      }
    },
    sign(payload, signingKey) {
      assertLength(payload, payloadSize, 'payload')
      const { length } = signingKey
      const b = signingKey[100] ?? 0xff
      if (b > 18 || length !== module.exports.leansphincs_signing_key_size(b))
        throw new RangeError('leanSPHINCS signing key is malformed')
      const size = length + payloadSize + signatureSize
      module.reserve(size)
      const signingKeyPtr = module.heapBase
      const payloadPtr = signingKeyPtr + length
      const signaturePtr = payloadPtr + payloadSize
      try {
        const memory = module.view()
        memory.set(signingKey, signingKeyPtr)
        memory.set(payload, payloadPtr)
        // The C checks the key again on the copy it reads.
        const status = module.exports.leansphincs_sign(
          signingKeyPtr,
          length,
          payloadPtr,
          signaturePtr,
        )
        if (status < 0)
          throw new RangeError('leanSPHINCS signing key is malformed')
        if (status !== 1)
          throw new Errors.BaseError(
            'No randomizer or WOTS+C counter in 2^32 attempts.',
          )
        return module.view().slice(signaturePtr, signaturePtr + signatureSize)
      } finally {
        module.exports.zero(signingKeyPtr, size)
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
  type ReturnType = Primitives

  type ErrorType =
    | Errors.BaseError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`LeanSphincs`](/api/LeanSphincs) key generation, signature, and
 * verification through it, including calls made through `ox` by other
 * libraries.
 *
 * Call this once, during startup.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { LeanSphincs } from 'ox'
 * import { LeanSphincs as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.LeanSphincs = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default TypeScript implementation of
 * [`LeanSphincs`](/api/LeanSphincs).
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox/wasm'
 *
 * LeanSphincs.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.LeanSphincs
}

function assertLength(value: Uint8Array, length: number, name: string): void {
  if (value.length !== length)
    throw new RangeError(
      `leanSPHINCS ${name} must be ${length} bytes, got ${value.length}`,
    )
}
