import type * as Engine from '../../core/Engine.js'
import * as Errors from '../../core/Errors.js'
import { assertPrehash } from '../../core/internal/slhDsa.js'
import {
  instantiate,
  memoize,
  type Module as WasmModule,
} from './instantiate.js'
import { wasmBase64 } from './slhdsa.wasm.js'

export type Exports = {
  slhdsa_keygen(
    set: number,
    seed: number,
    secretKey: number,
    publicKey: number,
  ): number
  slhdsa_sign(
    set: number,
    secretKey: number,
    message: number,
    messageSize: number,
    context: number,
    contextSize: number,
    prehash: number,
    random: number,
    signature: number,
  ): number
  slhdsa_verify(
    set: number,
    signature: number,
    signatureSize: number,
    message: number,
    messageSize: number,
    context: number,
    contextSize: number,
    prehash: number,
    publicKey: number,
  ): number
  zero(pointer: number, length: number): void
}

/** Instantiated SLH-DSA module. */
export type Module = WasmModule<Exports>

/** Instantiates the SLH-DSA module once. */
export const load = memoize(() => instantiate<Exports>(wasmBase64))

/** A parameter set compiled into the SLH-DSA module. */
export type Parameters = {
  /** Ox's default `sign` and `verify`, for payloads above {@link maxPayloadSize}. */
  fallback: {
    sign: NonNullable<Engine.SlhDsa['sign']>
    verify: NonNullable<Engine.SlhDsa['verify']>
  }
  /** Display name, used in error messages. */
  name: string
  /** Security parameter `n`, in bytes. */
  n: number
  /** Parameter set index understood by the module's exports. */
  set: number
  /** Signature size, in bytes. */
  signatureSize: number
}

/** Prehash identifiers understood by the module's exports. */
const prehashes = {
  sha256: 1,
  sha512: 2,
  shake128: 3,
  shake256: 4,
} as const satisfies Record<Engine.SlhDsaPrehash, number>

const maxContextSize = 255

/**
 * Largest payload, in bytes, signed or verified in WASM. WASM memory grows to
 * fit each call and never shrinks, so larger payloads run on Ox's default
 * implementation instead of keeping that memory for the life of the process.
 *
 * @internal
 */
export const maxPayloadSize = 1_048_576

/** Module identifier for an optional prehash name; `0` is pure SLH-DSA. */
function toPrehash(prehash: Engine.SlhDsaPrehash | undefined): number {
  if (!prehash) return 0
  assertPrehash(prehash)
  return prehashes[prehash]
}

/**
 * Builds the WASM implementation of an SLH-DSA slot for one parameter set.
 *
 * @internal
 */
export async function engine(
  parameters: Parameters,
): Promise<engine.ReturnType> {
  const { fallback, n, name, set, signatureSize } = parameters
  const module = await load()
  const seedSize = 3 * n
  const secretKeySize = 4 * n
  const publicKeySize = 2 * n

  function keygen(seed: Uint8Array) {
    assertLength(seed, seedSize, 'seed')
    const size = seedSize + secretKeySize + publicKeySize
    module.reserve(size)
    const seedPtr = module.heapBase
    const secretKeyPtr = seedPtr + seedSize
    const publicKeyPtr = secretKeyPtr + secretKeySize
    try {
      module.view().set(seed, seedPtr)
      if (
        module.exports.slhdsa_keygen(
          set,
          seedPtr,
          secretKeyPtr,
          publicKeyPtr,
        ) !== 1
      )
        throw new InvalidInputError({ name, operation: 'keygen' })
      const memory = module.view()
      return {
        publicKey: memory.slice(publicKeyPtr, publicKeyPtr + publicKeySize),
        secretKey: memory.slice(secretKeyPtr, secretKeyPtr + secretKeySize),
      }
    } finally {
      module.exports.zero(seedPtr, size)
    }
  }

  return {
    keygen,
    randomSecretKey() {
      const seed = crypto.getRandomValues(new Uint8Array(seedSize))
      try {
        return keygen(seed).secretKey
      } finally {
        seed.fill(0)
      }
    },
    sign(payload, privateKey, options) {
      if (payload.length > maxPayloadSize)
        return fallback.sign(payload, privateKey, options)
      assertLength(privateKey, secretKeySize, 'private key')
      const prehash = toPrehash(options.prehash)
      const context = options.context ?? new Uint8Array(0)
      assertContextLength(context, name)
      // FIPS 205 hedged signing draws n bytes of randomness; the
      // deterministic variant (a null pointer) uses PK.seed instead.
      const random =
        options.extraEntropy === true
          ? crypto.getRandomValues(new Uint8Array(n))
          : options.extraEntropy === false
            ? undefined
            : options.extraEntropy
      if (random) assertLength(random, n, 'extra entropy')
      const randomSize = random?.length ?? 0
      const size =
        secretKeySize +
        randomSize +
        context.length +
        payload.length +
        signatureSize
      module.reserve(size)
      const secretKeyPtr = module.heapBase
      const randomPtr = secretKeyPtr + secretKeySize
      const contextPtr = randomPtr + randomSize
      const payloadPtr = contextPtr + context.length
      const signaturePtr = payloadPtr + payload.length
      try {
        const memory = module.view()
        memory.set(privateKey, secretKeyPtr)
        if (random) memory.set(random, randomPtr)
        memory.set(context, contextPtr)
        memory.set(payload, payloadPtr)
        if (
          module.exports.slhdsa_sign(
            set,
            secretKeyPtr,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            prehash,
            random ? randomPtr : 0,
            signaturePtr,
          ) !== 1
        )
          throw new InvalidInputError({ name, operation: 'sign' })
        return module.view().slice(signaturePtr, signaturePtr + signatureSize)
      } finally {
        module.exports.zero(secretKeyPtr, size)
      }
    },
    verify(signature, payload, publicKey, options) {
      if (payload.length > maxPayloadSize)
        return fallback.verify(signature, payload, publicKey, options)
      assertLength(publicKey, publicKeySize, 'public key')
      const prehash = toPrehash(options.prehash)
      const context = options.context ?? new Uint8Array(0)
      assertContextLength(context, name)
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
          module.exports.slhdsa_verify(
            set,
            signaturePtr,
            signatureSize,
            payloadPtr,
            payload.length,
            contextPtr,
            context.length,
            prehash,
            publicKeyPtr,
          ) === 1
        )
      } finally {
        module.exports.zero(signaturePtr, size)
      }
    },
  }

  function assertLength(value: Uint8Array, length: number, label: string) {
    if (value.length !== length)
      throw new RangeError(
        `${name} ${label} must be ${length} bytes, got ${value.length}`,
      )
  }
}

export declare namespace engine {
  /** Every SLH-DSA primitive the WASM module implements. */
  type ReturnType = {
    [key in 'keygen' | 'randomSecretKey' | 'sign' | 'verify']-?: NonNullable<
      Engine.SlhDsa[key]
    >
  }
}

function assertContextLength(context: Uint8Array, name: string): void {
  if (context.length > maxContextSize)
    throw new RangeError(
      `${name} context must be at most ${maxContextSize} bytes, got ${context.length}`,
    )
}

/**
 * Thrown when slhdsa-c rejects an input or fails to produce a signature.
 *
 * @internal
 */
export class InvalidInputError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidInputError'

  constructor({ name, operation }: { name: string; operation: string }) {
    super(`WASM ${name} ${operation} received invalid input.`)
  }
}
