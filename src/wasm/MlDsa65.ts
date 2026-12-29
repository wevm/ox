import type * as Errors from '../core/Errors.js'
import { overrides } from '../core/internal/mlDsa.js'
import type * as internal from './internal/instantiate.js'
import * as mldsa from './internal/mldsa.js'
import { wasmBase64 } from './internal/mldsa65.wasm.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/mldsa.js'

const load = /*#__PURE__*/ mldsa.loader(wasmBase64)

/**
 * Compiles WASM implementations of selected [`MlDsa65`](/api/MlDsa65)
 * primitives, without installing them.
 *
 * Random key generation remains on Ox's host-backed default implementation.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa65 } from 'ox/wasm'
 *
 * const engine = await MlDsa65.engine()
 * ```
 *
 * @returns The WASM implementation of part of the `MlDsa65` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return mldsa.engine({
    load,
    name: 'ML-DSA-65',
    prefix: 'mldsa65',
    publicKeySize: 1952,
    signatureSize: 3309,
  })
}

export declare namespace engine {
  /** Every `MlDsa65` primitive this module implements. */
  type ReturnType = mldsa.engine.ReturnType

  type ErrorType =
    | mldsa.InvalidInputError
    | internal.MemoryError
    | Errors.GlobalErrorType
}

/**
 * Compiles the WASM implementation and routes every later
 * [`MlDsa65`](/api/MlDsa65) public key derivation, signature, and verification
 * through it, including calls made through `ox` by other libraries.
 *
 * Call this once, during startup.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { MlDsa65 } from 'ox'
 * import { MlDsa65 as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * MlDsa65.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 */
export async function install(): Promise<void> {
  overrides.MlDsa65 = await engine()
}

export declare namespace install {
  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa65 } from 'ox/wasm'
 *
 * MlDsa65.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.MlDsa65
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}
