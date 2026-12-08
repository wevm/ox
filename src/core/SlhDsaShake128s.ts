import { slh_dsa_shake_128s } from '@noble/post-quantum/slh-dsa'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as Entropy from './internal/entropy.js'
import * as mnemonic_ from './internal/mnemonic.js'
import {
  copyInputs,
  createPrimitives,
  deriveSeed,
  type SignOptions,
} from './internal/slhDsa.js'

/**
 * Re-export of noble/post-quantum SLH-DSA-SHAKE-128s utilities, whose `keygen`
 * and `sign` take copies of their byte inputs.
 */
export const noble = /*#__PURE__*/ copyInputs(slh_dsa_shake_128s)

const engine = /*#__PURE__*/ createPrimitives('SlhDsaShake128s', noble, 32)

/** Size of an SLH-DSA-SHAKE-128s private key (`SK.seed || SK.prf || PK.seed || PK.root`) in bytes. */
export const privateKeySize = 64

/** Size of an SLH-DSA-SHAKE-128s public key (`PK.seed || PK.root`) in bytes. */
export const publicKeySize = 32

/** Size of an SLH-DSA-SHAKE-128s key generation seed (`SK.seed || SK.prf || PK.seed`) in bytes. */
export const seedSize = 48

/** Size of an SLH-DSA-SHAKE-128s signature in bytes. */
export const signatureSize = 7856

/** Size of the hedged-signing randomizer in bytes. */
const entropySize = 16

/** Prehash algorithms accepted for HashSLH-DSA (FIPS 205 Algorithm 23 / 25). */
export type Prehash = 'sha256' | 'sha512' | 'shake128' | 'shake256'

/**
 * Creates a new SLH-DSA-SHAKE-128s key pair consisting of a private key and its
 * corresponding public key.
 *
 * Following FIPS 205, the private key is `SK.seed || SK.prf || PK.seed || PK.root`
 * (64 bytes) and the public key is `PK.seed || PK.root` (32 bytes).
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const { privateKey, publicKey } = SlhDsaShake128s.createKeyPair()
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
 * Creates a signer that holds one SLH-DSA-SHAKE-128s private key for repeated
 * signing. Pass the private key, or the seed that
 * {@link ox#SlhDsaShake128s.(fromSeed:function)} derives it from.
 *
 * A signer gives the same signatures as {@link ox#SlhDsaShake128s.(sign:function)}.
 * An engine installed with `FastSlhDsa` from `ox/node` checks the key against
 * `PK.root` and builds its signing state once per signer instead of on every
 * signature. From a seed, key generation computes `PK.root` itself, so the
 * separate check is skipped.
 *
 * Call `close` when done: it wipes the key and releases the engine's signing
 * state. Signing after `close` throws.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const signer = SlhDsaShake128s.createSigner({ privateKey: '0x...' })
 * const signature = signer.sign({ payload: '0xdeadbeef' })
 * signer.close()
 * ```
 *
 * @param options - The private key or seed to sign with.
 * @returns The signer.
 */
export function createSigner(options: createSigner.Options): Signer {
  const key = (() => {
    if ('seed' in options) {
      const bytes = Bytes.from(options.seed)
      if (bytes.length < 32)
        throw new InvalidSeedSizeError({ size: bytes.length })
      return { seed: deriveSeed(bytes, fromSeedDomain, seedSize) }
    }
    const privateKey = Bytes.from(options.privateKey)
    if (privateKey.length !== privateKeySize)
      throw new InvalidPrivateKeySizeError({ size: privateKey.length })
    return { privateKey }
  })()
  const signer = (() => {
    try {
      return engine.signer(key)
    } finally {
      if ('seed' in key) key.seed.fill(0)
    }
  })()
  let closed = false
  return {
    close() {
      if (closed) return
      closed = true
      signer.close()
    },
    publicKey: Hex.fromBytes(signer.publicKey),
    sign(options) {
      if (closed) throw new SignerClosedError()
      const { as = 'Hex', payload } = options
      const signature = signer.sign(Bytes.from(payload), toSignOptions(options))
      if (as === 'Hex') return Hex.fromBytes(signature) as never
      return signature as never
    },
  }
}

