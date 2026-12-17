import * as Errors from '../../core/Errors.js'
import type * as MlDsa from '../../core/internal/mlDsa.js'
import {
  instantiate,
  memoize,
  type Module as WasmModule,
} from './instantiate.js'

/**
 * Exports of one ML-DSA module. Each module prefixes its functions with its
 * parameter set, such as `mldsa44_sign`.
 */
export type Exports = Record<string, unknown> & {
  zero(pointer: number, length: number): void
}

/** Instantiated ML-DSA module. */
export type Module = WasmModule<Exports>

type GetPublicKey = (seed: number, publicKey: number) => number
type Sign = (
  seed: number,
  message: number,
  messageSize: number,
  context: number,
  contextSize: number,
  random: number,
  signature: number,
) => number
type Verify = (
  signature: number,
  message: number,
  messageSize: number,
  context: number,
  contextSize: number,
  publicKey: number,
) => number

/** An ML-DSA parameter set and the module compiled for it. */
export type Parameters = {
  /** Instantiates the parameter set's module, once. */
  load: () => Promise<Module>
  /** Display name, used in error messages, such as `ML-DSA-44`. */
  name: string
  /** Prefix of the module's exports, such as `mldsa44`. */
  prefix: string
  /** Public key size, in bytes. */
  publicKeySize: number
  /** Signature size, in bytes. */
  signatureSize: number
}

const privateKeySize = 32
const randomSize = 32
const maxContextSize = 255

/**
 * Returns a loader that instantiates the base64-encoded ML-DSA module once.
 *
 * @internal
 */
export function loader(wasmBase64: string): () => Promise<Module> {
  return memoize(() => instantiate<Exports>(wasmBase64))
}

/**
 * Builds the WASM `getPublicKey`, `sign`, and `verify` primitives of one
 * ML-DSA parameter set over its instantiated module.
 *
 * Private keys cross the boundary as the 32-byte FIPS 204 seed. Random key
 * generation remains on Ox's host-backed default implementation.
 *
 * @internal
 */
export async function engine(
  parameters: Parameters,
): Promise<engine.ReturnType> {
  const { load, name, prefix, publicKeySize, signatureSize } = parameters
  const module = await load()
  const { exports } = module
  const getPublicKey = exports[`${prefix}_get_public_key`] as GetPublicKey
  const sign = exports[`${prefix}_sign`] as Sign
  const verify = exports[`${prefix}_verify`] as Verify

  function assertLength(value: Uint8Array, length: number, label: string) {
    if (value.length !== length)
      throw new RangeError(
        `${name} ${label} must be ${length} bytes, got ${value.length}`,
      )
  }

  function assertContextLength(context: Uint8Array) {
    if (context.length > maxContextSize)
      throw new RangeError(
        `${name} context must be at most ${maxContextSize} bytes, got ${context.length}`,
      )
  }

  return {
    getPublicKey(privateKey) {
      assertLength(privateKey, privateKeySize, 'private key')
      const size = privateKeySize + publicKeySize
      module.reserve(size)
      const privateKeyPtr = module.heapBase
      const publicKeyPtr = privateKeyPtr + privateKeySize
      try {
        module.view().set(privateKey, privateKeyPtr)
        if (getPublicKey(privateKeyPtr, publicKeyPtr) !== 1)
          throw new InvalidInputError({ name, operation: 'getPublicKey' })
        return module.view().slice(publicKeyPtr, publicKeyPtr + publicKeySize)
      } finally {
        exports.zero(privateKeyPtr, size)
      }
    },
    sign(payload, privateKey, options) {
      assertLength(privateKey, privateKeySize, 'private key')
      const context = options.context ?? new Uint8Array(0)
      assertContextLength(context)
      // FIPS 204 hedged signing draws 32 bytes of randomness; the
      // deterministic variant pins them to zero.
      const random = (() => {
        if (options.extraEntropy === true)
          return crypto.getRandomValues(new Uint8Array(randomSize))
        if (options.extraEntropy === false) return new Uint8Array(randomSize)
        return options.extraEntropy
      })()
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
          sign(
            privateKeyPtr,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            randomPtr,
            signaturePtr,
          ) !== 1
        )
          throw new InvalidInputError({ name, operation: 'sign' })
        return module.view().slice(signaturePtr, signaturePtr + signatureSize)
      } finally {
        exports.zero(privateKeyPtr, size)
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
          verify(
            signaturePtr,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            publicKeyPtr,
          ) === 1
        )
      } finally {
        exports.zero(signaturePtr, size)
      }
    },
  }
}

export declare namespace engine {
  /** Every ML-DSA primitive the WASM implementation provides. */
  type ReturnType = Pick<MlDsa.Primitives, 'getPublicKey' | 'sign' | 'verify'>
}

/**
 * Thrown when mldsa-native rejects an input or fails to produce a signature.
 */
export class InvalidInputError extends Errors.BaseError {
  override readonly name = 'MlDsa.InvalidInputError'

  constructor({ name, operation }: { name: string; operation: string }) {
    super(`WASM ${name} ${operation} received invalid input.`)
  }
}
