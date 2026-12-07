import type * as Errors from '../core/Errors.js'
import { signDefault, verifyDefault } from '../core/internal/slhDsaSha2_256s.js'
import * as slhDsa from './internal/slhDsa.js'

export * from '../core/SlhDsaSha2_256s.js'
export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates a Node.js implementation of the [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s) engine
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
 * @param options - Options.
 * @returns The Node.js implementation of part of the `SlhDsaSha2_256s` slot.
 */
export function engine(
  options: engine.Options = {},
): Promise<engine.ReturnType> {
  return slhDsa.select(
    {
      fallback: { sign: signDefault, verify: verifyDefault },
      n: 32,
      name: 'SLH-DSA-SHA2-256s',
      oid: 0x18,
      set: 'SHA2_256S',
      signatureSize: 29792,
      type: 'slh-dsa-sha2-256s',
    },
    options,
  )
}

export declare namespace engine {
  /** Options for {@link engine}. */
  type Options = slhDsa.select.Options

  /** Every `SlhDsaSha2_256s` primitive the chosen implementation provides. */
  type ReturnType = slhDsa.select.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}
