import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaShake256s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/slhdsa.js'

/**
 * Compiles WASM implementations of selected [`SlhDsaShake256s`](/api/SlhDsaShake256s)
 * primitives, without installing them.
 *
 * Public key extraction remains on Ox's default implementation, since it only
 * slices the private key.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake256s } from 'ox/wasm'
 *
 * const engine = await SlhDsaShake256s.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaShake256s` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: createDefaults(noble, 64),
    n: 32,
    name: 'SLH-DSA-SHAKE-256s',
    set: 1,
    signatureSize: 29792,
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake256s` primitive this module implements. */
  type ReturnType = slhdsa.engine.ReturnType

  type ErrorType =
    | slhdsa.InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`SlhDsaShake256s`](/api/SlhDsaShake256s) key generation, signature, and
 * verification through it, including calls made through `ox` by other
 * libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake256s } from 'ox'
 * import { SlhDsaShake256s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaShake256s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.SlhDsaShake256s = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake256s } from 'ox/wasm'
 *
 * SlhDsaShake256s.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.SlhDsaShake256s
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}
