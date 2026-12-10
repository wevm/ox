import * as CoreEngine from '../core/Engine.js'
import type * as Errors from '../core/Errors.js'
import * as Ed25519 from './Ed25519.js'
import * as Hash from './Hash.js'
import * as keystore from './internal/keystore.js'
import * as LeanSphincs from './LeanSphincs.js'
import * as MlDsa44 from './MlDsa44.js'
import * as MlDsa65 from './MlDsa65.js'
import * as MlDsa87 from './MlDsa87.js'
import * as Mnemonic from './Mnemonic.js'
import * as Secp256k1 from './Secp256k1.js'
import * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'
import * as SlhDsaSha2_256s from './SlhDsaSha2_256s.js'
import * as SlhDsaShake128s from './SlhDsaShake128s.js'
import * as SlhDsaShake256s from './SlhDsaShake256s.js'
import * as X25519 from './X25519.js'
import type * as internal from './internal/instantiate.js'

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
  LeanSphincs,
  MlDsa,
  Mnemonic,
  SlhDsa,
  SlhDsaPrehash,
} from '../core/Engine.js'

/**
 * Compiles and installs every WASM implementation this entrypoint provides.
 *
 * Slot compilation starts concurrently. Nothing is installed until every slot
 * resolves successfully.
 *
 * Call this once, during startup, before any crypto call. Ox resolves the
 * engine at call time, so values computed beforehand used whatever was
 * installed then.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox/wasm'
 *
 * await Engine.install()
 *
 * Hash.sha256('0xdeadbeef')
 * ```
 *
 * @returns The engine that was installed.
 */
export async function install(): Promise<install.ReturnType> {
  return CoreEngine.install({
    Ed25519: Ed25519.engine(),
    Hash: Hash.engine(),
    Keystore: keystore.engine(),
    LeanSphincs: LeanSphincs.engine(),
    MlDsa44: MlDsa44.engine(),
    MlDsa65: MlDsa65.engine(),
    MlDsa87: MlDsa87.engine(),
    Mnemonic: Mnemonic.engine(),
    Secp256k1: Secp256k1.engine(),
    SlhDsaSha2_128s: SlhDsaSha2_128s.engine(),
    SlhDsaSha2_256s: SlhDsaSha2_256s.engine(),
    SlhDsaShake128s: SlhDsaShake128s.engine(),
    SlhDsaShake256s: SlhDsaShake256s.engine(),
    X25519: X25519.engine(),
  })
}

export declare namespace install {
  type ReturnType = engine.ReturnType

  type ErrorType =
    | engine.ErrorType
    | CoreEngine.install.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Compiles every WASM implementation this entrypoint provides, without
 * installing it.
 *
 * Reach for this where an engine has to exist as a value, such as a benchmark
 * or an [`Engine.with`](/api/Engine/with) scope. Use the individual module's
 * `engine` function to select only some slots.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox'
 * import { Engine as Wasm } from 'ox/wasm'
 *
 * const wasm = await Wasm.engine()
 *
 * Engine.with(wasm, () => Hash.sha256('0xdeadbeef'))
 * ```
 *
 * @returns An engine, ready to install.
 */
export async function engine(): Promise<engine.ReturnType> {
  const [
    ed25519,
    hash,
    keystoreEngine,
    leanSphincs,
    mlDsa44,
    mlDsa65,
    mlDsa87,
    mnemonic,
    secp256k1,
    slhDsaSha2_128s,
    slhDsaSha2_256s,
    slhDsaShake128s,
    slhDsaShake256s,
    x25519,
  ] = await Promise.all([
    Ed25519.engine(),
    Hash.engine(),
    keystore.engine(),
    LeanSphincs.engine(),
    MlDsa44.engine(),
    MlDsa65.engine(),
    MlDsa87.engine(),
    Mnemonic.engine(),
    Secp256k1.engine(),
    SlhDsaSha2_128s.engine(),
    SlhDsaSha2_256s.engine(),
    SlhDsaShake128s.engine(),
    SlhDsaShake256s.engine(),
    X25519.engine(),
  ])
  return {
    Ed25519: ed25519,
    Hash: hash,
    Keystore: keystoreEngine,
    LeanSphincs: leanSphincs,
    MlDsa44: mlDsa44,
    MlDsa65: mlDsa65,
    MlDsa87: mlDsa87,
    Mnemonic: mnemonic,
    Secp256k1: secp256k1,
    SlhDsaSha2_128s: slhDsaSha2_128s,
    SlhDsaSha2_256s: slhDsaSha2_256s,
    SlhDsaShake128s: slhDsaShake128s,
    SlhDsaShake256s: slhDsaShake256s,
    X25519: x25519,
  }
}

export declare namespace engine {
  /** Every slot this entrypoint supplies, each with its primitives present. */
  type ReturnType = {
    Ed25519: Ed25519.engine.ReturnType
    Hash: Hash.engine.ReturnType
    Keystore: {
      pbkdf2Sha256: NonNullable<CoreEngine.Keystore['pbkdf2Sha256']>
    }
    LeanSphincs: LeanSphincs.engine.ReturnType
    MlDsa44: MlDsa44.engine.ReturnType
    MlDsa65: MlDsa65.engine.ReturnType
    MlDsa87: MlDsa87.engine.ReturnType
    Mnemonic: Mnemonic.engine.ReturnType
    Secp256k1: Secp256k1.engine.ReturnType
    SlhDsaSha2_128s: SlhDsaSha2_128s.engine.ReturnType
    SlhDsaSha2_256s: SlhDsaSha2_256s.engine.ReturnType
    SlhDsaShake128s: SlhDsaShake128s.engine.ReturnType
    SlhDsaShake256s: SlhDsaShake256s.engine.ReturnType
    X25519: X25519.engine.ReturnType
  }

  type ErrorType = internal.MemoryError | Errors.GlobalErrorType
}
