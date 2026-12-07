import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaSha2_256s.js'
import * as slhDsa from './internal/slhDsa.js'

export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates Node.js implementations of selected [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s)
 * primitives, without installing them.
 *
 * It uses OpenSSL through `node:crypto`, which requires Node.js 24.8 or later
 * built with OpenSSL 3.5 or later. OpenSSL signs only with its own randomness,
 * so this engine always signs hedged, even when `extraEntropy` is `false` (the
 * default): signatures verify everywhere but are not reproducible. Explicit
 * entropy bytes and HashSLH-DSA stay on Ox's default implementation, as do
 * seeded key generation and public key extraction. For the faster fastslhdsa
 * implementation, which also signs deterministically, use
 * `FastSlhDsa` from `ox/node`.
 *
 * Rejects with `UnsupportedError` when `node:crypto` lacks SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaSha2_256s } from 'ox/node'
 *
 * const engine = await SlhDsaSha2_256s.engine()
 * ```
 *
 * @returns The Node.js implementation of part of the `SlhDsaSha2_256s` primitives.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: createDefaults(noble, 64),
    n: 32,
    name: 'SLH-DSA-SHA2-256s',
    oid: 0x18,
    signatureSize: 29792,
    type: 'slh-dsa-sha2-256s',
  })
}

export declare namespace engine {
  /** Every `SlhDsaSha2_256s` primitive `node:crypto` implements. */
  type ReturnType = slhDsa.engine.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}

/**
 * Routes every later [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s) operation that
 * `node:crypto` implements through it, including calls made through `ox` by
 * other libraries (see {@link engine}).
 *
 * Call this once, during startup. Rejects with `UnsupportedError`, and leaves
 * the current implementation in place, when `node:crypto` lacks SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_256s } from 'ox'
 * import { SlhDsaSha2_256s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaSha2_256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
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
 * import { SlhDsaSha2_256s } from 'ox/node'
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
