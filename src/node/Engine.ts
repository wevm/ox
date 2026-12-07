import * as CoreEngine from '../core/Engine.js'
import type * as Errors from '../core/Errors.js'
import * as Ed25519 from './Ed25519.js'
import * as Hash from './Hash.js'
import * as Keystore from './Keystore.js'
import * as Mnemonic from './Mnemonic.js'
import { UnsupportedError } from './internal/slhDsa.js'
import * as P256 from './P256.js'
import * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'
import * as SlhDsaSha2_256s from './SlhDsaSha2_256s.js'
import * as SlhDsaShake128s from './SlhDsaShake128s.js'
import * as SlhDsaShake256s from './SlhDsaShake256s.js'
import * as X25519 from './X25519.js'

export {
  AsyncScopeError,
  get,
  InvalidSlotValueError,
  reset,
  set,
  UnknownPrimitiveError,
  UnknownSlotError,
  with,
} from '../core/Engine.js'
export type {
  Bls,
  Ecdh,
  Ecdsa,
  Eddsa,
  Engine,
  Hash,
  HashState,
  Keystore,
  Mnemonic,
  SlhDsa,
  SlhDsaPrehash,
} from '../core/Engine.js'

/**
 * Installs every Node.js implementation this entrypoint provides.
 *
 * Slots initialize in parallel and are installed atomically. Call this once
 * during startup, before any cryptographic operation. The SLH-DSA slots use
 * the optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) peer
 * dependency when it is installed, otherwise `node:crypto` where it supports
 * SLH-DSA (Node.js 24.8 or later, with OpenSSL 3.5 or later), and are left out
 * elsewhere.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox/node'
 *
 * await Engine.install()
 *
 * Hash.sha256('0xdeadbeef')
 * ```
 *
 * @returns The engine that was installed.
 */
export async function install(): Promise<install.ReturnType> {
  const value = await engine()
  CoreEngine.set(value)
  return value
}

export declare namespace install {
  /** Every slot this entrypoint installs, each with its primitives present. */
  type ReturnType = engine.ReturnType

  type ErrorType = engine.ErrorType | CoreEngine.set.ErrorType
}

/**
 * Creates every Node.js implementation this entrypoint provides, without
 * installing it.
 *
 * Reach for this where an engine has to exist as a value, such as a benchmark
 * or an [`Engine.with`](/api/Engine/with) scope. The SLH-DSA slots are present
 * only where fastslhdsa is installed or `node:crypto` supports SLH-DSA.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox'
 * import { Engine as NodeEngine } from 'ox/node'
 *
 * const node = await NodeEngine.engine()
 *
 * Engine.with(node, () => Hash.sha256('0xdeadbeef'))
 * ```
 *
 * @returns An engine, ready to install.
 */
export async function engine(): Promise<engine.ReturnType> {
  const [
    ed25519,
    hash,
    keystore,
    mnemonic,
    p256,
    slhDsaSha2_128s,
    slhDsaSha2_256s,
    slhDsaShake128s,
    slhDsaShake256s,
    x25519,
  ] = await Promise.all([
    Ed25519.engine(),
    Hash.engine(),
    Keystore.engine(),
    Mnemonic.engine(),
    P256.engine(),
    supported(SlhDsaSha2_128s.engine()),
    supported(SlhDsaSha2_256s.engine()),
    supported(SlhDsaShake128s.engine()),
    supported(SlhDsaShake256s.engine()),
    X25519.engine(),
  ])
  return {
    Ed25519: ed25519,
    Hash: hash,
    Keystore: keystore,
    Mnemonic: mnemonic,
    P256: p256,
    ...(slhDsaSha2_128s && { SlhDsaSha2_128s: slhDsaSha2_128s }),
    ...(slhDsaSha2_256s && { SlhDsaSha2_256s: slhDsaSha2_256s }),
    ...(slhDsaShake128s && { SlhDsaShake128s: slhDsaShake128s }),
    ...(slhDsaShake256s && { SlhDsaShake256s: slhDsaShake256s }),
    X25519: x25519,
  }
}

export declare namespace engine {
  /** Every slot this entrypoint supplies, each with its primitives present. */
  type ReturnType = {
    Ed25519: Ed25519.engine.ReturnType
    Hash: Hash.engine.ReturnType
    Keystore: Keystore.engine.ReturnType
    Mnemonic: Mnemonic.engine.ReturnType
    P256: P256.engine.ReturnType
    /** Present where fastslhdsa is installed or `node:crypto` supports SLH-DSA. */
    SlhDsaSha2_128s?: SlhDsaSha2_128s.engine.ReturnType | undefined
    /** Present where fastslhdsa is installed or `node:crypto` supports SLH-DSA. */
    SlhDsaSha2_256s?: SlhDsaSha2_256s.engine.ReturnType | undefined
    /** Present where fastslhdsa is installed or `node:crypto` supports SLH-DSA. */
    SlhDsaShake128s?: SlhDsaShake128s.engine.ReturnType | undefined
    /** Present where fastslhdsa is installed or `node:crypto` supports SLH-DSA. */
    SlhDsaShake256s?: SlhDsaShake256s.engine.ReturnType | undefined
    X25519: X25519.engine.ReturnType
  }

  type ErrorType =
    | Ed25519.engine.ErrorType
    | Hash.engine.ErrorType
    | Keystore.engine.ErrorType
    | Mnemonic.engine.ErrorType
    | P256.engine.ErrorType
    | X25519.engine.ErrorType
    | Errors.GlobalErrorType
}

// Resolves a slot to `undefined` where this runtime's node:crypto lacks it.
function supported<slot>(promise: Promise<slot>): Promise<slot | undefined> {
  return promise.catch((error) => {
    if (error instanceof UnsupportedError) return undefined
    throw error
  })
}
