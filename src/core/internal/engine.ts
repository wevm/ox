/**
 * Engine slot contracts and the override registry.
 *
 * This module intentionally has **no imports**. It is pulled into the module
 * graph of every crypto module in ox, so it must not drag any dependency along
 * with it. That constraint is also why the contracts speak raw `Uint8Array`
 * rather than `Bytes.Bytes`/`Hex.Hex` -- coercion stays in the public module,
 * and the engine boundary is plain bytes in, plain bytes out.
 *
 * The registry holds **overrides only**. Defaults are never registered here,
 * because a registered default has to live on a complete slot object, and a
 * slot object is a single reachable value: esbuild cannot drop the properties
 * of one, so every default's `@noble/*` import survives into every bundle that
 * touches the slot. Measured on a keccak256-only bundle, that costs 5 kB gzip.
 * Instead each slot has a resolver module under `internal/` holding one binding
 * per primitive, and the fallback is chosen there, per primitive.
 *
 * @internal
 */

/**
 * Mutable hash state.
 *
 * `digestInto` consumes the state. `destroy` is idempotent, and no other method
 * may be called after the state is consumed or destroyed.
 *
 * @internal
 */
export type HashState = {
  /** Clones the current state. */
  clone(): HashState
  /** Destroys the state. */
  destroy(): void
  /**
   * Finalizes into `output` and consumes the state.
   *
   * A short output throws without consuming the state. A longer output keeps
   * bytes after the digest unchanged.
   */
  digestInto(output: Uint8Array): void
  /** Absorbs a message chunk. */
  update(input: Uint8Array): void
}

/**
 * Hash primitives. Synchronous, bytes in / bytes out.
 *
 * @internal
 */
export type Hash = {
  /** BLAKE3, 32-byte digest. */
  blake3?: ((input: Uint8Array) => Uint8Array) | undefined
  /** Creates a BLAKE3 state. */
  createBlake3?: (() => HashState) | undefined
  /** Creates an HMAC-SHA256 state. */
  createHmacSha256?: ((key: Uint8Array) => HashState) | undefined
  /** Creates a Keccak256 state. */
  createKeccak256?: (() => HashState) | undefined
  /** Creates a RIPEMD-160 state. */
  createRipemd160?: (() => HashState) | undefined
  /** Creates a SHA-256 state. */
  createSha256?: (() => HashState) | undefined
  /** HMAC-SHA256. */
  hmacSha256?:
    | ((key: Uint8Array, message: Uint8Array) => Uint8Array)
    | undefined
  /** Keccak256 (not FIPS-202 SHA3-256). */
  keccak256?: ((input: Uint8Array) => Uint8Array) | undefined
  /** RIPEMD-160. */
  ripemd160?: ((input: Uint8Array) => Uint8Array) | undefined
  /** SHA-256. */
  sha256?: ((input: Uint8Array) => Uint8Array) | undefined
}

/**
 * Short-Weierstrass ECDSA. Shared by the `Secp256k1` and `P256` slots.
 *
 * Signatures are always low-S normalized and always returned in 65-byte
 * recovered form -- the contract mandates it, so an engine cannot silently opt
 * out.
 *
 * @internal
 */
export type Ecdsa = {
  /** Derives an uncompressed (65-byte) public key. */
  getPublicKey?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /**
   * Computes a compressed (33-byte) ECDH shared secret.
   *
   * `publicKey` arrives in whichever SEC1 form the caller supplied, so an
   * implementation has to accept both the compressed 33-byte and uncompressed
   * 65-byte encodings.
   */
  getSharedSecret?:
    | ((privateKey: Uint8Array, publicKey: Uint8Array) => Uint8Array)
    | undefined
  /**
   * Recovers an uncompressed public key from a 65-byte `yParity || r || s`
   * signature, the same layout {@link Ecdsa.sign} returns.
   */
  recoverPublicKey?:
    | ((signature: Uint8Array, payload: Uint8Array) => Uint8Array)
    | undefined
  /** Generates a random private key. */
  randomSecretKey?: (() => Uint8Array) | undefined
  /** Signs a payload, returning 65 bytes of `yParity || r || s`. */
  sign?:
    | ((
        payload: Uint8Array,
        privateKey: Uint8Array,
        options: {
          /** Extra entropy for hedged signing, or `true` for random. */
          extraEntropy: boolean | Uint8Array
          /** Whether to hash the payload before signing. */
          prehash: boolean
        },
      ) => Uint8Array)
    | undefined
  /** Verifies a 64-byte compact (`r || s`) signature. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
        options: {
          /** Whether to hash the payload before verifying. */
          prehash: boolean
        },
      ) => boolean)
    | undefined
}

