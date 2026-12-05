import { ml_dsa87 } from '@noble/post-quantum/ml-dsa'
import { randomBytes } from '@noble/post-quantum/utils'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hash from './Hash.js'
import * as Hex from './Hex.js'
import * as Entropy from './internal/entropy.js'
import * as keyDerivation from './internal/keyDerivation.js'
import { overrides } from './internal/mlDsa87.js'
import * as mnemonic_ from './internal/mnemonic.js'

/** Re-export of noble/post-quantum ML-DSA-87 utilities. */
export const noble = ml_dsa87

/** Runtime shape of noble's ML-DSA-87 signer, which accepts a FIPS 204 context. */
const signer = ml_dsa87 as unknown as {
  keygen: (seed: Uint8Array) => {
    publicKey: Uint8Array
    secretKey: Uint8Array
  }
  sign: (
    secretKey: Uint8Array,
    msg: Uint8Array,
    ctx?: Uint8Array,
    random?: Uint8Array,
  ) => Uint8Array
  verify: (
    publicKey: Uint8Array,
    msg: Uint8Array,
    sig: Uint8Array,
    ctx?: Uint8Array,
  ) => boolean
}

/** Size of an ML-DSA-87 private key (seed) in bytes. */
export const privateKeySize = 32

/** Size of an ML-DSA-87 public key in bytes. */
export const publicKeySize = 2592

/** Size of an ML-DSA-87 signature in bytes. */
export const signatureSize = 4627

/** Size of the hedged-signing randomizer in bytes. */
const entropySize = 32

/**
 * Creates a new ML-DSA-87 key pair consisting of a private key and its
 * corresponding public key.
 *
 * The private key is the 32-byte seed (`ξ`) from FIPS 204 key generation —
 * the canonical interchange form of an ML-DSA private key. The 2,592-byte
 * public key is deterministically expanded from it.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const { privateKey, publicKey } = MlDsa87.createKeyPair()
 * ```
 *
 * @param options - The options to generate the key pair.
 * @returns The generated key pair containing both private and public keys.
 */
export function createKeyPair<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: createKeyPair.Options<as> = {},
): createKeyPair.ReturnType<as> {
  const { as = 'Hex' } = options
  const privateKey = randomPrivateKey({ as })
  const publicKey = getPublicKey({ privateKey, as })

  return {
    privateKey: privateKey as never,
    publicKey: publicKey as never,
  }
}

export declare namespace createKeyPair {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private and public keys.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    privateKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
    publicKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
  }

  type ErrorType =
    | randomPrivateKey.ErrorType
    | getPublicKey.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Derives an ML-DSA-87 private key from a 32-byte WebAuthn PRF output.
 *
 * The permanent derivation contract uses the PRF output as the HMAC-SHA256
 * key. The HMAC message uses the `ox.mldsa87.fromPrf.v1` domain followed by a
 * 32-bit big-endian counter set to zero.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const privateKey = MlDsa87.fromPrf(
 *   '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
 * )
 * ```
 *
 * @param value - A 32-byte WebAuthn PRF output.
 * @param options - Options.
 * @returns An ML-DSA-87 private key (32-byte seed).
 */
export function fromPrf<as extends 'Hex' | 'Bytes' = 'Hex'>(
  value: Hex.Hex | Bytes.Bytes,
  options: fromPrf.Options<as> = {},
): fromPrf.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = Bytes.from(value)
  if (bytes.length !== 32) throw new InvalidPrfSizeError({ size: bytes.length })

  const privateKey = Hash.hmac256(
    bytes,
    Bytes.concat(fromPrfDomain, Bytes.fromNumber(0, { size: 4 })),
    { as: 'Bytes' },
  )
  if (as === 'Hex') {
    const value = Hex.fromBytes(privateKey)
    privateKey.fill(0)
    return value as never
  }
  return privateKey as never
}

export declare namespace fromPrf {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.concat.ErrorType
    | Bytes.from.ErrorType
    | Bytes.fromNumber.ErrorType
    | Hash.hmac256.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidPrfSizeError
    | Errors.GlobalErrorType
}

/**
 * Derives an ML-DSA-87 private key from a BIP-39 mnemonic.
 *
 * This is equivalent to passing `Mnemonic.toSeed(mnemonic, { passphrase })`
 * to {@link ox#MlDsa87.(fromSeed:function)}.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const privateKey = MlDsa87.fromMnemonic(
 *   'test test test test test test test test test test test junk'
 * )
 * ```
 *
 * @param mnemonic - BIP-39 mnemonic phrase.
 * @param options - Options.
 * @returns An ML-DSA-87 private key (32-byte seed).
 */
