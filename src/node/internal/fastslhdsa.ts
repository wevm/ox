/**
 * Builds SLH-DSA engine slots from [fastslhdsa](https://github.com/gakonst/fastslhdsa),
 * an optional peer dependency that `ox/node` loads only when
 * `FastSlhDsa.engine` or `FastSlhDsa.install` asks for it.
 *
 * @module
 */
import type * as Engine from '../../core/Engine.js'
import { assertPrehash } from '../../core/internal/slhDsa.js'

/** A fastslhdsa parameter set, as the slot that uses it names it. */
export type Parameters = {
  /** Ox's default `sign`, for the entropy bytes fastslhdsa cannot accept. */
  fallback: Pick<engine.Complete, 'sign'>
  /** The loaded fastslhdsa package, from {@link load}. */
  fastslhdsa: Module
  /** fastslhdsa `ParameterSet` member. */
  set: 'SHA2_128S' | 'SHA2_256S' | 'SHAKE_128S' | 'SHAKE_256S'
  /** Threads each signature uses; `'auto'` is `min(logical CPUs, 8)`. */
  threads: Threads
}

/** Threads a fastslhdsa signature uses: 1 to 16, or `'auto'`. */
export type Threads = number | 'auto'

/**
 * Builds the fastslhdsa implementation of an SLH-DSA slot for one parameter
 * set.
 *
 * fastslhdsa implements every option Ox passes except caller-supplied entropy
 * bytes, which run on Ox's default implementation. Signing is deterministic
 * when `extraEntropy` is `false`, as in Ox's default.
 *
 * @internal
 */
export function engine(parameters: Parameters): engine.ReturnType {
  const { fallback, fastslhdsa, threads } = parameters
  const set = fastslhdsa.ParameterSet[parameters.set]
  const preHash = {
    sha256: fastslhdsa.PreHash.SHA2_256,
    sha512: fastslhdsa.PreHash.SHA2_512,
    shake128: fastslhdsa.PreHash.SHAKE_128,
    shake256: fastslhdsa.PreHash.SHAKE_256,
  } as const

  // Checking a key against PK.root, and building a multi-threaded signer,
  // each recompute the top XMSS tree, so both happen once per key here.
  const signer = (key: Engine.SlhDsaSignerKey): Engine.SlhDsaSigner => {
    // fastslhdsa copies key bytes with `slice`, which shares a Node `Buffer`'s
    // memory, and wipes its copy on close. Hand it a copy Ox owns instead.
    const bytes = Uint8Array.from('seed' in key ? key.seed : key.privateKey)
    const secretKey = (() => {
      try {
        return 'seed' in key
          ? fastslhdsa.keygenFromSeed(set, bytes).secretKey
          : fastslhdsa.SecretKey.fromBytes(set, bytes)
      } finally {
        bytes.fill(0)
      }
    })()
    let instance: Signer | undefined
    return {
      close() {
        instance?.close()
        secretKey.close()
      },
      publicKey: secretKey.publicKey.toBytes(),
      sign(payload, options) {
        const { context, extraEntropy, prehash } = options
        if (prehash) assertPrehash(prehash)
        // fastslhdsa draws its own randomizer, so fixed entropy stays on Ox's default.
        if (typeof extraEntropy !== 'boolean') {
          const privateKey = secretKey.exportBytes()
          try {
            return fallback.sign(payload, privateKey, options)
          } finally {
            privateKey.fill(0)
          }
        }
        if (threads !== 1)
          instance ??= new fastslhdsa.Signer(secretKey, {
            cacheLayers: 0,
            threads: threads === 'auto' ? 0 : threads,
          })
        const opts = context?.length ? { context } : {}
        const signature = (() => {
          if (prehash && extraEntropy)
            return instance
              ? instance.signPrehash(payload, preHash[prehash], opts)
              : fastslhdsa.signPrehash(
                  secretKey,
                  payload,
                  preHash[prehash],
                  opts,
                )
          if (prehash)
            return instance
              ? instance.signPrehashDeterministic(
                  payload,
                  preHash[prehash],
                  opts,
                )
              : fastslhdsa.signPrehashDeterministic(
                  secretKey,
                  payload,
                  preHash[prehash],
                  opts,
                )
          if (extraEntropy)
            return instance
              ? instance.sign(payload, opts)
              : fastslhdsa.sign(secretKey, payload, opts)
          return instance
            ? instance.signDeterministic(payload, opts)
            : fastslhdsa.signDeterministic(secretKey, payload, opts)
        })()
        return signature.toBytes()
      },
    }
  }

  return {
    keygen(seed) {
      const bytes = Uint8Array.from(seed)
      const { publicKey, secretKey } = (() => {
        try {
          return fastslhdsa.keygenFromSeed(set, bytes)
        } finally {
          bytes.fill(0)
        }
      })()
      try {
        return {
          publicKey: publicKey.toBytes(),
          secretKey: secretKey.exportBytes(),
        }
      } finally {
        secretKey.close()
      }
    },
    randomSecretKey() {
      const { secretKey } = fastslhdsa.keygen(set)
      try {
        return secretKey.exportBytes()
      } finally {
        secretKey.close()
      }
    },
    sign(payload, privateKey, options) {
      // fastslhdsa draws its own randomizer, so fixed entropy stays on Ox's default.
      if (typeof options.extraEntropy !== 'boolean')
        return fallback.sign(payload, privateKey, options)
      const key = signer({ privateKey })
      try {
        return key.sign(payload, options)
      } finally {
        key.close()
      }
    },
    signer,
    verify(signature, payload, publicKey, options) {
      const { context, prehash } = options
      if (prehash) assertPrehash(prehash)
      const key = fastslhdsa.PublicKey.fromBytes(set, publicKey)
      const opts = context?.length ? { context } : {}
      if (prehash)
        return fastslhdsa.verifyPrehash(
          key,
          payload,
          signature,
          preHash[prehash],
          opts,
        )
      return fastslhdsa.verify(key, payload, signature, opts)
    },
  }
}

