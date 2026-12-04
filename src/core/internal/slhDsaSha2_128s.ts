import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { type Complete, overrides, type SlhDsa } from './engine.js'
import { createDefaults } from './slhDsa.js'

const defaults = /*#__PURE__*/ createDefaults(slh_dsa_sha2_128s)

/** @internal */
export const getPublicKey: Complete<SlhDsa>['getPublicKey'] = (privateKey) =>
  (overrides.SlhDsaSha2_128s?.getPublicKey ?? defaults.getPublicKey)(privateKey)

/** @internal */
export const keygen: Complete<SlhDsa>['keygen'] = (seed) =>
  (overrides.SlhDsaSha2_128s?.keygen ?? defaults.keygen)(seed)

/** @internal */
export const randomSecretKey: Complete<SlhDsa>['randomSecretKey'] = () =>
  (overrides.SlhDsaSha2_128s?.randomSecretKey ?? defaults.randomSecretKey)()

/** @internal */
export const sign: Complete<SlhDsa>['sign'] = (payload, privateKey, options) =>
  (overrides.SlhDsaSha2_128s?.sign ?? defaults.sign)(
    payload,
    privateKey,
    options,
  )

/** @internal */
export const verify: Complete<SlhDsa>['verify'] = (
  signature,
  payload,
  publicKey,
  options,
) =>
  (overrides.SlhDsaSha2_128s?.verify ?? defaults.verify)(
    signature,
    payload,
    publicKey,
    options,
  )
