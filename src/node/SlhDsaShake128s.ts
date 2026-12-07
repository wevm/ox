import type * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble } from '../core/SlhDsaShake128s.js'
import * as slhDsa from './internal/slhDsa.js'

export { UnsupportedError } from './internal/slhDsa.js'

/**
 * Creates Node.js implementations of selected [`SlhDsaShake128s`](/api/SlhDsaShake128s)
 * primitives, without installing them.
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
 * import { SlhDsaShake128s } from 'ox/node'
 *
 * const engine = await SlhDsaShake128s.engine()
 * ```
 *
 * @param options - Options.
 * @returns The Node.js implementation of part of the `SlhDsaShake128s` primitives.
 */
export function engine(
  options: engine.Options = {},
): Promise<engine.ReturnType> {
  return slhDsa.select(
    {
      fallback: createDefaults(noble, 32),
      n: 16,
      name: 'SLH-DSA-SHAKE-128s',
      oid: 0x1a,
      set: 'SHAKE_128S',
      signatureSize: 7856,
      type: 'slh-dsa-shake-128s',
    },
    options,
  )
}

export declare namespace engine {
  /** Options for {@link engine}. */
  type Options = slhDsa.select.Options

  /** Every `SlhDsaShake128s` primitive the chosen implementation provides. */
  type ReturnType = slhDsa.select.ReturnType

  type ErrorType = slhDsa.UnsupportedError | Errors.GlobalErrorType
}

/**
 * Routes every later [`SlhDsaShake128s`](/api/SlhDsaShake128s) operation that the
 * chosen implementation provides through it, including calls made through `ox`
 * by other libraries: fastslhdsa when it is installed, otherwise `node:crypto`
 * (see {@link engine}).
 *
 * Call this once, during startup. Rejects with `UnsupportedError`, and leaves
 * the current implementation in place, when no implementation is available.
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
export async function install(options: install.Options = {}): Promise<void> {
  overrides.SlhDsaShake128s = await engine(options)
}

export declare namespace install {
  /** Options for {@link install}. */
  type Options = engine.Options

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
