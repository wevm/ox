import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as internal from './internal/leanSphincs.js'

/** Size of a leanSPHINCS private key (`SK.seed`) in bytes. */
export const privateKeySize = 32

/** Size of a leanSPHINCS public key (`PK.seed ‖ PK.root`) in bytes. */
export const publicKeySize = 32

/** Size of a signed payload in bytes. */
export const payloadSize = 32

/** Size of a leanSPHINCS signature in bytes. */
export const signatureSize = internal.signatureSize

/** The most signatures one key may make: `2^30`. */
export const signatureLimit = 2 ** 30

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
  const { as = 'Hex' } = options
  const privateKey = randomPrivateKey({ as })
  const publicKey = getPublicKey({ as, privateKey })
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

  type ErrorType = getPublicKey.ErrorType | Errors.GlobalErrorType
}

/**
 * Computes the public key `PK.seed ‖ PK.root` of a 32-byte seed.
 *
 * Key generation builds the top tree of the hypertree: `2^10` one-time keys.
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
 * @returns The 32-byte public key.
 */
export function getPublicKey<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: getPublicKey.Options<as>,
): getPublicKey.ReturnType<as> {
  const { as = 'Hex' } = options
  const seed = Bytes.from(options.privateKey)
  if (seed.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: seed.length })
  const publicKey = internal.keyGen(seed)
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
    /** The 32-byte seed. */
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
 * Signs a 32-byte payload, typically a hash, with a leanSPHINCS private key.
 *
 * Signing is deterministic: the randomizer comes from the key and the payload,
 * so signing the same payload twice returns the same signature. Signing does
 * not count signatures: keep a key within `signatureLimit`.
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
 *     '0x0000000000000000000000000000000000000000000000000000000000000001',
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
  const seed = Bytes.from(options.privateKey)
  if (seed.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: seed.length })
  const signature = internal.sign(seed, message)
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
    /** The 32-byte payload to sign. */
    payload: Hex.Hex | Bytes.Bytes
    /** The 32-byte seed. */
    privateKey: Hex.Hex | Bytes.Bytes
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    Bytes: Bytes.Bytes
    Hex: Hex.Hex
  }[as]

  type ErrorType =
    | Bytes.from.ErrorType
    | Hex.fromBytes.ErrorType
    | InvalidPayloadSizeError
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Verifies a leanSPHINCS signature of a 32-byte payload.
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
 *     '0x0000000000000000000000000000000000000000000000000000000000000001',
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
  return internal.verify(publicKey, message, signature)
}

export declare namespace verify {
  type Options = {
    /** The 32-byte payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
    /** The 32-byte public key. */
    publicKey: Hex.Hex | Bytes.Bytes
    /** The signature. */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType = Bytes.from.ErrorType | Errors.GlobalErrorType
}

/** Thrown when a payload is not 32 bytes. */
export class InvalidPayloadSizeError extends Errors.BaseError {
  override readonly name = 'LeanSphincs.InvalidPayloadSizeError'

  constructor(options: InvalidPayloadSizeError.Options) {
    super(`Payload must be exactly 32 bytes. Received ${options.size} bytes.`)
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
