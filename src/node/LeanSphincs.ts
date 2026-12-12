import * as module from 'node:module'
import * as path from 'node:path'
import * as Errors from '../core/Errors.js'
import { overrides, type Primitives } from '../core/internal/leanSphincs.js'

/**
 * Loads a native implementation of [`LeanSphincs`](/api/LeanSphincs), without
 * installing it (see {@link install}): the Node-API binding of the C that `ox/wasm` compiles, which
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
 * import { LeanSphincs } from 'ox/node'
 *
 * const engine = await LeanSphincs.engine({
 *   path: './leansphincs.node'
 * })
 * ```
 *
 * @param options - Where the binding is.
 * @returns The native implementation of the `LeanSphincs` primitives.
 */
export function engine(options: engine.Options): Promise<engine.ReturnType> {
  // An absolute path: `createRequire` needs no `import.meta`, which the
  // CommonJS build lacks.
  const file = path.resolve(options.path)
  const binding = module.createRequire(file)(file) as {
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
  type ReturnType = Primitives

  type ErrorType = Errors.BaseError | Errors.GlobalErrorType
}

/**
 * Loads the native binding and routes every later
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
 * import { LeanSphincs as Node } from 'ox/node'
 *
 * await Node.install({ path: './leansphincs.node' })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @param options - Where the binding is.
 */
export async function install(options: install.Options): Promise<void> {
  overrides.LeanSphincs = await engine(options)
}

export declare namespace install {
  type Options = engine.Options

  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default TypeScript implementation of
 * [`LeanSphincs`](/api/LeanSphincs).
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox/node'
 *
 * LeanSphincs.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.LeanSphincs
}