/**
 * Edwards-curve signatures (Ed25519).
 *
 * @internal
 */
export type Eddsa = {
  /** Derives a 32-byte public key. */
  getPublicKey?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /** Generates a random private key. */
  randomSecretKey?: (() => Uint8Array) | undefined
  /** Signs a payload, returning a 64-byte signature. */
  sign?:
    | ((payload: Uint8Array, privateKey: Uint8Array) => Uint8Array)
    | undefined
  /** Converts an Ed25519 public key to its X25519 (Montgomery) form. */
  toMontgomery?: ((publicKey: Uint8Array) => Uint8Array) | undefined
  /** Converts an Ed25519 private key to its X25519 (Montgomery) form. */
  toMontgomerySecret?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /** Verifies a 64-byte signature. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
      ) => boolean)
    | undefined
}

/**
 * leanSPHINCS hash-based signatures. Used by the `LeanSphincs` slot.
 *
 * Private keys cross this boundary as the 32-byte seed `S`, and signers take a
 * signing key: the seed with the kept part of the top tree, as
 * `getSigningKey` serializes it. Payloads are 36 bytes, and the caller checks
 * every length before calling.
 *
 * @internal
 */
export type LeanSphincs = {
  /**
   * Builds the signing key of a 32-byte seed that keeps the first `2^b`
   * leaves of the top tree. Its bytes 32 to 50 and 82 to 100 are the public
   * key `P ‖ root`.
   */
  getSigningKey?:
    | ((
        privateKey: Uint8Array,
        options: {
          /**
           * The height of the kept top tree, from 0 to 18: 10 for the
           * `standard` profile and 18 for `automated`.
           */
          b: number
        },
      ) => Uint8Array)
    | undefined
  /** Signs a 36-byte payload with a signing key, deterministically. */
  sign?:
    | ((payload: Uint8Array, signingKey: Uint8Array) => Uint8Array)
    | undefined
  /** Verifies a signature of a 36-byte payload. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
      ) => boolean)
    | undefined
}

/**
 * Module-lattice digital signatures (ML-DSA, FIPS 204). Used by the `MlDsa44`,
 * `MlDsa65`, and `MlDsa87` slots.
 *
 * Private keys cross this boundary in their 32-byte seed form (`ξ`), never as
 * the expanded secret key -- the seed is the canonical interchange form, and an
 * engine expands it internally.
 *
 * @internal
 */
export type MlDsa = {
  /** Derives the public key from a 32-byte private-key seed. */
  getPublicKey?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /** Generates a random 32-byte private-key seed. */
  randomSecretKey?: (() => Uint8Array) | undefined
  /** Signs a payload. */
  sign?:
    | ((
        payload: Uint8Array,
        privateKey: Uint8Array,
        options: {
          /** Context string for domain separation, at most 255 bytes. */
          context?: Uint8Array | undefined
          /**
           * Extra entropy for hedged signing: exactly 32 bytes, `true` for 32
           * random bytes, or `false` for the deterministic variant.
           */
          extraEntropy: boolean | Uint8Array
        },
      ) => Uint8Array)
    | undefined
  /** Verifies a signature. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
        options: {
          /** Context string for domain separation, at most 255 bytes. */
          context?: Uint8Array | undefined
        },
      ) => boolean)
    | undefined
}

/** Prehash algorithms supported by SLH-DSA (FIPS 205 HashSLH-DSA). @internal */
export type SlhDsaPrehash = 'sha256' | 'sha512' | 'shake128' | 'shake256'

/** Options every SLH-DSA `sign` primitive takes. @internal */
export type SlhDsaSignOptions = {
  /** Context string for domain separation, at most 255 bytes. */
  context?: Uint8Array | undefined
  /** Extra entropy for hedged signing. */
  extraEntropy: boolean | Uint8Array
  /** Optional HashSLH-DSA prehash algorithm. */
  prehash?: SlhDsaPrehash | undefined
}

/**
 * Key an {@link SlhDsaSigner} holds: a private key, or a FIPS 205 key
 * generation seed (`SK.seed || SK.prf || PK.seed`).
 *
 * @internal
 */
export type SlhDsaSignerKey = { privateKey: Uint8Array } | { seed: Uint8Array }

/**
 * One SLH-DSA key prepared for repeated signing; `close` wipes it.
 *
 * @internal
 */
