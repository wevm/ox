import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as engine from './internal/leanSphincs.js'

/** Size of a leanSPHINCS private key (the seed `S`) in bytes. */
export const privateKeySize = 32

/** Size of a leanSPHINCS public key (`P ‖ root`) in bytes. */
export const publicKeySize = 40

/** Size of a signed payload in bytes. */
export const payloadSize = 40

/** Size of a leanSPHINCS signature in bytes. */
export const signatureSize = engine.signatureSize

/**
 * The most signing requests one key may serve, by pruning profile, counting
 * repeated payloads.
 */
export const signatureLimits = {
  automated: 33_981_680,
  standard: 130_687,
} as const

/**
 * A pruning profile: how much of the top tree the signer keeps. It changes the
 * public key of a seed, the signing key's size and the signature limit.
 *
 * - `standard` keeps `2^10` leaves: a 41 kB signing key and up to 130,687
 *   signatures.
 * - `automated` keeps all `2^20` leaves: a 42 MB signing key, up to
 *   33,981,680 signatures, and key generation 1,024 times slower.
 */
export type Profile = 'automated' | 'standard'

/**
 * Creates a leanSPHINCS key pair: a random 32-byte seed and its public key.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const { privateKey, publicKey } =
 *   LeanSphincs.createKeyPair()
 * ```
 *
 * @param options - The options to generate the key pair.
 * @returns The generated key pair.
 */
export function createKeyPair<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: createKeyPair.Options<as> = {},
): createKeyPair.ReturnType<as> {
  const { as = 'Hex', profile } = options
  const privateKey = randomPrivateKey({ as })
  const publicKey = getPublicKey({ as, privateKey, profile })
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
    /**
     * The pruning profile.
     * @default 'standard'
     */
    profile?: Profile | undefined
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    privateKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
    publicKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
  }

  type ErrorType = getPublicKey.ErrorType | Errors.GlobalErrorType
}

/**
 * Computes the public key `P ‖ root` of a 32-byte seed under a pruning
 * profile.
 *
 * Key generation builds the kept part of the top tree: `2^10` one-time keys
 * for `standard`, `2^20` for `automated`.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const publicKey = LeanSphincs.getPublicKey({
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The options to compute the public key.
 * @returns The 40-byte public key.
 */
export function getPublicKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getPublicKey.Options<as>,
): getPublicKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const signingKey = getSigningKey({ ...options, as: 'Bytes' })
  const publicKey = Bytes.concat(
    signingKey.subarray(32, 52),
    signingKey.subarray(84, 104),
  )
  if (as === 'Hex') return Hex.fromBytes(publicKey) as never
  return publicKey as never
}

export declare namespace getPublicKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = getSigningKey.Options<as>

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType = getSigningKey.ErrorType | Errors.GlobalErrorType
}

/**
 * Computes the signing key of a 32-byte seed under a pruning profile: the
 * seed with the kept part of the top tree, which `sign` reads. Build it once
 * to sign many payloads, since signing from a private key builds it every
 * time.
 *
 * The signing key holds the seed: keep it as secret as the private key.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const signingKey = LeanSphincs.getSigningKey({
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The options to compute the signing key.
 * @returns The signing key.
 */
export function getSigningKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getSigningKey.Options<as>,
): getSigningKey.ReturnType<as> {
  const { as = 'Hex', profile = 'standard' } = options
  const seed = Bytes.from(options.privateKey)
  if (seed.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: seed.length })
  const signingKey = engine.getSigningKey(seed, {
    b: profile === 'automated' ? 20 : 10,
  })
  if (as === 'Hex') return Hex.fromBytes(signingKey) as never
  return signingKey as never
}

