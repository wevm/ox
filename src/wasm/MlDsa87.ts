import * as Errors from '../core/Errors.js'
import { overrides, type Primitives } from '../core/internal/mlDsa87.js'
import type * as internal from './internal/instantiate.js'
import * as mldsa87 from './internal/mldsa87.js'

export { MemoryError } from './internal/instantiate.js'

const privateKeySize = 32
const publicKeySize = 2592
const signatureSize = 4627
const randomSize = 32
const maxContextSize = 255

/**
 * Compiles WASM implementations of selected [`MlDsa87`](/api/MlDsa87)
 * primitives, without installing them.
 *
 * Random key generation remains on Ox's host-backed default implementation.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox/wasm'
 *
 * const engine = await MlDsa87.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `MlDsa87` slot.
 */
export async function engine(): Promise<engine.ReturnType> {
  const module = await mldsa87.load()

  return {
    getPublicKey(privateKey) {
      assertLength(privateKey, privateKeySize, 'private key')
      const size = privateKeySize + publicKeySize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const publicKeyPtr = privateKeyPtr + privateKeySize
      try {
        module.view().set(privateKey, privateKeyPtr)
        if (
          module.exports.mldsa87_get_public_key(privateKeyPtr, publicKeyPtr) !==
          1
        )
          throw new InvalidInputError({ operation: 'getPublicKey' })
        return module.view().slice(publicKeyPtr, publicKeyPtr + publicKeySize)
      } finally {
        module.exports.zero(privateKeyPtr, size)
      }
    },
    sign(payload, privateKey, options) {
      assertLength(privateKey, privateKeySize, 'private key')
      const context = options.context ?? new Uint8Array(0)
      assertContextLength(context)
      // FIPS 204 hedged signing draws 32 bytes of randomness; the
      // deterministic variant pins them to zero.
      const random =
        options.extraEntropy === true
          ? crypto.getRandomValues(new Uint8Array(randomSize))
          : options.extraEntropy === false
            ? new Uint8Array(randomSize)
            : options.extraEntropy
      assertLength(random, randomSize, 'extra entropy')
      const size =
        privateKeySize +
        randomSize +
        context.length +
        payload.length +
        signatureSize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const randomPtr = privateKeyPtr + privateKeySize
      const contextPtr = randomPtr + randomSize
      const payloadPtr = contextPtr + context.length
      const signaturePtr = payloadPtr + payload.length
      try {
        const memory = module.view()
        memory.set(privateKey, privateKeyPtr)
        memory.set(random, randomPtr)
        memory.set(context, contextPtr)
        memory.set(payload, payloadPtr)
        if (
          module.exports.mldsa87_sign(
            privateKeyPtr,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            randomPtr,
            signaturePtr,
          ) !== 1
        )
          throw new InvalidInputError({ operation: 'sign' })
        return module.view().slice(signaturePtr, signaturePtr + signatureSize)
      } finally {
        module.exports.zero(privateKeyPtr, size)
      }
    },
    verify(signature, payload, publicKey, options) {
      assertLength(publicKey, publicKeySize, 'public key')
      const context = options.context ?? new Uint8Array(0)
      assertContextLength(context)
      // A malformed signature is a verification failure, not an error.
      if (signature.length !== signatureSize) return false
      const size =
        signatureSize + context.length + payload.length + publicKeySize
      module.reserve(size)
      const signaturePtr = module.heapBase
      const contextPtr = signaturePtr + signatureSize
      const payloadPtr = contextPtr + context.length
      const publicKeyPtr = payloadPtr + payload.length
      try {
        const memory = module.view()
        memory.set(signature, signaturePtr)
        memory.set(context, contextPtr)
        memory.set(payload, payloadPtr)
        memory.set(publicKey, publicKeyPtr)
        return (
          module.exports.mldsa87_verify(
            signaturePtr,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            publicKeyPtr,
          ) === 1
        )
      } finally {
        module.exports.zero(signaturePtr, size)
      }
    },
  }
}

export declare namespace engine {
  /** Every `MlDsa87` primitive this module implements. */
  type ReturnType = {
    [key in 'getPublicKey' | 'sign' | 'verify']-?: NonNullable<Primitives[key]>
  }

  type ErrorType =
    | InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`MlDsa87`](/api/MlDsa87) public key derivation, signature, and verification
 * through it, including calls made through `ox` by other libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { MlDsa87 } from 'ox'
 * import { MlDsa87 as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * MlDsa87.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.MlDsa87 = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox/wasm'
 *
 * MlDsa87.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.MlDsa87
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}

function assertLength(value: Uint8Array, length: number, name: string): void {
  if (value.length !== length)
    throw new RangeError(
      `ML-DSA-87 ${name} must be ${length} bytes, got ${value.length}`,
    )
}

function assertContextLength(context: Uint8Array): void {
  if (context.length > maxContextSize)
    throw new RangeError(
      `ML-DSA-87 context must be at most ${maxContextSize} bytes, got ${context.length}`,
    )
}

/**
 * Thrown when mldsa-native rejects an input or fails to produce a signature.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox/wasm'
 *
 * try {
 *   const engine = await MlDsa87.engine()
 *   engine.getPublicKey(new Uint8Array(32))
 * } catch (error) {
 *   if (error instanceof MlDsa87.InvalidInputError)
 *     console.error(error.message)
 * }
 * ```
 */
export class InvalidInputError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidInputError'

  constructor({ operation }: { operation: string }) {
    super(`WASM ML-DSA-87 ${operation} received invalid input.`)
  }
}