export function fromMnemonic<as extends 'Hex' | 'Bytes' = 'Hex'>(
  mnemonic: string,
  options: fromMnemonic.Options<as> = {},
): fromMnemonic.ReturnType<as> {
  const { passphrase } = options
  const seed = mnemonic_.toSeed(mnemonic, { passphrase })
  try {
    return fromSeed(seed, options)
  } finally {
    seed.fill(0)
  }
}

export declare namespace fromMnemonic {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /** Optional BIP-39 passphrase. */
    passphrase?: string | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = fromSeed.ReturnType<as>

  type ErrorType = fromSeed.ErrorType
}

/**
 * Derives an ML-DSA-87 private key from a seed.
 *
 * The seed must contain at least 32 bytes of cryptographically strong key
 * material. Do not pass a password directly; use a password KDF first.
 *
 * The permanent derivation contract uses the seed as the HMAC-SHA256
 * key. The HMAC message uses the `ox.mldsa87.fromSeed.v1` domain followed by a
 * 32-bit big-endian counter set to zero.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const privateKey = MlDsa87.fromSeed(
 *   '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
 * )
 * ```
 *
 * @param seed - Seed containing at least 32 bytes of cryptographically strong key material.
 * @param options - Options.
 * @returns An ML-DSA-87 private key (32-byte seed).
 */
export function fromSeed<as extends 'Hex' | 'Bytes' = 'Hex'>(
  seed: Hex.Hex | Bytes.Bytes,
  options: fromSeed.Options<as> = {},
): fromSeed.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = Bytes.from(seed)
  if (bytes.length < 32) throw new InvalidSeedSizeError({ size: bytes.length })

  const privateKey = keyDerivation.derive(bytes, fromSeedDomain)
  if (as === 'Hex') {
    const value = Hex.fromBytes(privateKey)
    privateKey.fill(0)
    return value as never
  }
  return privateKey as never
}

export declare namespace fromSeed {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | keyDerivation.derive.ErrorType
    | InvalidSeedSizeError
    | Errors.GlobalErrorType
}

/**
 * Computes the ML-DSA-87 public key from a provided private key.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const publicKey = MlDsa87.getPublicKey({
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The options to compute the public key.
 * @returns The computed 2,592-byte public key.
 */
export function getPublicKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getPublicKey.Options<as>,
): getPublicKey.ReturnType<as> {
  const { as = 'Hex', privateKey } = options
  const privateKeyBytes = toPrivateKeyBytes(privateKey)
  const publicKey = (() => {
    const override = overrides.MlDsa87?.getPublicKey
    if (override) return override(privateKeyBytes)
    const { publicKey, secretKey } = signer.keygen(privateKeyBytes)
    secretKey.fill(0)
    return publicKey
  })()
  if (as === 'Hex') return Hex.fromBytes(publicKey) as never
  return publicKey as never
}

