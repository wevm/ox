import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as Entropy from './internal/entropy.js'
import * as slhDsa from './internal/slhDsa.js'

/**
 * Name of an SLH-DSA parameter set (FIPS 205, table 2): the hash family, the
 * security category (128, 192 or 256 bits), and `s` for small signatures or
 * `f` for fast signing.
 */
export type ParameterSet = slhDsa.ParameterSet

/**
 * Creates a new SLH-DSA key pair consisting of a private key and its
 * corresponding public key.
 *
 * Following FIPS 205, the private key is `SK.seed ‖ SK.prf ‖ PK.seed ‖ PK.root`
 * (4n bytes) and the public key is `PK.seed ‖ PK.root` (2n bytes), where n is
 * 16, 24 or 32 bytes for the 128-, 192- and 256-bit sets.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const { privateKey, publicKey } = SlhDsa.createKeyPair({
 *   parameterSet: 'SHA2-128f'
 * })
 * ```
 *
 * @param options - The options to generate the key pair.
 * @returns The generated key pair containing both private and public keys.
 */
export function createKeyPair<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: createKeyPair.Options<as>,
): createKeyPair.ReturnType<as> {
  const { as = 'Hex', parameterSet } = options
  const { n } = slhDsa.parameters[parameterSet]
  const seed = Bytes.random(3 * n)
  const { privateKey, publicKey } = slhDsa.keygen(
    slhDsa.parameters[parameterSet],
    seed,
  )
  seed.fill(0)
  if (as === 'Hex') {
    const value = {
      privateKey: Hex.fromBytes(privateKey),
      publicKey: Hex.fromBytes(publicKey),
    }
    privateKey.fill(0)
    return value as never
  }
  return { privateKey, publicKey } as never
}

export declare namespace createKeyPair {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private and public keys.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /** Parameter set of the key pair. */
    parameterSet: ParameterSet
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    privateKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
    publicKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
  }

  type ErrorType =
    | Bytes.random.ErrorType
    | Hex.fromBytes.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Derives an SLH-DSA private key from a 3n-byte seed, the concatenation
 * `SK.seed ‖ SK.prf ‖ PK.seed` that FIPS 205 key generation (Algorithm 21)
 * draws from its random bit generator.
 *
 * The seed is the key material itself: it must come from a cryptographically
 * secure source. This is the derivation the NIST ACVP key generation vectors
 * test.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const privateKey = SlhDsa.fromSeed(
 *   '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f',
 *   { parameterSet: 'SHA2-128f' }
 * )
 * ```
 *
 * @param seed - The 3n-byte seed: 48, 72 or 96 bytes for the 128-, 192- and 256-bit sets.
 * @param options - Options.
 * @returns The SLH-DSA private key (4n bytes).
 */
export function fromSeed<as extends 'Hex' | 'Bytes' = 'Hex'>(
  seed: Hex.Hex | Bytes.Bytes,
  options: fromSeed.Options<as>,
): fromSeed.ReturnType<as> {
  const { as = 'Hex', parameterSet } = options
  const p = slhDsa.parameters[parameterSet]
  const bytes = Bytes.from(seed)
  if (bytes.length !== 3 * p.n)
    throw new InvalidSeedSizeError({
      expected: 3 * p.n,
      parameterSet,
      size: bytes.length,
    })
  const { privateKey } = slhDsa.keygen(p, bytes)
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
    /** Parameter set of the key. */
    parameterSet: ParameterSet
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
 * Returns the SLH-DSA public key of a private key.
 *
 * An SLH-DSA private key ends with its public key (`PK.seed ‖ PK.root`), so
 * this reads it rather than recomputing it, and works for every parameter set.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const privateKey = SlhDsa.randomPrivateKey({
 *   parameterSet: 'SHA2-128f'
 * })
 * const publicKey = SlhDsa.getPublicKey({ privateKey })
 * ```
 *
 * @param options - The options to compute the public key.
 * @returns The public key (2n bytes).
 */
