import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaShake128s.js'
import * as slhDsa from './internal/slhDsa.js'

export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates Node.js implementations of selected [`SlhDsaShake128s`](/api/SlhDsaShake128s)
 * primitives, backed by OpenSSL through `node:crypto`, without installing them.
 *
 * Node signs only with its own randomness, so this engine always signs hedged,
 * even when `extraEntropy` is `false` (the default): signatures verify
 * everywhere but are not reproducible. Pure `sign` and `verify` run in OpenSSL.
 * Explicit entropy bytes and HashSLH-DSA stay on Ox's default implementation,
 * as do seeded key generation and public key extraction.
 *
 * Requires Node.js 24.8 or later built with OpenSSL 3.5 or later; elsewhere the
 * promise rejects with `UnsupportedError`.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox/node'
 *
 * const engine = await SlhDsaShake128s.engine()
 * ```
 *
 * @returns The Node.js implementation of part of the `SlhDsaShake128s` primitives.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: createDefaults(noble, 32),
    n: 16,
    name: 'SLH-DSA-SHAKE-128s',
    oid: 0x1a,
    signatureSize: 7856,
    type: 'slh-dsa-shake-128s',
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake128s` primitive this module implements. */
  type ReturnType = slhDsa.engine.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}

/**
 * Routes every later [`SlhDsaShake128s`](/api/SlhDsaShake128s) random key generation,
 * signature (always hedged), and pure verification through `node:crypto`, including
 * calls made through `ox` by other libraries.
 *
 * Call this once, during startup. Rejects with `UnsupportedError`, and leaves
 * the current implementation in place, where `node:crypto` lacks SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { SlhDsaShake128s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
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
 * import { SlhDsaShake128s } from 'ox/node'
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
