import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaSha2_256s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/slhdsa.js'

/**
 * Compiles WASM implementations of selected [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s)
 * primitives, without installing them.
 *
 * Public key extraction remains on Ox's default implementation, since it only
 * slices the private key.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaSha2_256s } from 'ox/wasm'
 *
 * const engine = await SlhDsaSha2_256s.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaSha2_256s` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: createDefaults(noble, 64),
    n: 32,
    name: 'SLH-DSA-SHA2-256s',
    set: 3,
    signatureSize: 29792,
  })
}

export declare namespace engine {
  /** Every `SlhDsaSha2_256s` primitive this module implements. */
  type ReturnType = slhdsa.engine.ReturnType

  type ErrorType =
    | slhdsa.InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s) key generation, signature, and
 * verification through it, including calls made through `ox` by other
 * libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_256s } from 'ox'
 * import { SlhDsaSha2_256s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaSha2_256s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.SlhDsaSha2_256s = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaSha2_256s } from 'ox/wasm'
 *
 * SlhDsaSha2_256s.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.SlhDsaSha2_256s
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}