export function getPublicKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getPublicKey.Options<as>,
): getPublicKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const privateKey = Bytes.from(options.privateKey)
  if (!privateKeySizes.includes(privateKey.length))
    throw new InvalidPrivateKeySizeError({ size: privateKey.length })
  const publicKey = privateKey.slice(privateKey.length / 2)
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
    /** Private key (64, 96 or 128 bytes). */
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
 * Generates a random SLH-DSA private key.
 *
 * Key generation builds the top XMSS tree, so it takes milliseconds for the
 * `f` sets and longer for the `s` sets.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const privateKey = SlhDsa.randomPrivateKey({
 *   parameterSet: 'SHA2-128f'
 * })
 * ```
 *
 * @param options - The options to generate the private key.
 * @returns The generated private key (4n bytes).
 */
export function randomPrivateKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: randomPrivateKey.Options<as>,
): randomPrivateKey.ReturnType<as> {
  const { as = 'Hex', parameterSet } = options
  const seed = Bytes.random(3 * slhDsa.parameters[parameterSet].n)
  try {
    return fromSeed(seed, { as, parameterSet }) as never
  } finally {
    seed.fill(0)
  }
}

export declare namespace randomPrivateKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned private key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /** Parameter set of the key. */
    parameterSet: ParameterSet
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.random.ErrorType
    | fromSeed.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Signs the payload with the provided private key and returns an SLH-DSA
 * signature (FIPS 205, Algorithm 22, pure SLH-DSA).
 *
 * Signing is deterministic by default, using `PK.seed` as the randomizer. Set
 * `extraEntropy` to `true` (or to n bytes of entropy) for the hedged variant,
 * which FIPS 205 recommends as the default for most uses.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const privateKey = SlhDsa.randomPrivateKey({
 *   parameterSet: 'SHA2-128f'
 * })
 * const signature = SlhDsa.sign({
 *   // [!code focus]
 *   parameterSet: 'SHA2-128f', // [!code focus]
 *   payload: '0xdeadbeef', // [!code focus]
 *   privateKey // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The signing options.
 * @returns The SLH-DSA signature.
 */
export function sign<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: sign.Options<as>,
): sign.ReturnType<as> {
  const {
    as = 'Hex',
    extraEntropy = Entropy.extraEntropy,
    parameterSet,
    payload,
  } = options
  const p = slhDsa.parameters[parameterSet]
  const { n } = p
  const privateKey = Bytes.from(options.privateKey)
  if (privateKey.length !== 4 * n)
    throw new InvalidPrivateKeySizeError({
      expected: 4 * n,
      parameterSet,
      size: privateKey.length,
    })
  const random = (() => {
    if (extraEntropy === false) return privateKey.subarray(2 * n, 3 * n)
    if (extraEntropy === true) return Bytes.random(n)
    const bytes = Bytes.from(extraEntropy)
    if (bytes.length !== n)
      throw new InvalidExtraEntropySizeError({
        expected: n,
        parameterSet,
        size: bytes.length,
      })
    return bytes
  })()
  const signature = slhDsa.sign(
    p,
    toMessage(payload, options.context),
    privateKey,
    random,
  )
  if (as === 'Hex') return Hex.fromBytes(signature) as never
  return signature as never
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
     * Randomizer for hedged signing. `true` draws n fresh random bytes; n
     * bytes may be supplied directly instead.
     * @default false
     */
    extraEntropy?: boolean | Hex.Hex | Bytes.Bytes | undefined
    /** Parameter set of the private key. */
    parameterSet: ParameterSet
    /** Payload to sign. */
    payload: Hex.Hex | Bytes.Bytes
    /** SLH-DSA private key (4n bytes). */
    privateKey: Hex.Hex | Bytes.Bytes
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Bytes.random.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidContextSizeError
    | InvalidExtraEntropySizeError
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Verifies a payload was signed by the provided public key (FIPS 205,
 * Algorithm 24, pure SLH-DSA).
 *
 * Returns `false` for a signature or public key of the wrong length.
 *
 * @example
 * ```ts twoslash
 * import { SlhDsa } from 'ox'
 *
 * const { privateKey, publicKey } = SlhDsa.createKeyPair({
 *   parameterSet: 'SHA2-128f'
 * })
 * const signature = SlhDsa.sign({
 *   parameterSet: 'SHA2-128f',
 *   payload: '0xdeadbeef',
 *   privateKey
 * })
 * const verified = SlhDsa.verify({
 *   // [!code focus]
 *   parameterSet: 'SHA2-128f', // [!code focus]
 *   payload: '0xdeadbeef', // [!code focus]
 *   publicKey, // [!code focus]
 *   signature // [!code focus]
 * }) // [!code focus]
 * ```
 *
 * @param options - The verification options.
 * @returns Whether the payload was signed by the provided public key.
 */
export function verify(options: verify.Options): boolean {
  const { parameterSet, payload } = options
  return slhDsa.verify(
    slhDsa.parameters[parameterSet],
    toMessage(payload, options.context),
    Bytes.from(options.signature),
    Bytes.from(options.publicKey),
  )
}

export declare namespace verify {
  type Options = {
    /**
     * Context string for domain separation, at most 255 bytes.
     * @default empty
     */
    context?: Hex.Hex | Bytes.Bytes | undefined
    /** Parameter set of the public key. */
    parameterSet: ParameterSet
    /** Payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
    /** Public key that signed the payload (2n bytes). */
    publicKey: Hex.Hex | Bytes.Bytes
    /** Signature of the payload. */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType =
    | Bytes.from.ErrorType
    | InvalidContextSizeError
    | Errors.GlobalErrorType
}

/** Thrown when a context string exceeds the 255-byte FIPS 205 limit. */
export class InvalidContextSizeError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidContextSizeError'

  constructor(options: InvalidContextSizeError.Options) {
    super(`Context must be at most 255 bytes. Received ${options.size} bytes.`)
  }
}

export declare namespace InvalidContextSizeError {
  /** Options for {@link ox#SlhDsa.InvalidContextSizeError}. */
  type Options = {
    /** Received context size. */
    size: number
  }
}

/** Thrown when signing entropy is not n bytes. */
export class InvalidExtraEntropySizeError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidExtraEntropySizeError'

  constructor(options: InvalidExtraEntropySizeError.Options) {
    super(
      `Extra entropy for SLH-DSA-${options.parameterSet} must be ${options.expected} bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidExtraEntropySizeError {
  /** Options for {@link ox#SlhDsa.InvalidExtraEntropySizeError}. */
  type Options = {
    /** Required size in bytes. */
    expected: number
    /** Parameter set of the key. */
    parameterSet: ParameterSet
    /** Received size in bytes. */
    size: number
  }
}

