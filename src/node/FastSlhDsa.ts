import * as CoreEngine from '../core/Engine.js'
import * as Errors from '../core/Errors.js'
import { signDefault as sha2_128sSign } from '../core/internal/slhDsaSha2_128s.js'
import { signDefault as sha2_256sSign } from '../core/internal/slhDsaSha2_256s.js'
import { signDefault as shake128sSign } from '../core/internal/slhDsaShake128s.js'
import { signDefault as shake256sSign } from '../core/internal/slhDsaShake256s.js'
import * as fastslhdsa from './internal/fastslhdsa.js'

/**
 * Creates [fastslhdsa](https://github.com/gakonst/fastslhdsa) implementations
 * of every SLH-DSA engine slot, without installing them.
 *
 * fastslhdsa is an optional peer dependency with a native addon, built with
 * Zig 0.17.1. It implements seeded key generation, deterministic and hedged
 * signing, HashSLH-DSA, and reusable signers. Only signing with explicit
 * entropy bytes stays on Ox's default implementation.
 *
 * Reach for this where an engine has to exist as a value, such as a benchmark
 * or an [`Engine.with`](/api/Engine/with) scope. Rejects with
 * `FastSlhDsa.UnsupportedError` when fastslhdsa is not installed or its native
 * addon does not load.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, SlhDsaShake128s } from 'ox'
 * import { FastSlhDsa } from 'ox/node'
 *
 * const fast = await FastSlhDsa.engine({ threads: 'auto' })
 *
 * Engine.with(fast, () =>
 *   SlhDsaShake128s.sign({
 *     payload: '0xdeadbeef',
 *     privateKey: '0x...'
 *   })
 * )
 * ```
 *
 * @param options - Options.
 * @returns Every SLH-DSA slot, ready to install.
 */
export async function engine(
  options: engine.Options = {},
): Promise<engine.ReturnType> {
  const { threads = 1 } = options
  const module = await fastslhdsa.load()
  if (!module) throw new UnsupportedError()
  const slot = (
    set: fastslhdsa.Parameters['set'],
    sign: fastslhdsa.Parameters['fallback']['sign'],
  ) =>
    fastslhdsa.engine({ fallback: { sign }, fastslhdsa: module, set, threads })
  return {
    SlhDsaSha2_128s: slot('SHA2_128S', sha2_128sSign),
    SlhDsaSha2_256s: slot('SHA2_256S', sha2_256sSign),
    SlhDsaShake128s: slot('SHAKE_128S', shake128sSign),
    SlhDsaShake256s: slot('SHAKE_256S', shake256sSign),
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

  /** Every SLH-DSA slot, each with the primitives fastslhdsa implements. */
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
 * Routes every later SLH-DSA operation through
 * [fastslhdsa](https://github.com/gakonst/fastslhdsa), for all four parameter
 * sets, including calls made through `ox` by other libraries (see
 * {@link engine}).
 *
 * Call this once during startup. When you also call
 * [`Engine.install`](/node/crypto/Engine/install), which puts SLH-DSA on
 * `node:crypto`, call this after it: engines merge per primitive, so the later
 * call wins. Rejects with
 * `FastSlhDsa.UnsupportedError`, and leaves the current implementation in
 * place, when fastslhdsa is not available.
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
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - Options.
 * @returns The slots that were installed.
 */
export async function install(
  options: install.Options = {},
): Promise<install.ReturnType> {
  const value = await engine(options)
  CoreEngine.set(value)
  return value
}

export declare namespace install {
  /** Options for {@link install}. */
  type Options = engine.Options

  /** The slots that were installed. */
  type ReturnType = engine.ReturnType

  type ErrorType = engine.ErrorType | CoreEngine.set.ErrorType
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
