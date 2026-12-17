import * as module from 'node:module'
import * as path from 'node:path'
import type * as Engine from '../core/Engine.js'
import * as Errors from '../core/Errors.js'

export * from '../core/LeanSphincs.js'

/**
 * Loads a native implementation of [`LeanSphincs`](/api/LeanSphincs), without
 * installing it: the Node-API binding of the C that `ox/wasm` compiles, which
 * `wasm/native/leansphincs/build.ts` builds for the machine it runs on.
 *
 * The binding hashes up to eight Keccak lanes at once: it picks AVX-512,
 * AVX2 or SSE2 on x86-64, and NEON with or without the SHA3 extension on
 * arm64, when it loads.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { LeanSphincs } from 'ox/node'
 *
 * await Engine.install({
 *   LeanSphincs: LeanSphincs.engine({
 *     path: './leansphincs.node'
 *   })
 * })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @param options - Where the binding is.
 * @returns The native implementation of the `LeanSphincs` slot.
 */
export function engine(options: engine.Options): Promise<engine.ReturnType> {
  const binding = module.createRequire(import.meta.url)(
    path.resolve(options.path),
  ) as {
    keygen(seed: Uint8Array, b: number): Uint8Array
    sign(payload: Uint8Array, signingKey: Uint8Array): Uint8Array | null
    verify(
      signature: Uint8Array,
      payload: Uint8Array,
      publicKey: Uint8Array,
    ): boolean
  }
  return Promise.resolve({
    getSigningKey: (privateKey, options) =>
      binding.keygen(privateKey, options.b),
    sign(payload, signingKey) {
      const signature = binding.sign(payload, signingKey)
      if (!signature)
        throw new Errors.BaseError(
          'No randomizer or WOTS+C counter in 2^32 attempts.',
        )
      return signature
    },
    verify: (signature, payload, publicKey) =>
      binding.verify(signature, payload, publicKey),
  })
}

export declare namespace engine {
  type Options = {
    /**
     * The path of the compiled binding, `leansphincs.node`, relative to the
     * working directory or absolute.
     */
    path: string
  }

  /** Every `LeanSphincs` primitive this module implements. */
  type ReturnType = {
    [key in 'getSigningKey' | 'sign' | 'verify']-?: NonNullable<
      Engine.LeanSphincs[key]
    >
  }

  type ErrorType = Errors.BaseError | Errors.GlobalErrorType
}
