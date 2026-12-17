import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaSha2_256s.js'
import * as slhDsa from './internal/slhDsa.js'

export * from '../core/SlhDsaSha2_256s.js'
export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates a Node.js implementation of the [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s) engine
 * slot, without installing it.
 *
 * It uses OpenSSL through `node:crypto`, which requires Node.js 24.8 or later
 * built with OpenSSL 3.5 or later. OpenSSL signs only with its own randomness,
 * so this engine always signs hedged, even when `extraEntropy` is `false` (the
 * default): signatures verify everywhere but are not reproducible. Explicit
 * entropy bytes and HashSLH-DSA stay on Ox's default implementation, as do
 * seeded key generation and public key extraction. For the faster fastslhdsa
 * implementation, which also signs deterministically, use
 * [`FastSlhDsa`](/node/crypto/FastSlhDsa).
 *
 * Rejects with `UnsupportedError` when `node:crypto` lacks SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_256s } from 'ox/node'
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
 * @returns The Node.js implementation of part of the `SlhDsaSha2_256s` slot.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: { sign: signDefault, verify: verifyDefault },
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
