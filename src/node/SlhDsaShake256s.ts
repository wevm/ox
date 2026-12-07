import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaShake256s.js'
import * as slhDsa from './internal/slhDsa.js'

export * from '../core/SlhDsaShake256s.js'
export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates a Node.js implementation of the [`SlhDsaShake256s`](/api/SlhDsaShake256s) engine
 * slot, without installing it.
 *
 * By default it uses [fastslhdsa](https://github.com/gakonst/fastslhdsa), an
 * optional peer dependency, when it is installed, and OpenSSL through
 * `node:crypto` otherwise. Set `backend` to pick one.
 *
 * - **fastslhdsa** implements seeded key generation, deterministic and hedged
 *   signing, and HashSLH-DSA. Only explicit entropy bytes stay on Ox's default
 *   implementation.
 * - **`node:crypto`** signs only with its own randomness, so it always signs
 *   hedged, even when `extraEntropy` is `false` (the default): signatures verify
 *   everywhere but are not reproducible. Explicit entropy bytes and HashSLH-DSA
 *   stay on Ox's default implementation, as do seeded key generation and public
 *   key extraction. It requires Node.js 24.8 or later built with OpenSSL 3.5 or
 *   later.
 *
 * Rejects with `UnsupportedError` when the selected implementation, or neither,
 * is available.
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
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - Options.
 * @returns The Node.js implementation of part of the `SlhDsaShake256s` slot.
 */
export function engine(
  options: engine.Options = {},
): Promise<engine.ReturnType> {
  return slhDsa.select(
    {
      fallback: { sign: signDefault, verify: verifyDefault },
      n: 32,
      name: 'SLH-DSA-SHAKE-256s',
      oid: 0x1e,
      set: 'SHAKE_256S',
      signatureSize: 29792,
      type: 'slh-dsa-shake-256s',
    },
    options,
  )
}

export declare namespace engine {
  /** Options for {@link engine}. */
  type Options = slhDsa.select.Options

  /** Every `SlhDsaShake256s` primitive the chosen implementation provides. */
  type ReturnType = slhDsa.select.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}
