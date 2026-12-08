import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaSha2_128s.js'
import type * as internal from './internal/instantiate.js'
import * as slhdsa from './internal/slhdsa.js'

export * from '../core/SlhDsaSha2_128s.js'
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
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_128s } from 'ox/wasm'
 *
 * await Engine.install({
 *   SlhDsaSha2_128s: SlhDsaSha2_128s.engine()
 * })
 *
 * SlhDsaSha2_128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @returns The WASM implementation of part of the `SlhDsaSha2_128s` slot.
 */
export async function engine(): Promise<engine.ReturnType> {
  return slhdsa.engine({
    fallback: { sign: signDefault, verify: verifyDefault },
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
