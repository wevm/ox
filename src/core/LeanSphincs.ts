import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import * as internal from './internal/leanSphincs.js'

/** Size of a leanSPHINCS private key (seed) in bytes. */
export const privateKeySize = 32

/** Size of a leanSPHINCS public key (`P ‖ root`) in bytes. */
export const publicKeySize = 32

/** Size of a signed payload in bytes. */
export const payloadSize = 32

/**
 * A WOTS+C code. `signer` has 64 chains of length 4 (target sum 128): fast key
 * generation and signing, for aggregation. `compact` has 32 chains of length 16
 * (target sum 301): smaller signatures, for verification on the EVM.
 */
export type Code = internal.Code

/** About `2^lifetime` signatures: the lifetime a configuration is sized for. */
export type Lifetime = internal.Lifetime

/**
 * A configuration with a security proof in sphincs.art's Lean library: 127-bit
 * SUF-CMA security in the random-oracle model for at most `signatureLimit`
 * signatures.
 */
export type Parameters = {
  /** The WOTS+C code. */
  code: Code
  /** `a`, the height of a FORS tree. */
  forsHeight: number
  /** `k`, the number of FORS trees. */
  forsTrees: number
  /** `h`, the bits of the index: the sum of the layer heights. */
  height: number
  /**
   * `b`, the index bits of the subtree key generation builds. Equal to
   * `height` for a full or layered key.
   */
  keptHeight: number
  /** The layer heights, top layer first. */
  layerHeights: readonly number[]
  /** The lifetime the configuration is sized for. */
  lifetime: Lifetime
  /** `pruned`: one tree, a kept subtree of it built. `layered`: a hypertree. */
  shape: 'layered' | 'pruned'
  /** The most signatures one key may make under the 127-bit proof. */
  signatureLimit: number
  /** Size of a signature in bytes. */
  signatureSize: number
}

/**
 * Returns the parameters of a proven leanSPHINCS configuration.
 *
 * Only configurations whose lifetime is proved in sphincs.art's Lean library
 * are accepted. A pruned key builds a subtree of `2^keptHeight` leaves; key
 * generation and every signature cost about `226 · 2^keptHeight` hashes
 * (`498 · 2^keptHeight` for the compact code), so keep `keptHeight` small
 * outside a native signer. The verifier does not depend on `keptHeight`.
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const parameters = LeanSphincs.parameters({
 *   keptHeight: 8,
 *   lifetime: 24,
 *   shape: 'pruned'
 * })
 * ```
 *
 * @param options - The configuration to look up.
 * @returns The parameters of the configuration.
 */
export function parameters(options: parameters.Options): Parameters {
  const { code = 'signer', lifetime, shape } = options
  const keptHeight = shape === 'pruned' ? options.keptHeight : undefined
  const configuration =
    shape === 'pruned' && keptHeight === undefined
      ? undefined
      : internal.find({ code, keptHeight, lifetime, shape })
  if (!configuration)
    throw new InvalidParametersError({ code, keptHeight, lifetime, shape })
  const [
    ,
    ,
    ,
    layerHeights,
    keptHeight_,
    forsTrees,
    forsHeight,
    signatureLimit,
  ] = configuration
  return {
    code,
    forsHeight,
    forsTrees,
    height: layerHeights.reduce((x, y) => x + y, 0),
    keptHeight: keptHeight_,
    layerHeights,
    lifetime,
    shape,
    signatureLimit,
    signatureSize: internal.signatureSize(configuration),
  }
}

export declare namespace parameters {
  type Options =
    | {
        /** The WOTS+C code. @default 'signer' */
        code?: Code | undefined
        /** The index bits of the subtree key generation builds. */
        keptHeight: number
        /** The lifetime the configuration is sized for. */
        lifetime: Lifetime
        /** One tree, of which key generation builds a kept subtree. */
        shape: 'pruned'
      }
    | {
        /** The WOTS+C code. @default 'signer' */
        code?: Code | undefined
        /** The lifetime the configuration is sized for. */
        lifetime: Lifetime
        /** A hypertree of three layers whose top layer key generation builds. */
        shape: 'layered'
      }

  type ErrorType = InvalidParametersError | Errors.GlobalErrorType
}

/**
 * Creates a leanSPHINCS key pair: a random 32-byte seed and its public key.
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const parameters = LeanSphincs.parameters({
 *   keptHeight: 8,
 *   lifetime: 24,
 *   shape: 'pruned'
 * })
 * const { privateKey, publicKey } = LeanSphincs.createKeyPair(
 *   { parameters }
 * )
 * ```
 *
 * @param options - The options to generate the key pair.
 * @returns The generated key pair.
 */
export function createKeyPair<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: createKeyPair.Options<as>,
): createKeyPair.ReturnType<as> {
  const { as = 'Hex', parameters } = options
  const privateKey = randomPrivateKey({ as })
  const publicKey = getPublicKey({ as, parameters, privateKey })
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
    /** The configuration of the key. */
    parameters: Parameters
  }

  type ReturnType<as extends 'Hex' | 'Bytes'> = {
    privateKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
    publicKey: { Bytes: Bytes.Bytes; Hex: Hex.Hex }[as]
  }

  type ErrorType = getPublicKey.ErrorType | Errors.GlobalErrorType
}