export declare namespace createSigner {
  type Options =
    | {
        /** SLH-DSA-SHAKE-128s private key (64 bytes). */
        privateKey: Hex.Hex | Bytes.Bytes
      }
    | {
        /**
         * Seed containing at least 32 bytes of cryptographically strong key
         * material, as {@link ox#SlhDsaShake128s.(fromSeed:function)} takes it.
         */
        seed: Hex.Hex | Bytes.Bytes
      }

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidPrivateKeySizeError
    | InvalidSeedSizeError
    | Errors.GlobalErrorType
}

/** An SLH-DSA-SHAKE-128s signer from {@link ox#SlhDsaShake128s.(createSigner:function)}. */
export type Signer = {
  /** Wipes the key and releases the engine's signing state. Idempotent. */
  close: () => void
  /** Public key of the held private key. */
  publicKey: Hex.Hex
  /**
   * Signs the payload with the held private key, as
   * {@link ox#SlhDsaShake128s.(sign:function)} does.
   */
  sign: <as extends 'Hex' | 'Bytes' = 'Hex'>(
    options: Omit<sign.Options<as>, 'privateKey'>,
  ) => sign.ReturnType<as>
}

/**
 * Derives an SLH-DSA-SHAKE-128s private key from a 32-byte WebAuthn PRF output.
 *
 * The permanent derivation contract uses the PRF output as the HMAC-SHA256 key
 * in counter mode with the `ox.slhdsa-shake-128s.fromPrf.v1` domain to expand a 48-byte
 * FIPS 205 key generation seed.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const privateKey = SlhDsaShake128s.fromPrf(
 *   '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
 * )
 * ```
 *
 * @param value - A 32-byte WebAuthn PRF output.
 * @param options - Options.
 * @returns An SLH-DSA-SHAKE-128s private key (64 bytes).
 */
export function fromPrf<as extends 'Hex' | 'Bytes' = 'Hex'>(
  value: Hex.Hex | Bytes.Bytes,
  options: fromPrf.Options<as> = {},
): fromPrf.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = Bytes.from(value)
  if (bytes.length !== 32) throw new InvalidPrfSizeError({ size: bytes.length })

  const seed = deriveSeed(bytes, fromPrfDomain, seedSize)
  try {
    const { secretKey } = engine.keygen(seed)
    if (as === 'Hex') {
      const hex = Hex.fromBytes(secretKey)
      secretKey.fill(0)
      return hex as never
    }
    return secretKey as never
  } finally {
    seed.fill(0)
  }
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
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidPrfSizeError
    | Errors.GlobalErrorType
}

/**
 * Derives an SLH-DSA-SHAKE-128s private key from a BIP-39 mnemonic.
 *
 * This is equivalent to passing `Mnemonic.toSeed(mnemonic, { passphrase })`
 * to {@link ox#SlhDsaShake128s.(fromSeed:function)}.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const privateKey = SlhDsaShake128s.fromMnemonic(
 *   'test test test test test test test test test test test junk'
 * )
 * ```
 *
 * @param mnemonic - BIP-39 mnemonic phrase.
 * @param options - Options.
 * @returns An SLH-DSA-SHAKE-128s private key (64 bytes).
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
 * Derives an SLH-DSA-SHAKE-128s private key from a seed.
 *
 * The seed must contain at least 32 bytes of cryptographically strong key
 * material. Do not pass a password directly; use a password KDF first.
 *
 * The permanent derivation contract uses the seed as the HMAC-SHA256 key in
 * counter mode with the `ox.slhdsa-shake-128s.fromSeed.v1` domain to expand a 48-byte
 * FIPS 205 key generation seed.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const privateKey = SlhDsaShake128s.fromSeed(
 *   '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
 * )
 * ```
 *
 * @param seed - Seed containing at least 32 bytes of cryptographically strong key material.
 * @param options - Options.
 * @returns An SLH-DSA-SHAKE-128s private key (64 bytes).
 */