export type SlhDsaSigner = {
  /** Wipes the key and releases the engine's signing state. */
  close(): void
  /** Public key (`PK.seed || PK.root`). */
  publicKey: Uint8Array
  /** Signs `payload` with the held key. */
  sign(payload: Uint8Array, options: SlhDsaSignOptions): Uint8Array
}

/**
 * Stateless hash-based digital signatures (SLH-DSA, FIPS 205). Used by the
 * `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s`
 * slots.
 *
 * @internal
 */
export type SlhDsa = {
  /** Extracts the public key from a private key. */
  getPublicKey?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /** Expands a 3n-byte FIPS 205 seed into a key pair. */
  keygen?:
    | ((seed: Uint8Array) => { publicKey: Uint8Array; secretKey: Uint8Array })
    | undefined
  /** Generates a random private key. */
  randomSecretKey?: (() => Uint8Array) | undefined
  /** Signs a payload using pure SLH-DSA or HashSLH-DSA. */
  sign?:
    | ((
        payload: Uint8Array,
        privateKey: Uint8Array,
        options: SlhDsaSignOptions,
      ) => Uint8Array)
    | undefined
  /**
   * Prepares one key for repeated signing: an engine checks the key and builds
   * its signing state once instead of on every `sign`.
   */
  signer?: ((key: SlhDsaSignerKey) => SlhDsaSigner) | undefined
  /** Verifies a signature using pure SLH-DSA or HashSLH-DSA. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
        options: {
          /** Context string for domain separation, at most 255 bytes. */
          context?: Uint8Array | undefined
          /** Optional HashSLH-DSA prehash algorithm. */
          prehash?: SlhDsaPrehash | undefined
        },
      ) => boolean)
    | undefined
}

/**
 * Montgomery-curve key agreement (X25519).
 *
 * @internal
 */
export type Ecdh = {
  /** Derives a 32-byte public key. */
  getPublicKey?: ((privateKey: Uint8Array) => Uint8Array) | undefined
  /** Computes a 32-byte shared secret. */
  getSharedSecret?:
    | ((privateKey: Uint8Array, publicKey: Uint8Array) => Uint8Array)
    | undefined
  /** Generates a random private key. */
  randomSecretKey?: (() => Uint8Array) | undefined
}

/**
 * Key derivation and symmetric primitives used by keystores.
 *
 * The `*Async` functions resolve independently of their synchronous twins --
 * an engine that supplies only `scrypt` leaves `scryptAsync` on the default
 * implementation, because wrapping a long synchronous call in a promise is
 * worse than a genuinely yielding one.
 *
 * @internal
 */
export type Keystore = {
  /** AES-CTR decryption (key length selects AES-128/192/256). */
  aesCtrDecrypt?:
    | ((key: Uint8Array, iv: Uint8Array, data: Uint8Array) => Uint8Array)
    | undefined
  /** AES-CTR encryption (key length selects AES-128/192/256). */
  aesCtrEncrypt?:
    | ((key: Uint8Array, iv: Uint8Array, data: Uint8Array) => Uint8Array)
    | undefined
  /** PBKDF2-HMAC-SHA256. */
  pbkdf2Sha256?:
    | ((
        password: Uint8Array,
        salt: Uint8Array,
        options: { c: number; dkLen: number },
      ) => Uint8Array)
    | undefined
  /** Asynchronous PBKDF2-HMAC-SHA256. */
  pbkdf2Sha256Async?:
    | ((
        password: Uint8Array,
        salt: Uint8Array,
        options: { c: number; dkLen: number },
      ) => Promise<Uint8Array>)
    | undefined
  /** scrypt. */
  scrypt?:
    | ((
        password: Uint8Array,
        salt: Uint8Array,
        options: { N: number; dkLen: number; p: number; r: number },
      ) => Uint8Array)
    | undefined
  /** Asynchronous scrypt. */
  scryptAsync?:
    | ((
        password: Uint8Array,
        salt: Uint8Array,
        options: { N: number; dkLen: number; p: number; r: number },
      ) => Promise<Uint8Array>)
    | undefined
}

/**
 * BIP-39 seed derivation (PBKDF2-HMAC-SHA512, 2048 iterations).
 *
 * Mnemonic generation, validation, and the wordlists themselves are plain data
 * and string handling, so they are not part of the engine boundary.
 *
 * @internal
 */
export type Mnemonic = {
  /** Derives a 64-byte seed from a mnemonic phrase and optional passphrase. */
  toSeed?: ((mnemonic: string, passphrase?: string) => Uint8Array) | undefined
}

