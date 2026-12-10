import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaSha2_256s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export * from '../core/SlhDsaSha2_256s.js'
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
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_256s } from 'ox/wasm'
 *
 * await Engine.install({
 *   SlhDsaSha2_256s: SlhDsaSha2_256s.engine()
 * })
 *
 * SlhDsaSha2_256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaSha2_256s` slot.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: { sign: signDefault, verify: verifyDefault },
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
