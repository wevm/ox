import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaSha2_128s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/slhdsa.js'

/**
 * Compiles WASM implementations of selected [`SlhDsaSha2_128s`](/api/SlhDsaSha2_128s)
 * primitives, without installing them.
 *
 * Public key extraction remains on Ox's default implementation, since it only
 * slices the private key.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaSha2_128s } from 'ox/wasm'
 *
 * const engine = await SlhDsaSha2_128s.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaSha2_128s` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: createDefaults(noble, 32),
    n: 16,
    name: 'SLH-DSA-SHA2-128s',
    set: 0,
    signatureSize: 7856,
  })
}

export declare namespace engine {
  /** Every `SlhDsaSha2_128s` primitive this module implements. */
  type ReturnType = slhdsa.engine.ReturnType

  type ErrorType =
    | slhdsa.InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`SlhDsaSha2_128s`](/api/SlhDsaSha2_128s) key generation, signature, and
 * verification through it, including calls made through `ox` by other
 * libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_128s } from 'ox'
 * import { SlhDsaSha2_128s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaSha2_128s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.SlhDsaSha2_128s = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaSha2_128s } from 'ox/wasm'
 *
 * SlhDsaSha2_128s.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.SlhDsaSha2_128s
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}