export declare namespace engine {
  /** Every SLH-DSA primitive, each present. */
  type Complete = {
    [key in keyof Engine.SlhDsa]-?: NonNullable<Engine.SlhDsa[key]>
  }

  /** Every SLH-DSA primitive fastslhdsa implements. */
  type ReturnType = Pick<
    Complete,
    'keygen' | 'randomSecretKey' | 'sign' | 'signer' | 'verify'
  >
}

/**
 * Loads fastslhdsa's native addon, or returns `undefined` when the package is
 * missing, is an incompatible version, or would load its WebAssembly build.
 *
 * @internal
 */
export async function load(): Promise<Module | undefined> {
  // A computed specifier keeps bundlers from resolving the optional peer.
  const specifier = 'fastslhdsa'
  try {
    const fastslhdsa = (await import(
      /* webpackIgnore: true */ /* @vite-ignore */ specifier
    )) as Module
    const { abiVersion, backend } = fastslhdsa.info
    if (backend !== 'native' || abiVersion !== 1) return undefined
    return fastslhdsa
  } catch {
    return undefined
  }
}

/** The part of fastslhdsa's API (ABI version 1) that Ox uses. */
export type Module = {
  /** Loaded backend and its ABI version. */
  info: { abiVersion: number; backend: string }
  /** Parameter set constants. */
  ParameterSet: Record<Parameters['set'], ParameterSet>
  /** HashSLH-DSA prehash constants. */
  PreHash: Record<'SHA2_256' | 'SHA2_512' | 'SHAKE_128' | 'SHAKE_256', PreHash>
  /** Public key constructor. */
  PublicKey: { fromBytes(set: ParameterSet, bytes: Uint8Array): PublicKey }
  /** Multi-threaded signer for one key. */
  Signer: new (
    secretKey: SecretKey,
    options: { cacheLayers: 0 | 1 | 2; threads: number },
  ) => Signer
  /** Secret key constructor, which validates PK.root. */
  SecretKey: { fromBytes(set: ParameterSet, bytes: Uint8Array): SecretKey }
  /** Generates a key pair from OS randomness. */
  keygen(set: ParameterSet): KeyPair
  /** Expands a FIPS 205 seed into a key pair. */
  keygenFromSeed(set: ParameterSet, seed: Uint8Array): KeyPair
  /** Hedged pure SLH-DSA signature. */
  sign(
    secretKey: SecretKey,
    message: Uint8Array,
    options: ContextOptions,
  ): Signature
  /** Deterministic pure SLH-DSA signature. */
  signDeterministic(
    secretKey: SecretKey,
    message: Uint8Array,
    options: ContextOptions,
  ): Signature
  /** Hedged HashSLH-DSA signature. */
  signPrehash(
    secretKey: SecretKey,
    message: Uint8Array,
    preHash: PreHash,
    options: ContextOptions,
  ): Signature
  /** Deterministic HashSLH-DSA signature. */
  signPrehashDeterministic(
    secretKey: SecretKey,
    message: Uint8Array,
    preHash: PreHash,
    options: ContextOptions,
  ): Signature
  /** Verifies a pure SLH-DSA signature; `false` for any malformed signature. */
  verify(
    publicKey: PublicKey,
    message: Uint8Array,
    signature: Uint8Array,
    options: ContextOptions,
  ): boolean
  /** Verifies a HashSLH-DSA signature; `false` for any malformed signature. */
  verifyPrehash(
    publicKey: PublicKey,
    message: Uint8Array,
    signature: Uint8Array,
    preHash: PreHash,
    options: ContextOptions,
  ): boolean
}

/** Opaque fastslhdsa parameter set. */
type ParameterSet = object

/** Opaque fastslhdsa prehash. */
type PreHash = object

/** FIPS 205 context option. */
type ContextOptions = { context?: Uint8Array }

/** fastslhdsa key pair. */
type KeyPair = { publicKey: PublicKey; secretKey: SecretKey }

/** fastslhdsa public key. */
type PublicKey = { toBytes(): Uint8Array }

/** fastslhdsa secret key, wiped by `close`. */
type SecretKey = {
  close(): void
  exportBytes(): Uint8Array
  publicKey: PublicKey
}

/** fastslhdsa signer, whose threads `close` joins. */
type Signer = {
  close(): void
  sign(message: Uint8Array, options: ContextOptions): Signature
  signDeterministic(message: Uint8Array, options: ContextOptions): Signature
  signPrehash(
    message: Uint8Array,
    preHash: PreHash,
    options: ContextOptions,
  ): Signature
  signPrehashDeterministic(
    message: Uint8Array,
    preHash: PreHash,
    options: ContextOptions,
  ): Signature
}

/** fastslhdsa signature. */
type Signature = { toBytes(): Uint8Array }
