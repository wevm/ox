import type { SphincsSigner } from '@noble/post-quantum/slh-dsa'
import { randomBytes } from '@noble/post-quantum/utils'
import * as Bytes from '../Bytes.js'
import * as Errors from '../Errors.js'
import * as Hash from '../Hash.js'

export type Prehash = 'sha256' | 'sha512' | 'shake128' | 'shake256'

const prehashNames: Record<Prehash, string> = {
  sha256: 'SHA2-256',
  sha512: 'SHA2-512',
  shake128: 'SHAKE-128',
  shake256: 'SHAKE-256',
}

/**
 * Throws unless `prehash` is a supported HashSLH-DSA prehash name. Engines that
 * map names to their own identifiers, or cache per name, check first, so a name
 * outside the TypeScript union cannot reach them.
 *
 * @internal
 */
export function assertPrehash(prehash: unknown): asserts prehash is Prehash {
  if (!(Object.keys(prehashNames) as readonly unknown[]).includes(prehash))
    throw new InvalidPrehashError({ prehash })
}

/**
 * Wraps a `@noble/post-quantum` v0.4.x SLH-DSA signer so that `keygen` and
 * `sign` never write to the caller's bytes. noble v0.4 copies seeds and keys
 * with `slice`, which shares a Node `Buffer`'s memory, then wipes the copy:
 * that zeroes a caller's seed, or bytes of a caller's private key.
 *
 * @internal
 */
export function copyInputs(signer: SphincsSigner): SphincsSigner {
  return {
    ...copySigner(signer),
    internal: copySigner(signer.internal),
    prehash: (hashName: string) => copySigner(signer.prehash(hashName)),
  }
}

function copySigner<signer extends Pick<SphincsSigner, 'keygen' | 'sign'>>(
  signer: signer,
): signer {
  return {
    ...signer,
    keygen: copyArgs(signer.keygen),
    sign: copyArgs(signer.sign),
  }
}