export declare namespace getPublicKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned public key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /**
     * Private key (32-byte seed) to compute the public key from.
     */
    privateKey: Hex.Hex | Bytes.Bytes
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Generates a random ML-DSA-87 private key (32-byte seed).
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const privateKey = MlDsa87.randomPrivateKey()
 * ```
 *
 * @param options - The options to generate the private key.
 * @returns The generated private key.
 */
export function randomPrivateKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: randomPrivateKey.Options<as> = {},
): randomPrivateKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = randomBytes(privateKeySize)
  if (as === 'Hex') {
    const value = Hex.fromBytes(bytes)
    bytes.fill(0)
    return value as never
  }
  return bytes as never
}

export declare namespace randomPrivateKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType = Hex.fromBytes.ErrorType | Errors.GlobalErrorType
}

/**
 * Signs the payload with the provided private key and returns an ML-DSA-87
 * signature (4,627 bytes).
 *
 * Uses pure ML-DSA (FIPS 204 Algorithm 2) with an optional context string.
 *
 * Signing is deterministic by default. Set `extraEntropy` to `true` (or to 32
 * bytes of entropy) for the hedged variant of FIPS 204, which protects against
 * fault attacks and randomness-reuse pitfalls at the cost of reproducibility.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const signature = MlDsa87.sign({
 *   // [!code focus]
 *   payload: '0xdeadbeef', // [!code focus]
 *   privateKey: '0x...' // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The signing options.
 * @returns The ML-DSA-87 signature.
 */
export function sign<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: sign.Options<as>,
): sign.ReturnType<as> {
  const {
    as = 'Hex',
    extraEntropy = Entropy.extraEntropy,
    payload,
    privateKey,
  } = options
  const privateKeyBytes = toPrivateKeyBytes(privateKey)
  const context = toContextBytes(options.context)
  const random = (() => {
    if (extraEntropy === false) return undefined
    if (extraEntropy === true) return randomBytes(entropySize)
    const bytes = Bytes.from(extraEntropy)
    if (bytes.length !== entropySize)
      throw new InvalidExtraEntropySizeError({ size: bytes.length })
    return bytes
  })()
  const override = overrides.MlDsa87?.sign
  if (override) {
    const signatureBytes = override(Bytes.from(payload), privateKeyBytes, {
      context,
      extraEntropy: random ?? false,
    })
    if (as === 'Hex') return Hex.fromBytes(signatureBytes) as never
    return signatureBytes as never
  }
  const { secretKey } = signer.keygen(privateKeyBytes)
  try {
    const signatureBytes = signer.sign(
      secretKey,
      Bytes.from(payload),
      context,
      random,
    )
    if (as === 'Hex') return Hex.fromBytes(signatureBytes) as never
    return signatureBytes as never
  } finally {
    secretKey.fill(0)
  }
}

export declare namespace sign {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned signature.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /**
     * Context string for domain separation, at most 255 bytes.
     * @default empty
     */
    context?: Hex.Hex | Bytes.Bytes | undefined
    /**
     * Extra entropy to add to the signing process. Setting to `true` enables
     * hedged signing with 32 fresh random bytes; 32 bytes may be supplied
     * directly instead.
     * @default false
     */
    extraEntropy?: boolean | Hex.Hex | Bytes.Bytes | undefined
    /**
     * Payload to sign.
     */
    payload: Hex.Hex | Bytes.Bytes
    /**
     * ML-DSA-87 private key (32-byte seed).
     */
    privateKey: Hex.Hex | Bytes.Bytes
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidContextSizeError
    | InvalidExtraEntropySizeError
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Verifies a payload was signed by the provided public key.
 *
 * @example
 * ```ts twoslash
 * import { MlDsa87 } from 'ox'
 *
 * const { privateKey, publicKey } = MlDsa87.createKeyPair()
 * const signature = MlDsa87.sign({
 *   payload: '0xdeadbeef',
 *   privateKey
 * })
 *
 * const verified = MlDsa87.verify({
 *   // [!code focus]
 *   publicKey, // [!code focus]
 *   payload: '0xdeadbeef', // [!code focus]
 *   signature // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The verification options.
 * @returns Whether the payload was signed by the provided public key.
 */
export function verify(options: verify.Options): boolean {
  const { payload, publicKey, signature } = options
  const context = toContextBytes(options.context)
  const publicKeyBytes = Bytes.from(publicKey)
  const signatureBytes = Bytes.from(signature)
  if (
    publicKeyBytes.length !== publicKeySize ||
    signatureBytes.length !== signatureSize
  )
    return false
  const override = overrides.MlDsa87?.verify
  if (override)
    return override(signatureBytes, Bytes.from(payload), publicKeyBytes, {
      context,
    })
  return signer.verify(
    publicKeyBytes,
    Bytes.from(payload),
    signatureBytes,
    context,
  )
}

export declare namespace verify {
  type Options = {
    /**
     * Context string for domain separation, at most 255 bytes.
     * @default empty
     */
    context?: Hex.Hex | Bytes.Bytes | undefined
    /** Payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
    /** Public key that signed the payload (2,592 bytes). */
    publicKey: Hex.Hex | Bytes.Bytes
    /** Signature of the payload (4,627 bytes). */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType =
    | Bytes.from.ErrorType
    | InvalidContextSizeError
    | Errors.GlobalErrorType
}

/** Thrown when a context string exceeds the 255-byte FIPS 204 limit. */
export class InvalidContextSizeError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidContextSizeError'

  constructor(options: InvalidContextSizeError.Options) {
    super(`Context must be at most 255 bytes. Received ${options.size} bytes.`)
  }
}

export declare namespace InvalidContextSizeError {
  /** Options for `InvalidContextSizeError`. */
  type Options = {
    /** Received context size. */
    size: number
  }
}

/** Thrown when extra entropy is not 32 bytes. */
export class InvalidExtraEntropySizeError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidExtraEntropySizeError'

  constructor(options: InvalidExtraEntropySizeError.Options) {
    super(
      `Extra entropy must be exactly 32 bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidExtraEntropySizeError {
  /** Options for `InvalidExtraEntropySizeError`. */
  type Options = {
    /** Received extra entropy size. */
    size: number
  }
}

/** Thrown when a WebAuthn PRF output is not 32 bytes. */
export class InvalidPrfSizeError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidPrfSizeError'

  constructor(options: InvalidPrfSizeError.Options) {
    super(
      `PRF output must be exactly 32 bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidPrfSizeError {
  /** Options for `InvalidPrfSizeError`. */
  type Options = {
    /** Received PRF output size. */
    size: number
  }
}

/** Thrown when a private key is not a 32-byte seed. */
export class InvalidPrivateKeySizeError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidPrivateKeySizeError'

  constructor(options: InvalidPrivateKeySizeError.Options) {
    super(
      `Private key must be exactly 32 bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidPrivateKeySizeError {
  /** Options for `InvalidPrivateKeySizeError`. */
  type Options = {
    /** Received private key size. */
    size: number
  }
}

/** Thrown when a seed contains fewer than 32 bytes. */
export class InvalidSeedSizeError extends Errors.BaseError {
  override readonly name = 'MlDsa87.InvalidSeedSizeError'

  constructor(options: InvalidSeedSizeError.Options) {
    super(
      `Seed must contain at least 32 bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidSeedSizeError {
  /** Options for `InvalidSeedSizeError`. */
  type Options = {
    /** Received seed size. */
    size: number
  }
}

function toContextBytes(
  context: Hex.Hex | Bytes.Bytes | undefined,
): Bytes.Bytes | undefined {
  if (context === undefined) return undefined
  const bytes = Bytes.from(context)
  if (bytes.length > 255)
    throw new InvalidContextSizeError({ size: bytes.length })
  return bytes
}

function toPrivateKeyBytes(privateKey: Hex.Hex | Bytes.Bytes): Bytes.Bytes {
  const bytes = Bytes.from(privateKey)
  if (bytes.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: bytes.length })
  return bytes
}

const fromPrfDomain = /*#__PURE__*/ Bytes.fromString('ox.mldsa87.fromPrf.v1')
const fromSeedDomain = /*#__PURE__*/ Bytes.fromString('ox.mldsa87.fromSeed.v1')