/**
 * Computes the public key `P ‖ root` of a 32-byte seed.
 *
 * The seed is first bound to the configuration (`configured_seed` of the
 * reference implementation), so one seed gives unrelated keys under two
 * configurations. Key generation then builds the kept subtree of the top layer.
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const parameters = LeanSphincs.parameters({
 *   keptHeight: 8,
 *   lifetime: 24,
 *   shape: 'pruned'
 * })
 * const publicKey = LeanSphincs.getPublicKey({
 *   parameters,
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
  const { as = 'Hex', parameters } = options
  const config = internal.resolve(parameters)
  if (!config) throw new InvalidParametersError(parameters)
  const seed = Bytes.from(options.privateKey)
  if (seed.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: seed.length })
  const key = internal.keygen(config, internal.configuredSeed(config, seed))
  const publicKey = Bytes.concat(key.parameter, key.top.root)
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
    /** The configuration of the key. */
    parameters: Parameters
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
    | InvalidParametersError
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Generates a random leanSPHINCS private key (32-byte seed).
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
 * so signing the same payload twice returns the same signature. A pruned key
 * grinds the randomizer until the index lands in its kept subtree. Signing does
 * not count signatures: keep a key within `parameters.signatureLimit`.
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const parameters = LeanSphincs.parameters({
 *   keptHeight: 8,
 *   lifetime: 24,
 *   shape: 'pruned'
 * })
 * const signature = LeanSphincs.sign({
 *   parameters,
 *   payload:
 *     '0x0000000000000000000000000000000000000000000000000000000000000001',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @param options - The signing options.
 * @returns The signature, `parameters.signatureSize` bytes.
 */
export function sign<as extends 'Hex' | 'Bytes' = 'Hex'>(
  options: sign.Options<as>,
): sign.ReturnType<as> {
  const { as = 'Hex', parameters } = options
  const config = internal.resolve(parameters)
  if (!config) throw new InvalidParametersError(parameters)
  const message = Bytes.from(options.payload)
  if (message.length !== payloadSize)
    throw new InvalidPayloadSizeError({ size: message.length })
  const privateKey = Bytes.from(options.privateKey)
  if (privateKey.length !== privateKeySize)
    throw new InvalidPrivateKeySizeError({ size: privateKey.length })
  const seed = internal.configuredSeed(config, privateKey)
  const key = internal.keygen(config, seed)
  const signature = internal.sign({ ...key, config, seed }, message)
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
    /** The configuration of the key. */
    parameters: Parameters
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
    | InvalidParametersError
    | InvalidPayloadSizeError
    | InvalidPrivateKeySizeError
    | Errors.GlobalErrorType
}

/**
 * Verifies a leanSPHINCS signature of a 32-byte payload.
 *
 * Returns `false` for a payload, public key or signature of the wrong size. The
 * verifier does not depend on a pruned key's `keptHeight`.
 *
 * @example
 * ```ts twoslash
 * import { LeanSphincs } from 'ox'
 *
 * const parameters = LeanSphincs.parameters({
 *   keptHeight: 8,
 *   lifetime: 24,
 *   shape: 'pruned'
 * })
 * const valid = LeanSphincs.verify({
 *   parameters,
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
  const config = internal.resolve(options.parameters)
  if (!config) throw new InvalidParametersError(options.parameters)
  const message = Bytes.from(options.payload)
  const publicKey = Bytes.from(options.publicKey)
  const signature = Bytes.from(options.signature)
  if (
    message.length !== payloadSize ||
    publicKey.length !== publicKeySize ||
    signature.length !== config.signatureSize
  )
    return false
  return internal.verify(config, { message, publicKey, signature })
}

export declare namespace verify {
  type Options = {
    /** The configuration of the key. */
    parameters: Parameters
    /** The 32-byte payload that was signed. */
    payload: Hex.Hex | Bytes.Bytes
    /** The 32-byte public key. */
    publicKey: Hex.Hex | Bytes.Bytes
    /** The signature. */
    signature: Hex.Hex | Bytes.Bytes
  }

  type ErrorType =
    | Bytes.from.ErrorType
    | InvalidParametersError
    | Errors.GlobalErrorType
}

/** Thrown when no proven configuration matches the requested parameters. */
export class InvalidParametersError extends Errors.BaseError {
  override readonly name = 'LeanSphincs.InvalidParametersError'

  constructor(options: InvalidParametersError.Options) {
    const { code, keptHeight, lifetime, shape } = options
    super(
      `No proven leanSPHINCS configuration for code "${code}", lifetime 2^${lifetime}, shape "${shape}"${keptHeight === undefined ? '' : `, kept height ${keptHeight}`}.`,
    )
  }
}

export declare namespace InvalidParametersError {
  /** Options for {@link ox#LeanSphincs.InvalidParametersError}. */
  type Options = {
    /** Requested WOTS+C code. */
    code: string
    /** Requested kept height. */
    keptHeight: number | undefined
    /** Requested lifetime. */
    lifetime: number
    /** Requested shape. */
    shape: string
  }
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
