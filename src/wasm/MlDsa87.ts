import type * as Errors from '../core/Errors.js'
import { overrides } from '../core/internal/mlDsa.js'
import type * as internal from './internal/instantiate.js'
import * as mldsa from './internal/mldsa.js'
import { wasmBase64 } from './internal/mldsa87.wasm.js'

export { MemoryError } from './internal/instantiate.js'
export { InvalidInputError } from './internal/mldsa.js'

const load = /*#__PURE__*/ mldsa.loader(wasmBase64)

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
 * @returns The WASM implementation of part of the `MlDsa87` primitives.
 */
export async function engine(): Promise<engine.ReturnType> {
  return mldsa.engine({
    load,
    name: 'ML-DSA-87',
    prefix: 'mldsa87',
    publicKeySize: 2592,
    signatureSize: 4627,
  })
}

export declare namespace engine {
  /** Every `MlDsa87` primitive this module implements. */
  type ReturnType = mldsa.engine.ReturnType

  type ErrorType =
    | mldsa.InvalidInputError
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