function copyArgs<fn extends (...args: any[]) => unknown>(fn: fn): fn {
  return ((...args: unknown[]) => {
    const copies = args.map((arg) =>
      arg instanceof Uint8Array ? Uint8Array.from(arg) : arg,
    )
    try {
      return fn(...copies)
    } finally {
      for (const copy of copies) if (copy instanceof Uint8Array) copy.fill(0)
    }
  }) as fn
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

/** SLH-DSA primitives a module routes its operations through. @internal */
export type Primitives = ReturnType<typeof createPrimitives>

/** SLH-DSA modules whose primitives can be overridden. @internal */
export type Slot =
  | 'SlhDsaSha2_128s'
  | 'SlhDsaSha2_256s'
  | 'SlhDsaShake128s'
  | 'SlhDsaShake256s'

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
 * Builds SLH-DSA primitives backed by `@noble/post-quantum` v0.4.x, each
 * deferring to {@link overrides} for `slot` when one is installed.
 *
 * @internal
 */
export function createPrimitives(
  slot: Slot,
  signer: SphincsSigner,
  publicKeySize: number,
) {
  const defaults = createDefaults(signer, publicKeySize)
  const primitives = {
    getPublicKey(privateKey: Uint8Array): Uint8Array {
      return (overrides[slot]?.getPublicKey ?? defaults.getPublicKey)(
        privateKey,
      )
    },
    keygen(seed: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array } {
      return (overrides[slot]?.keygen ?? defaults.keygen)(seed)
    },
    randomSecretKey(): Uint8Array {
      return (overrides[slot]?.randomSecretKey ?? defaults.randomSecretKey)()
    },
    sign(
      payload: Uint8Array,
      privateKey: Uint8Array,
      options: SignOptions,
    ): Uint8Array {
      return (overrides[slot]?.sign ?? defaults.sign)(
        payload,
        privateKey,
        options,
      )
    },
    signer(key: SignerKey): Signer {
      const signer = overrides[slot]?.signer
      if (signer) return signer(key)
      const secretKey =
        'seed' in key
          ? primitives.keygen(key.seed).secretKey
          : Uint8Array.from(key.privateKey)
      return {
        close() {
          secretKey.fill(0)
        },
        publicKey: secretKey.slice(secretKey.length - publicKeySize),
        sign(payload, options) {
          return primitives.sign(payload, secretKey, options)
        },
      }
    },
    verify(
      signature: Uint8Array,
      payload: Uint8Array,
      publicKey: Uint8Array,
      options: VerifyOptions,
    ): boolean {
      return (overrides[slot]?.verify ?? defaults.verify)(
        signature,
        payload,
        publicKey,
        options,
      )
    },
  }
  return primitives
}

/**
 * Key a {@link Signer} holds: a private key, or a FIPS 205 key generation seed
 * (`SK.seed || SK.prf || PK.seed`).
 *
 * @internal
 */
export type SignerKey = { privateKey: Uint8Array } | { seed: Uint8Array }

/**
 * One key prepared for repeated signing. An engine checks the key and builds
 * its signing state once instead of on every `sign`; `close` wipes it.
 *
 * @internal
 */
export type Signer = {
  /** Wipes the key and releases the engine's signing state. */
  close(): void
  /** Public key (`PK.seed || PK.root`). */
  publicKey: Uint8Array
  /** Signs `payload` with the held key. */
  sign(payload: Uint8Array, options: SignOptions): Uint8Array
}

/** Options every SLH-DSA `sign` primitive takes. @internal */
export type SignOptions = {
  /** Context string for domain separation, at most 255 bytes. */
  context?: Uint8Array | undefined
  /** Extra entropy for hedged signing, `true` for random, `false` for deterministic. */
  extraEntropy: boolean | Uint8Array
  /** Optional HashSLH-DSA prehash algorithm. */
  prehash?: Prehash | undefined
}

/** Options every SLH-DSA `verify` primitive takes. @internal */
export type VerifyOptions = {
  /** Context string for domain separation, at most 255 bytes. */
  context?: Uint8Array | undefined
  /** Optional HashSLH-DSA prehash algorithm. */
  prehash?: Prehash | undefined
}

/**
 * Builds SLH-DSA primitives backed by `@noble/post-quantum` v0.4.x alone,
 * ignoring {@link overrides}. Engines that implement only some options fall
 * back to these.
 *
 * @internal
 */
export function createDefaults(signer: SphincsSigner, publicKeySize: number) {
  const runtimeSigner = signer as unknown as RuntimeSigner
  const prehashCache = new Map<Prehash, RuntimeSigner>()

  function getPrehashSigner(prehash: Prehash) {
    // Check before caching, so an unsupported name never becomes an entry.
    assertPrehash(prehash)
    let instance = prehashCache.get(prehash)
    if (!instance) {
      instance = runtimeSigner.prehash(prehashNames[prehash])
      prehashCache.set(prehash, instance)
    }
    return instance
  }

  return {
    getPublicKey(privateKey: Uint8Array): Uint8Array {
      // `Buffer.slice` shares memory, so copy through `Uint8Array.from`.
      return Uint8Array.from(
        privateKey.subarray(privateKey.length - publicKeySize),
      )
    },
    keygen(seed: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array } {
      return runtimeSigner.keygen(seed)
    },
    randomSecretKey(): Uint8Array {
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
      options: SignOptions,
    ): Uint8Array {
      const { context, extraEntropy, prehash } = options
      const random =
        extraEntropy === false
          ? undefined
          : extraEntropy === true
            ? randomBytes(runtimeSigner.signRandBytes)
            : // noble 0.4 zeroes the randomizer after signing; a Buffer slice would share memory.
              Uint8Array.from(extraEntropy)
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
      options: VerifyOptions,
    ): boolean {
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

/**
 * Thrown when an SLH-DSA operation is given an unsupported prehash name.
 *
 * @internal
 */
export class InvalidPrehashError extends Errors.BaseError {
  override readonly name = 'SlhDsa.InvalidPrehashError'

  constructor({ prehash }: { prehash: unknown }) {
    super(
      `Prehash ${typeof prehash === 'string' ? `"${prehash}"` : typeof prehash} is not supported.`,
      { metaMessages: [`Supported: ${Object.keys(prehashNames).join(', ')}`] },
    )
  }
}
