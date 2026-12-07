import * as Errors from '../core/Errors.js'
import { createDefaults, overrides } from '../core/internal/slhDsa.js'
import { noble as sha2_128s } from '../core/SlhDsaSha2_128s.js'
import { noble as sha2_256s } from '../core/SlhDsaSha2_256s.js'
import { noble as shake128s } from '../core/SlhDsaShake128s.js'
import { noble as shake256s } from '../core/SlhDsaShake256s.js'
import * as fastslhdsa from './internal/fastslhdsa.js'

/**
 * Creates [fastslhdsa](https://github.com/gakonst/fastslhdsa) implementations
 * of the primitives of every SLH-DSA module, without installing them.
 *
 * fastslhdsa is an optional peer dependency with a native addon, built with
 * Zig 0.17.1. It implements seeded key generation, deterministic and hedged
 * signing, HashSLH-DSA, and reusable signers. Only signing with explicit
 * entropy bytes stays on Ox's default implementation.
 *
 * Rejects with `FastSlhDsa.UnsupportedError` when fastslhdsa is not installed
 * or its native addon does not load.
 *
 * @example
 * ```ts twoslash
 * import { FastSlhDsa } from 'ox/node'
 *
 * const engine = await FastSlhDsa.engine({ threads: 'auto' })
 * ```
 *
 * @param options - Options.
 * @returns The primitives for each SLH-DSA module.
 */
export async function engine(
  options: engine.Options = {},
): Promise<engine.ReturnType> {
  const { threads = 1 } = options
  const module = await fastslhdsa.load()
  if (!module) throw new UnsupportedError()
  const slot = (
    set: fastslhdsa.Parameters['set'],
    fallback: fastslhdsa.Parameters['fallback'],
  ) => fastslhdsa.engine({ fallback, fastslhdsa: module, set, threads })
  return {
    SlhDsaSha2_128s: slot('SHA2_128S', createDefaults(sha2_128s, 32)),
    SlhDsaSha2_256s: slot('SHA2_256S', createDefaults(sha2_256s, 64)),
    SlhDsaShake128s: slot('SHAKE_128S', createDefaults(shake128s, 32)),
    SlhDsaShake256s: slot('SHAKE_256S', createDefaults(shake256s, 64)),
  }
}

export declare namespace engine {
  /** Options for {@link engine}. */
  type Options = {
    /**
     * Threads each signature uses, from 1 to 16, or `'auto'` for
     * `min(logical CPUs, 8)`. The calling thread counts as one. Key
     * generation and verification always run on the calling thread.
     *
     * @default 1
     */
    threads?: fastslhdsa.Threads | undefined
  }

  /** The primitives fastslhdsa implements, for each SLH-DSA module. */
  type ReturnType = {
    /** SLH-DSA-SHA2-128s. */
    SlhDsaSha2_128s: fastslhdsa.engine.ReturnType
    /** SLH-DSA-SHA2-256s. */
    SlhDsaSha2_256s: fastslhdsa.engine.ReturnType
    /** SLH-DSA-SHAKE-128s. */
    SlhDsaShake128s: fastslhdsa.engine.ReturnType
    /** SLH-DSA-SHAKE-256s. */
    SlhDsaShake256s: fastslhdsa.engine.ReturnType
  }

  type ErrorType = UnsupportedError | Errors.GlobalErrorType
}

/**
 * Routes every later operation of the four SLH-DSA modules through
 * [fastslhdsa](https://github.com/gakonst/fastslhdsa), including calls made
 * through `ox` by other libraries (see {@link engine}).
 *
 * Call this once, during startup. It replaces any SLH-DSA implementation
 * installed before it, such as `node:crypto` from `SlhDsaSha2_128s.install`.
 * Rejects with `FastSlhDsa.UnsupportedError`, and leaves the current
 * implementations in place, when fastslhdsa is not available.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { FastSlhDsa } from 'ox/node'
 *
 * await FastSlhDsa.install({ threads: 'auto' })
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @param options - Options.
 */
export async function install(options: install.Options = {}): Promise<void> {
  Object.assign(overrides, await engine(options))
}

export declare namespace install {
  /** Options for {@link install}. */
  type Options = engine.Options

  type ErrorType = engine.ErrorType
}

/**
 * Restores Ox's default `@noble/post-quantum` implementation for all four
 * SLH-DSA modules.
 *
 * @example
 * ```ts twoslash
 * import { FastSlhDsa } from 'ox/node'
 *
 * FastSlhDsa.uninstall()
 * ```
 */
export function uninstall(): void {
  delete overrides.SlhDsaSha2_128s
  delete overrides.SlhDsaSha2_256s
  delete overrides.SlhDsaShake128s
  delete overrides.SlhDsaShake256s
}

export declare namespace uninstall {
  type ErrorType = Errors.GlobalErrorType
}

/** Thrown when fastslhdsa is not installed, or its native addon does not load. */
export class UnsupportedError extends Errors.BaseError {
  override readonly name = 'FastSlhDsa.UnsupportedError'

  constructor() {
    super('fastslhdsa is not available.', {
      metaMessages: [
        'Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:',
        'pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"',
      ],
    })
  }
}