/**
 * BLS12-381 operations.
 *
 * Points cross this boundary in their compressed serialized form (48 bytes for
 * G1, 96 for G2), never as projective coordinate triples -- an engine backed by
 * a native library cannot be expected to reproduce another library's internal
 * point representation.
 *
 * @internal
 */
export type Bls = {
  /** Aggregates compressed points of the same group. */
  aggregate?:
    | ((points: readonly Uint8Array[], group: 'G1' | 'G2') => Uint8Array)
    | undefined
  /** Derives a compressed public key in the given group. */
  getPublicKey?:
    | ((privateKey: Uint8Array, group: 'G1' | 'G2') => Uint8Array)
    | undefined
  /** Generates a random private key. */
  randomSecretKey?: (() => Uint8Array) | undefined
  /** Signs a payload, returning a compressed point in the opposite group. */
  sign?:
    | ((
        payload: Uint8Array,
        privateKey: Uint8Array,
        options: {
          /** Domain separation tag for hash-to-curve. */
          dst?: Uint8Array | undefined
          /** Group of the signature. */
          group: 'G1' | 'G2'
        },
      ) => Uint8Array)
    | undefined
  /** Verifies a compressed signature against a compressed public key. */
  verify?:
    | ((
        signature: Uint8Array,
        payload: Uint8Array,
        publicKey: Uint8Array,
        options: {
          /** Domain separation tag for hash-to-curve. */
          dst?: Uint8Array | undefined
          /** Group of the signature. */
          signatureGroup: 'G1' | 'G2'
        },
      ) => boolean)
    | undefined
}

/**
 * Root engine type. Slots and functions are optional; omissions preserve
 * earlier overrides, or use Ox's default when none exists.
 *
 * @internal
 */
export type Engine = {
  /** Implementation for [`Bls`](/api/Bls). */
  Bls?: Bls | undefined
  /** Implementation for [`Ed25519`](/api/Ed25519). */
  Ed25519?: Eddsa | undefined
  /** Implementation for [`Hash`](/api/Hash). */
  Hash?: Hash | undefined
  /** Implementation for [`Keystore`](/api/Keystore). */
  Keystore?: Keystore | undefined
  /** Implementation for [`LeanSphincs`](/api/LeanSphincs). */
  LeanSphincs?: LeanSphincs | undefined
  /** Implementation for [`MlDsa44`](/api/MlDsa44). */
  MlDsa44?: MlDsa | undefined
  /** Implementation for [`MlDsa65`](/api/MlDsa65). */
  MlDsa65?: MlDsa | undefined
  /** Implementation for [`MlDsa87`](/api/MlDsa87). */
  MlDsa87?: MlDsa | undefined
  /** Implementation for [`Mnemonic`](/api/Mnemonic). */
  Mnemonic?: Mnemonic | undefined
  /** Implementation for [`P256`](/api/P256). */
  P256?: Ecdsa | undefined
  /** Implementation for [`Secp256k1`](/api/Secp256k1). */
  Secp256k1?: Ecdsa | undefined
  /** Implementation for [`SlhDsaSha2_128s`](/api/SlhDsaSha2_128s). */
  SlhDsaSha2_128s?: SlhDsa | undefined
  /** Implementation for [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s). */
  SlhDsaSha2_256s?: SlhDsa | undefined
  /** Implementation for [`SlhDsaShake128s`](/api/SlhDsaShake128s). */
  SlhDsaShake128s?: SlhDsa | undefined
  /** Implementation for [`SlhDsaShake256s`](/api/SlhDsaShake256s). */
  SlhDsaShake256s?: SlhDsa | undefined
  /** Implementation for [`X25519`](/api/X25519). */
  X25519?: Ecdh | undefined
}

/**
 * A slot with every function present.
 *
 * Slots are optional all the way down so that an engine can fill in as little
 * as it likes. ox's own default implementations are held to the opposite
 * standard: they back every function ox routes, so they are declared against
 * this instead, and a default that goes missing or drifts from the contract
 * fails to compile.
 *
 * @internal
 */
export type Complete<slot> = { [key in keyof slot]-?: NonNullable<slot[key]> }

/**
 * Recognized slot names, in the order they appear on {@link Engine}.
 *
 * @internal
 */
