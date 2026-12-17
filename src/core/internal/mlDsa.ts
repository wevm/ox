import type { Signer as NobleSigner } from '@noble/post-quantum/utils'
import { randomBytes } from '@noble/post-quantum/utils'

/** ML-DSA modules whose primitives can be overridden. @internal */
export type Slot = 'MlDsa44' | 'MlDsa65' | 'MlDsa87'

/**
 * ML-DSA primitives a module routes its operations through. Inputs are already
 * validated and sized by the public module. Private keys are 32-byte FIPS 204
 * key generation seeds (`ξ`).
 *
 * @internal
 */
export type Primitives = {
  getPublicKey(privateKey: Uint8Array): Uint8Array
  randomSecretKey(): Uint8Array
  sign(
    payload: Uint8Array,
    privateKey: Uint8Array,
    options: SignOptions,
  ): Uint8Array
  verify(
    signature: Uint8Array,
    payload: Uint8Array,
    publicKey: Uint8Array,
    options: VerifyOptions,
  ): boolean
}

/** Options every ML-DSA `sign` primitive takes. @internal */
export type SignOptions = {
  /** Context string for domain separation, at most 255 bytes. */
  context?: Uint8Array | undefined
  /** Extra entropy for hedged signing, `true` for random, `false` for deterministic. */
  extraEntropy: boolean | Uint8Array
}

/** Options every ML-DSA `verify` primitive takes. @internal */
export type VerifyOptions = {
  /** Context string for domain separation, at most 255 bytes. */
  context?: Uint8Array | undefined
}

/**
 * Primitives installed in place of the `@noble/post-quantum` defaults, such as
 * the WASM implementations from `ox/wasm`. Each primitive is resolved at call
 * time, so an install applies to every later call.
 *
 * @internal
 */
export const overrides: {
  [slot in Slot]?: Partial<Primitives> | undefined
} = {}

/**
 * Runtime shape of a `@noble/post-quantum` v0.4.x ML-DSA signer, whose `sign`
 * and `verify` take a FIPS 204 context that its typings omit.
 */
type RuntimeSigner = {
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

/**
 * Builds ML-DSA primitives backed by a `@noble/post-quantum` v0.4.x signer,
 * each deferring to {@link overrides} for `slot` when one is installed.
 *
 * noble v0.4 copies the keygen seed and never writes to the message, context,
 * or randomizer, so callers' bytes are passed through as they are. Its `sign`
 * pins an omitted randomizer to 32 zero bytes, the deterministic variant of
 * FIPS 204.
 *
 * @internal
 */
export function createPrimitives(
  slot: Slot,
  nobleSigner: NobleSigner,
): Primitives {
  const signer = nobleSigner as unknown as RuntimeSigner
  const defaults: Primitives = {
    getPublicKey(privateKey) {
      const { publicKey, secretKey } = signer.keygen(privateKey)
      secretKey.fill(0)
      return publicKey
    },
    randomSecretKey() {
      return randomBytes(32)
    },
    sign(payload, privateKey, options) {
      const { context, extraEntropy } = options
      const random = (() => {
        if (extraEntropy === false) return undefined
        if (extraEntropy === true) return randomBytes(32)
        return extraEntropy
      })()
      const { secretKey } = signer.keygen(privateKey)
      try {
        return signer.sign(secretKey, payload, context, random)
      } finally {
        secretKey.fill(0)
      }
    },
    verify(signature, payload, publicKey, options) {
      return signer.verify(publicKey, payload, signature, options.context)
    },
  }
  return {
    getPublicKey(privateKey) {
      return (overrides[slot]?.getPublicKey ?? defaults.getPublicKey)(
        privateKey,
      )
    },
    randomSecretKey() {
      return (overrides[slot]?.randomSecretKey ?? defaults.randomSecretKey)()
    },
    sign(payload, privateKey, options) {
      return (overrides[slot]?.sign ?? defaults.sign)(
        payload,
        privateKey,
        options,
      )
    },
    verify(signature, payload, publicKey, options) {
      return (overrides[slot]?.verify ?? defaults.verify)(
        signature,
        payload,
        publicKey,
        options,
      )
    },
  }
}
