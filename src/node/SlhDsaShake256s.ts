import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaShake256s.js'
import * as slhDsa from './internal/slhDsa.js'

export * from '../core/SlhDsaShake256s.js'
export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates a Node.js implementation of the [`SlhDsaShake256s`](/api/SlhDsaShake256s) engine
 * slot, backed by OpenSSL through `node:crypto`, without installing it.
 *
 * Node signs only with its own randomness, so `sign` runs in OpenSSL when
 * `extraEntropy` is `true`, and `verify` runs in OpenSSL for pure (non-prehash)
 * signatures. Deterministic signing, caller-supplied entropy, and HashSLH-DSA
 * stay on Ox's default implementation, as do seeded key generation and public
 * key extraction.
 *
 * Requires Node.js 24.8 or later built with OpenSSL 3.5 or later; elsewhere the
 * promise rejects with `UnsupportedError`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaShake256s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaShake256s: SlhDsaShake256s.engine()
 * })
 *
 * SlhDsaShake256s.sign({
 *   extraEntropy: true,
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @returns The Node.js implementation of part of the `SlhDsaShake256s` slot.
 */
export function engine(): Promise<engine.ReturnType> {
  return slhDsa.engine({
    fallback: { sign: signDefault, verify: verifyDefault },
    n: 32,
    name: 'SLH-DSA-SHAKE-256s',
    oid: 0x1e,
    signatureSize: 29792,
    type: 'slh-dsa-shake-256s',
  })
}

export declare namespace engine {
  /** Every `SlhDsaShake256s` primitive this module implements. */
  type ReturnType = slhDsa.engine.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}
