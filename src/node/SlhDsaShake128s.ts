import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaShake128s.js'
import * as slhDsa from './internal/slhDsa.js'

export * from '../core/SlhDsaShake128s.js'
export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates a Node.js implementation of the [`SlhDsaShake128s`](/api/SlhDsaShake128s) engine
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
 * import { SlhDsaShake128s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaShake128s: SlhDsaShake128s.engine()
 * })
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @returns The Node.js implementation of part of the `SlhDsaShake128s` slot.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: { sign: signDefault, verify: verifyDefault },
    n: 16,
    name: 'SLH-DSA-SHAKE-128s',
    oid: 0x1a,
    signatureSize: 7856,
    type: 'slh-dsa-shake-128s',
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake128s` primitive `node:crypto` implements. */
  type ReturnType = slhDsa.engine.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}
