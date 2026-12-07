import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaShake256s.js'
import * as slhDsa from './internal/slhDsa.js'

export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates Node.js implementations of selected [`SlhDsaShake256s`](/api/SlhDsaShake256s)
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
 * import { SlhDsaShake256s } from 'ox/node'
 *
 * const engine = await SlhDsaShake256s.engine()
 * ```
 *
 * @returns The Node.js implementation of part of the `SlhDsaShake256s` primitives.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: createDefaults(noble, 64),
    n: 32,
    name: 'SLH-DSA-SHAKE-256s',
    oid: 0x1e,
    signatureSize: 29792,
    type: 'slh-dsa-shake-256s',
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake256s` primitive `node:crypto` implements. */
  type ReturnType = slhDsa.engine.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}

/**
 * Routes every later [`SlhDsaShake256s`](/api/SlhDsaShake256s) operation that
 * `node:crypto` implements through it, including calls made through `ox` by
 * other libraries (see {@link engine}).
 *
 * Call this once, during startup. Rejects with `UnsupportedError`, and leaves
 * the current implementation in place, when `node:crypto` lacks SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake256s } from 'ox'
 * import { SlhDsaShake256s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaShake256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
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
 * import { SlhDsaShake256s } from 'ox/node'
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
