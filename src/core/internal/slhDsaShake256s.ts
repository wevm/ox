import { slh_dsa_shake_256s } from '@noble/post-quantum/slh-dsa.js'
import { randomBytes } from '@noble/post-quantum/utils.js'
import { type Complete, overrides, type SlhDsa } from './engine.js'
import { getPrehash } from './slhDsa.js'

/**
 * Resolvers for the `SlhDsaShake256s` slot, and ox's defaults for it, backed by
 * `@noble/post-quantum`.
 */

const getPublicKeyDefault: Complete<SlhDsa>['getPublicKey'] = (privateKey) =>
  slh_dsa_shake_256s.getPublicKey(privateKey)

const keygenDefault: Complete<SlhDsa>['keygen'] = (seed) =>
  slh_dsa_shake_256s.keygen(seed)

const randomSecretKeyDefault: Complete<SlhDsa>['randomSecretKey'] = () => {
  const seed = randomBytes(slh_dsa_shake_256s.lengths.seed)
  try {
    return slh_dsa_shake_256s.keygen(seed).secretKey
  } finally {
    seed.fill(0)
  }
}

/**
 * Ox's default `sign`, for engines that implement only some of its options.
 *
 * @internal
 */
export const signDefault: Complete<SlhDsa>['sign'] = (
  payload,
  privateKey,
  options,
) => {
  const { context, extraEntropy, prehash } = options
  const opts = {
    ...(context ? { context } : {}),
    ...(extraEntropy === true ? {} : { extraEntropy }),
  }
  if (prehash)
    return slh_dsa_shake_256s
      .prehash(getPrehash(prehash))
      .sign(payload, privateKey, opts)
  return slh_dsa_shake_256s.sign(payload, privateKey, opts)
}

/**
 * Ox's default `verify`, for engines that implement only some of its options.
 *
 * @internal
 */
export const verifyDefault: Complete<SlhDsa>['verify'] = (
  signature,
  payload,
  publicKey,
  options,
) => {
  const { context, prehash } = options
  const opts = context ? { context } : {}
  if (prehash)
    return slh_dsa_shake_256s
      .prehash(getPrehash(prehash))
      .verify(signature, payload, publicKey, opts)
  return slh_dsa_shake_256s.verify(signature, payload, publicKey, opts)
}

/** @internal */
export const getPublicKey: Complete<SlhDsa>['getPublicKey'] = (privateKey) =>
  (overrides.SlhDsaShake256s?.getPublicKey ?? getPublicKeyDefault)(privateKey)

/** @internal */
export const keygen: Complete<SlhDsa>['keygen'] = (seed) =>
  (overrides.SlhDsaShake256s?.keygen ?? keygenDefault)(seed)

/** @internal */
export const randomSecretKey: Complete<SlhDsa>['randomSecretKey'] = () =>
  (overrides.SlhDsaShake256s?.randomSecretKey ?? randomSecretKeyDefault)()

/** @internal */
export const sign: Complete<SlhDsa>['sign'] = (payload, privateKey, options) =>
  (overrides.SlhDsaShake256s?.sign ?? signDefault)(payload, privateKey, options)

/** @internal */
export const verify: Complete<SlhDsa>['verify'] = (
  signature,
  payload,
  publicKey,
  options,
) =>
  (overrides.SlhDsaShake256s?.verify ?? verifyDefault)(
    signature,
    payload,
    publicKey,
    options,
  )

/** @internal */
export const signer: Complete<SlhDsa>['signer'] = (key) => {
  const signer = overrides.SlhDsaShake256s?.signer
  if (signer) return signer(key)
  const secretKey =
    'seed' in key ? keygen(key.seed).secretKey : Uint8Array.from(key.privateKey)
  return {
    close() {
      secretKey.fill(0)
    },
    publicKey: secretKey.slice(secretKey.length / 2),
    sign(payload, options) {
      return sign(payload, secretKey, options)
    },
  }
}