export function fromSeed<as extends 'Hex' | 'Bytes' = 'Hex'>(
  seed: Hex.Hex | Bytes.Bytes,
  options: fromSeed.Options<as> = {},
): fromSeed.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = Bytes.from(seed)
  if (bytes.length < 32) throw new InvalidSeedSizeError({ size: bytes.length })

  const derived = deriveSeed(bytes, fromSeedDomain, seedSize)
  try {
    const { secretKey } = engine.keygen(derived)
    if (as === 'Hex') {
      const hex = Hex.fromBytes(secretKey)
      secretKey.fill(0)
      return hex as never
    }
    return secretKey as never
  } finally {
    derived.fill(0)
  }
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
    | InvalidSeedSizeError
    | Errors.GlobalErrorType
}

/**
 * Computes the SLH-DSA-SHAKE-128s public key from a provided private key.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const publicKey = SlhDsaShake128s.getPublicKey({
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The options to compute the public key.
 * @returns The computed 32-byte public key.
 */
export function getPublicKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getPublicKey.Options<as>,
): getPublicKey.ReturnType<as> {
  const { as = 'Hex', privateKey } = options
  const privateKeyBytes = Bytes.from(privateKey)
  if (privateKeyBytes.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: privateKeyBytes.length })
  const publicKeyBytes = engine.getPublicKey(privateKeyBytes)
  if (as === 'Hex') return Hex.fromBytes(publicKeyBytes) as never
  return publicKeyBytes as never
}

export declare namespace getPublicKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned public key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /**
     * Private key (64 bytes) to compute the public key from.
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
 * Generates a random SLH-DSA-SHAKE-128s private key (64 bytes).
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const privateKey = SlhDsaShake128s.randomPrivateKey()
 * ```
 *
 * @param options - The options to generate the private key.
 * @returns The generated private key.
 */
export function randomPrivateKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: randomPrivateKey.Options<as> = {},
): randomPrivateKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = engine.randomSecretKey()
  if (as === 'Hex') {
    const hex = Hex.fromBytes(bytes)
    bytes.fill(0)
    return hex as never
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
 * Signs the payload with the provided private key and returns an SLH-DSA-SHAKE-128s
 * signature (7856 bytes).
 *
 * Uses pure SLH-DSA (FIPS 205 Algorithm 22) by default. Pass `prehash` to use
 * HashSLH-DSA (FIPS 205 Algorithm 23); `prehash: true` selects `shake256`.
 *
 * Signing is deterministic by default. Set `extraEntropy` to `true` (or to 16
 * bytes of entropy) for the hedged variant of FIPS 205.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsaShake128s } from 'ox'
 *
 * const signature = SlhDsaShake128s.sign({
 *   // [!code focus]
 *   payload: '0xdeadbeef', // [!code focus]
 *   privateKey: '0x...' // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The signing options.
 * @returns The SLH-DSA-SHAKE-128s signature.
 */
export function sign<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: sign.Options<as>,
): sign.ReturnType<as> {
  const { as = 'Hex', payload, privateKey } = options
  const privateKeyBytes = Bytes.from(privateKey)
  if (privateKeyBytes.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: privateKeyBytes.length })
  const signatureBytes = engine.sign(
    Bytes.from(payload),
    privateKeyBytes,
    toSignOptions(options),
  )
  if (as === 'Hex') return Hex.fromBytes(signatureBytes) as never
  return signatureBytes as never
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
     * hedged signing with 16 fresh random bytes; 16 bytes may be supplied
     * directly instead.
     * @default false
     */
    extraEntropy?: boolean | Hex.Hex | Bytes.Bytes | undefined
    /**
     * Payload to sign.
     */
    payload: Hex.Hex | Bytes.Bytes
    /**
     * Enables HashSLH-DSA (FIPS 205 Algorithm 23). Pass `true` to use the
     * default prehash (`shake256`), or specify an approved prehash algorithm.
     * @default false
     */
    prehash?: boolean | Prehash | undefined
    /**
     * SLH-DSA-SHAKE-128s private key (64 bytes).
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
 * import { SlhDsaShake128s } from 'ox'
 *
 * const { privateKey, publicKey } = SlhDsaShake128s.createKeyPair()
 * const signature = SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey
 * })
 *
 * const verified = SlhDsaShake128s.verify({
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
  const { payload, prehash, publicKey, signature } = options
  const context = toContextBytes(options.context)
  const publicKeyBytes = Bytes.from(publicKey)
  const signatureBytes = Bytes.from(signature)
  if (
    publicKeyBytes.length !== publicKeySize ||
    signatureBytes.length !== signatureSize
  )
    return false
  const resolvedPrehash = prehash === true ? 'shake256' : prehash || undefined
  return engine.verify(signatureBytes, Bytes.from(payload), publicKeyBytes, {
    context,
    prehash: resolvedPrehash,
  })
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
    /**
     * Verifies a HashSLH-DSA signature (FIPS 205 Algorithm 25). Pass `true` to
     * use the default prehash (`shake256`), or specify an approved prehash algorithm.
     * @default false
     */
    prehash?: boolean | Prehash | undefined
    /** Public key that signed the payload (32 bytes). */
    publicKey: Hex.Hex | Bytes.Bytes
    /** Signature of the payload (7856 bytes). */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType =
    | Bytes.from.ErrorType
    | InvalidContextSizeError
    | Errors.GlobalErrorType
}