export const slots = [
  'Bls',
  'Ed25519',
  'Hash',
  'Keystore',
  'LeanSphincs',
  'MlDsa44',
  'MlDsa65',
  'MlDsa87',
  'Mnemonic',
  'P256',
  'Secp256k1',
  'SlhDsaSha2_128s',
  'SlhDsaSha2_256s',
  'SlhDsaShake128s',
  'SlhDsaShake256s',
  'X25519',
] as const satisfies readonly (keyof Engine)[]

/**
 * Recognized primitive names, per slot.
 *
 * An override stored under a name no resolver reads is invisible: the default
 * keeps running and nothing is reported, so a typo looks exactly like success.
 * That is worst for the callers who can least afford it -- someone installing a
 * policy-constrained or hardware-backed implementation silently gets ox's
 * default instead. {@link Engine.set} checks against this to make it loud.
 *
 * @internal
 */
export const primitives = {
  Bls: ['aggregate', 'getPublicKey', 'randomSecretKey', 'sign', 'verify'],
  Ed25519: [
    'getPublicKey',
    'randomSecretKey',
    'sign',
    'toMontgomery',
    'toMontgomerySecret',
    'verify',
  ],
  Hash: [
    'blake3',
    'createBlake3',
    'createHmacSha256',
    'createKeccak256',
    'createRipemd160',
    'createSha256',
    'hmacSha256',
    'keccak256',
    'ripemd160',
    'sha256',
  ],
  Keystore: [
    'aesCtrDecrypt',
    'aesCtrEncrypt',
    'pbkdf2Sha256',
    'pbkdf2Sha256Async',
    'scrypt',
    'scryptAsync',
  ],
  LeanSphincs: ['getSigningKey', 'sign', 'verify'],
  MlDsa44: ['getPublicKey', 'randomSecretKey', 'sign', 'verify'],
  MlDsa65: ['getPublicKey', 'randomSecretKey', 'sign', 'verify'],
  MlDsa87: ['getPublicKey', 'randomSecretKey', 'sign', 'verify'],
  Mnemonic: ['toSeed'],
  P256: [
    'getPublicKey',
    'getSharedSecret',
    'recoverPublicKey',
    'randomSecretKey',
    'sign',
    'verify',
  ],
  Secp256k1: [
    'getPublicKey',
    'getSharedSecret',
    'recoverPublicKey',
    'randomSecretKey',
    'sign',
    'verify',
  ],
  SlhDsaSha2_128s: [
    'getPublicKey',
    'keygen',
    'randomSecretKey',
    'sign',
    'signer',
    'verify',
  ],
  SlhDsaSha2_256s: [
    'getPublicKey',
    'keygen',
    'randomSecretKey',
    'sign',
    'signer',
    'verify',
  ],
  SlhDsaShake128s: [
    'getPublicKey',
    'keygen',
    'randomSecretKey',
    'sign',
    'signer',
    'verify',
  ],
  SlhDsaShake256s: [
    'getPublicKey',
    'keygen',
    'randomSecretKey',
    'sign',
    'signer',
    'verify',
  ],
  X25519: ['getPublicKey', 'getSharedSecret', 'randomSecretKey'],
} as const satisfies {
  [key in keyof Engine]-?: readonly (keyof Complete<NonNullable<Engine[key]>>)[]
}

/**
 * The installed overrides. Empty by default -- a bare object literal, so
 * bundlers treat it as side-effect free.
 *
 * @internal
 */
export const overrides: Engine = {}

/**
 * Merges overrides into the registry, one level deep. A slot set to `undefined`
 * is removed.
 *
 * @internal
 */
export function merge(value: Engine) {
  for (const key of Object.keys(value) as (keyof Engine)[]) {
    const slot = value[key]
    if (slot === undefined) {
      delete overrides[key]
      continue
    }
    // A member set to `undefined` clears that primitive. Spreading would keep
    // it as an own property: calls still fall through to the default, but
    // `get` would report an override that is not there.
    const merged: Record<string, unknown> = { ...overrides[key] }
    for (const [name, fn] of Object.entries(slot)) {
      if (fn === undefined) delete merged[name]
      else merged[name] = fn
    }
    // An empty slot stays: `set({ Hash: {} })` is a no-op a caller wrote
    // deliberately, and `get` has always reported it.
    overrides[key] = merged as never
  }
}

/**
 * Removes one slot, or every slot when `slot` is omitted.
 *
 * @internal
 */
export function reset(slot?: keyof Engine) {
  if (slot) delete overrides[slot]
  else
    for (const key of Object.keys(overrides) as (keyof Engine)[])
      delete overrides[key]
}