export declare namespace getSigningKey {
  type Options<as extends 'Hex' | 'Bytes' = 'Hex'> = {
    /**
     * Format of the returned key.
     * @default 'Hex'
     */
    as?: as | 'Hex' | 'Bytes' | undefined
    /** The 32-byte seed. */
    privateKey: Hex.Hex | Bytes.Bytes
    /**
     * The pruning profile.
     * @default 'standard'
     */
    profile?: Profile | undefined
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
 * Generates a random leanSPHINCS private key (32-byte seed).
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const privateKey = LeanSphincs.randomPrivateKey()
 * ```
 *
 * @param options - The options to generate the private key.
 * @returns The generated private key.
 */
export function randomPrivateKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: randomPrivateKey.Options<as> = {},
): randomPrivateKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const bytes = Bytes.random(privateKeySize)
  if (as === 'Hex') return Hex.fromBytes(bytes) as never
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
 * Signs a 40-byte payload with a private key or a signing key.
 *
 * Signing is deterministic: the randomizer comes from the key and the payload,
 * so signing the same payload twice returns the same signature. Signing does
 * not count signatures: keep a key within its profile's `signatureLimits`.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const signature = LeanSphincs.sign({
 *   payload:
 *     '0x00000000000000000000000000000000000000000000000000000000000000000000000000000001',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The signing options.
 * @returns The signature, `signatureSize` bytes.
 */
export function sign<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: sign.Options<as>,
): sign.ReturnType<as> {
  const { as = 'Hex' } = options
  const message = Bytes.from(options.payload)
  if (message.length !== payloadSize)
    throw new InvalidPayloadSizeError({ size: message.length })
  const signingKey = (() => {
    if (options.signingKey === undefined)
      return getSigningKey({
        as: 'Bytes',
        privateKey: options.privateKey,
        profile: options.profile,
      })
    const key = Bytes.from(options.signingKey)
    const b = key[104]
    if ((b !== 10 && b !== 20) || key.length !== engine.signingKeySize(b))
      throw new InvalidSigningKeyError({ size: key.length })
    return key
  })()
  const signature = engine.sign(message, signingKey)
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
    /** The 40-byte payload to sign. */
    payload: Hex.Hex | Bytes.Bytes
  } & (
    | {
        /** The 32-byte seed. */
        privateKey: Hex.Hex | Bytes.Bytes
        /**
         * The pruning profile.
         * @default 'standard'
         */
        profile?: Profile | undefined
        /** A signing key, instead of `privateKey`. */
        signingKey?: undefined
      }
    | {
        /** The 32-byte seed, or `signingKey` instead. */
        privateKey?: undefined
        /** The signing key's profile applies. */
        profile?: undefined
        /** A signing key from `getSigningKey`. */
        signingKey: Hex.Hex | Bytes.Bytes
      }
  )

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | getSigningKey.ErrorType
    | InvalidPayloadSizeError
    | InvalidSigningKeyError
    | Errors.GlobalErrorType
}

/**
 * Verifies a leanSPHINCS signature of a 40-byte payload. Verification does
 * not depend on the pruning profile.
 *
 * Returns `false` for a payload, public key or signature of the wrong size.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const valid = LeanSphincs.verify({
 *   payload:
 *     '0x00000000000000000000000000000000000000000000000000000000000000000000000000000001',
 *   publicKey: '0x...',
 *   signature: '0x...'
 * })
 * ```
 *
 * @param options - The verification options.
 * @returns Whether the signature is valid.
 */
export function verify(options: verify.Options): boolean {
  const message = Bytes.from(options.payload)
  const publicKey = Bytes.from(options.publicKey)
  const signature = Bytes.from(options.signature)
  if (
    message.length !== payloadSize ||
    publicKey.length !== publicKeySize ||
    signature.length !== signatureSize
  )
    return false
  return engine.verify(signature, message, publicKey)
}

export declare namespace verify {
  type Options = {
    /** The 40-byte payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
    /** The 40-byte public key. */
    publicKey: Hex.Hex | Bytes.Bytes
    /** The signature. */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType = Bytes.from.ErrorType | Errors.GlobalErrorType
}

/** Thrown when a payload is not 40 bytes. */
export class InvalidPayloadSizeError extends Errors.BaseError {
  override readonly name = 'LeanSphincs.InvalidPayloadSizeError'

  constructor(options: InvalidPayloadSizeError.Options) {
    super(`Payload must be exactly 40 bytes. Received ${options.size} bytes.`)
  }
}

export declare namespace InvalidPayloadSizeError {
  /** Options for {@link ox#LeanSphincs.InvalidPayloadSizeError}. */
  type Options = {
    /** Received payload size. */
    size: number
  }
}

/** Thrown when a private key is not 32 bytes. */
export class InvalidPrivateKeySizeError extends Errors.BaseError {
  override readonly name = 'LeanSphincs.InvalidPrivateKeySizeError'

  constructor(options: InvalidPrivateKeySizeError.Options) {
    super(
      `Private key must be exactly 32 bytes. Received ${options.size} bytes.`,
    )
  }
}

export declare namespace InvalidPrivateKeySizeError {
  /** Options for {@link ox#LeanSphincs.InvalidPrivateKeySizeError}. */
  type Options = {
    /** Received private key size. */
    size: number
  }
}

/** Thrown when a signing key is not one that `getSigningKey` returns. */
export class InvalidSigningKeyError extends Errors.BaseError {
  override readonly name = 'LeanSphincs.InvalidSigningKeyError'

  constructor(options: InvalidSigningKeyError.Options) {
    super(
      `Signing key is not a standard or automated signing key (${options.size} bytes).`,
    )
  }
}

export declare namespace InvalidSigningKeyError {
  /** Options for {@link ox#LeanSphincs.InvalidSigningKeyError}. */
  type Options = {
    /** Received signing key size. */
    size: number
  }
}