/** Thrown when a context string exceeds the 255-byte FIPS 205 limit. */
export class InvalidContextSizeError extends Errors.BaseError {
  override readonly name = 'SlhDsaShake128s.InvalidContextSizeError'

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

/** Thrown when extra entropy is not 16 bytes. */
export class InvalidExtraEntropySizeError extends Errors.BaseError {
  override readonly name = 'SlhDsaShake128s.InvalidExtraEntropySizeError'

  constructor(options: InvalidExtraEntropySizeError.Options) {
    super(
      `Extra entropy must be exactly 16 bytes. Received ${options.size} bytes.`,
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
  override readonly name = 'SlhDsaShake128s.InvalidPrfSizeError'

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

/** Thrown when a private key is not 64 bytes. */
export class InvalidPrivateKeySizeError extends Errors.BaseError {
  override readonly name = 'SlhDsaShake128s.InvalidPrivateKeySizeError'

  constructor(options: InvalidPrivateKeySizeError.Options) {
    super(
      `Private key must be exactly 64 bytes. Received ${options.size} bytes.`,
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
  override readonly name = 'SlhDsaShake128s.InvalidSeedSizeError'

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

/** Thrown when a closed {@link ox#SlhDsaShake128s.Signer} signs. */
export class SignerClosedError extends Errors.BaseError {
  override readonly name = 'SlhDsaShake128s.SignerClosedError'

  constructor() {
    super('Signer is closed.')
  }
}

function toSignOptions(
  options: Pick<sign.Options, 'context' | 'extraEntropy' | 'prehash'>,
): SignOptions {
  const { extraEntropy = Entropy.extraEntropy, prehash } = options
  return {
    context: toContextBytes(options.context),
    extraEntropy: (() => {
      if (typeof extraEntropy === 'boolean') return extraEntropy
      const bytes = Bytes.from(extraEntropy)
      if (bytes.length !== entropySize)
        throw new InvalidExtraEntropySizeError({ size: bytes.length })
      return bytes
    })(),
    prehash: prehash === true ? 'shake256' : prehash || undefined,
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

const fromPrfDomain = /*#__PURE__*/ Bytes.fromString(
  'ox.slhdsa-shake-128s.fromPrf.v1',
)
const fromSeedDomain = /*#__PURE__*/ Bytes.fromString(
  'ox.slhdsa-shake-128s.fromSeed.v1',
)
