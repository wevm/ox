import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaShake128s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/slhdsa.js'

/**
 * Compiles WASM implementations of selected [`SlhDsaShake128s`](/api/SlhDsaShake128s)
 * primitives, without installing them.
 *
 * Public key extraction remains on Ox's default implementation, since it only
 * slices the private key.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox/wasm'
 *
 * const engine = await SlhDsaShake128s.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaShake128s` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: createDefaults(noble, 32),
    n: 16,
    name: 'SLH-DSA-SHAKE-128s',
    set: 2,
    signatureSize: 7856,
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake128s` primitive this module implements. */
  type ReturnType = slhdsa.engine.ReturnType

  type ErrorType =
    | slhdsa.InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`SlhDsaShake128s`](/api/SlhDsaShake128s) key generation, signature, and
 * verification through it, including calls made through `ox` by other
 * libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { SlhDsaShake128s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaShake128s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.SlhDsaShake128s = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox/wasm'
 *
 * SlhDsaShake128s.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.SlhDsaShake128s
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}