/** Thrown when a private key has the wrong size for its parameter set. */
export class InvalidPrivateKeySizeError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidPrivateKeySizeError'

  constructor(options: InvalidPrivateKeySizeError.Options) {
    const { expected, parameterSet, size } = options
    super(
      expected === undefined || parameterSet === undefined
        ? `Private key must be 64, 96 or 128 bytes. Received ${size} bytes.`
        : `Private key for SLH-DSA-${parameterSet} must be ${expected} bytes. Received ${size} bytes.`,
    )
  }
}

export declare namespace InvalidPrivateKeySizeError {
  /** Options for {@link ox#SlhDsa.InvalidPrivateKeySizeError}. */
  type Options = {
    /** Required size in bytes, when the parameter set is known. */
    expected?: number | undefined
    /** Parameter set of the key, when known. */
    parameterSet?: ParameterSet | undefined
    /** Received size in bytes. */
    size: number
  }
}

/** Thrown when a seed is not 3n bytes. */
export class InvalidSeedSizeError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidSeedSizeError'

  constructor(options: InvalidSeedSizeError.Options) {
    super(
      `Seed for SLH-DSA-${options.parameterSet} must be ${options.expected} bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidSeedSizeError {
  /** Options for {@link ox#SlhDsa.InvalidSeedSizeError}. */
  type Options = {
    /** Required size in bytes. */
    expected: number
    /** Parameter set of the key. */
    parameterSet: ParameterSet
    /** Received size in bytes. */
    size: number
  }
}

// The pure SLH-DSA message `toByte(0, 1) ‖ toByte(|ctx|, 1) ‖ ctx ‖ M` (Algorithm 22, line 8).
function toMessage(
  payload: Hex.Hex | Bytes.Bytes,
  context: Hex.Hex | Bytes.Bytes | undefined,
): Bytes.Bytes {
  const ctx = context === undefined ? new Uint8Array() : Bytes.from(context)
  if (ctx.length > 255) throw new InvalidContextSizeError({ size: ctx.length })
  return Bytes.concat(new Uint8Array([0, ctx.length]), ctx, Bytes.from(payload))
}

const privateKeySizes: readonly number[] = [64, 96, 128]
