import type { SphincsSigner } from '@noble/post-quantum/slh-dsa'
import { randomBytes } from '@noble/post-quantum/utils'
import * as Bytes from '../Bytes.js'
import * as Hash from '../Hash.js'

export type Prehash = 'sha256' | 'sha512' | 'shake128' | 'shake256'

const prehashNames: Record<Prehash, string> = {
  sha256: 'SHA2-256',
  sha512: 'SHA2-512',
  shake128: 'SHAKE-128',
  shake256: 'SHAKE-256',
}

type RuntimeSigner = {
  keygen: (seed?: Uint8Array) => {
    publicKey: Uint8Array
    secretKey: Uint8Array
  }
  prehash: (hashName: string) => RuntimeSigner
  seedLen: number
  sign: (
    secretKey: Uint8Array,
    msg: Uint8Array,
    ctx?: Uint8Array,
    random?: Uint8Array,
  ) => Uint8Array
  signRandBytes: number
  verify: (
    publicKey: Uint8Array,
    msg: Uint8Array,
    sig: Uint8Array,
    ctx?: Uint8Array,
  ) => boolean
}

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
 * Builds SLH-DSA primitives backed by `@noble/post-quantum` v0.4.x.
 *
 * @internal
 */
export function createPrimitives(signer: SphincsSigner, publicKeySize: number) {
  const runtimeSigner = signer as unknown as RuntimeSigner
  const prehashCache = new Map<Prehash, RuntimeSigner>()

  function getPrehashSigner(prehash: Prehash) {
    let instance = prehashCache.get(prehash)
    if (!instance) {
      instance = runtimeSigner.prehash(prehashNames[prehash])
      prehashCache.set(prehash, instance)
    }
    return instance
  }

  return {
    getPublicKey(privateKey: Uint8Array) {
      return privateKey.slice(privateKey.length - publicKeySize)
    },
    keygen(seed: Uint8Array) {
      return runtimeSigner.keygen(seed)
    },
    randomSecretKey() {
      const seed = randomBytes(runtimeSigner.seedLen)
      try {
        return runtimeSigner.keygen(seed).secretKey
      } finally {
        seed.fill(0)
      }
    },
    sign(
      payload: Uint8Array,
      privateKey: Uint8Array,
      options: {
        context?: Uint8Array | undefined
        extraEntropy: boolean | Uint8Array
        prehash?: Prehash | undefined
      },
    ) {
      const { context, extraEntropy, prehash } = options
      const random =
        extraEntropy === false
          ? undefined
          : extraEntropy === true
            ? randomBytes(runtimeSigner.signRandBytes)
            : extraEntropy
      if (prehash)
        return getPrehashSigner(prehash).sign(
          privateKey,
          payload,
          context,
          random,
        )
      return runtimeSigner.sign(privateKey, payload, context, random)
    },
    verify(
      signature: Uint8Array,
      payload: Uint8Array,
      publicKey: Uint8Array,
      options: {
        context?: Uint8Array | undefined
        prehash?: Prehash | undefined
      },
    ) {
      const { context, prehash } = options
      if (prehash)
        return getPrehashSigner(prehash).verify(
          publicKey,
          payload,
          signature,
          context,
        )
      return runtimeSigner.verify(publicKey, payload, signature, context)
    },
  }
}
