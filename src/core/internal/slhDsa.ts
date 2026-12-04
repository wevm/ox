import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { shake128_32, shake256_64 } from '@noble/hashes/sha3.js'
import type { SphincsSigner } from '@noble/post-quantum/slh-dsa.js'
import { randomBytes } from '@noble/post-quantum/utils.js'
import * as Bytes from '../Bytes.js'
import * as Hash from '../Hash.js'
import type { Complete, SlhDsa, SlhDsaPrehash } from './engine.js'

const prehashFunctions = {
  sha256,
  sha512,
  shake128: shake128_32,
  shake256: shake256_64,
} as const

/**
 * Derives a deterministic keygen seed of `size` bytes using HMAC-SHA256 in
 * counter mode with big-endian 32-bit counters starting at 0.
 *
 * @internal
 */
export function deriveSeed(
  input: Uint8Array,
  domain: Uint8Array,
  size: number,
): Uint8Array {
  const out = new Uint8Array(size)
  let offset = 0
  for (let counter = 0; offset < size; counter++) {
    const chunk = Hash.hmac256(
      input,
      Bytes.concat(domain, Bytes.fromNumber(counter, { size: 4 })),
      { as: 'Bytes' },
    )
    const take = Math.min(chunk.length, size - offset)
    out.set(chunk.subarray(0, take), offset)
    chunk.fill(0)
    offset += take
  }
  return out
}

/**
 * Builds default SLH-DSA engine primitives backed by `@noble/post-quantum`.
 *
 * @internal
 */
export function createDefaults(signer: SphincsSigner): Complete<SlhDsa> {
  const prehashCache = new Map<
    SlhDsaPrehash,
    ReturnType<SphincsSigner['prehash']>
  >()

  function getPrehashSigner(prehash: SlhDsaPrehash) {
    let instance = prehashCache.get(prehash)
    if (!instance) {
      instance = signer.prehash(prehashFunctions[prehash])
      prehashCache.set(prehash, instance)
    }
    return instance
  }

  return {
    getPublicKey(privateKey) {
      return signer.getPublicKey(privateKey)
    },
    keygen(seed) {
      return signer.keygen(seed)
    },
    randomSecretKey() {
      const seed = randomBytes(signer.lengths.seed)
      try {
        return signer.keygen(seed).secretKey
      } finally {
        seed.fill(0)
      }
    },
    sign(payload, privateKey, options) {
      const { context, extraEntropy, prehash } = options
      const opts = {
        ...(context ? { context } : {}),
        ...(extraEntropy === true ? {} : { extraEntropy }),
      }
      if (prehash)
        return getPrehashSigner(prehash).sign(payload, privateKey, opts)
      return signer.sign(payload, privateKey, opts)
    },
    verify(signature, payload, publicKey, options) {
      const { context, prehash } = options
      const opts = context ? { context } : {}
      if (prehash)
        return getPrehashSigner(prehash).verify(
          signature,
          payload,
          publicKey,
          opts,
        )
      return signer.verify(signature, payload, publicKey, opts)
    },
  }
}
