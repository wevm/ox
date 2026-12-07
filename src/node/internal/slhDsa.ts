import * as crypto from 'node:crypto'
import * as Errors from '../../core/Errors.js'
import type * as SlhDsa from '../../core/internal/slhDsa.js'
import * as fastslhdsa from './fastslhdsa.js'

/** A FIPS 205 parameter set, as `node:crypto` names and encodes it. */
export type Parameters = {
  /** Ox's default `sign` and `verify`, for the options Node cannot honor. */
  fallback: Pick<engine.Complete, 'sign' | 'verify'>
  /** Display name, used in error messages. */
  name: string
  /** Security parameter `n`, in bytes. */
  n: number
  /** Last byte of the parameter set's OID (`2.16.840.1.101.3.4.3.x`). */
  oid: number
  /** Signature size, in bytes. */
  signatureSize: number
  /** `node:crypto` asymmetric key type. */
  type: string
}

/**
 * Builds the `node:crypto` implementation of an SLH-DSA slot for one parameter
 * set.
 *
 * Node exposes only hedged pure SLH-DSA: it draws its own randomness and
 * offers neither the deterministic variant, caller-supplied randomness,
 * HashSLH-DSA, nor seeded key generation. This engine therefore always signs
 * hedged in OpenSSL, including when `extraEntropy` is `false`: signatures stay
 * valid FIPS 205 signatures, but are no longer reproducible. Signing with
 * explicit entropy bytes or a `prehash`, and verifying with a `prehash`, run on
 * Ox's default implementation.
 *
 * @internal
 */
export async function engine(
  parameters: Parameters,
): Promise<engine.ReturnType> {
  const { fallback, n, name, oid, signatureSize, type } = parameters
  // FIPS 205 keys are raw octet strings inside PKCS #8 and SPKI (RFC 9909).
  // DER import works on every Node release that supports SLH-DSA, while the
  // raw key formats need Node 26.
  const algorithm = [
    0x30,
    0x0b,
    0x06,
    0x09,
    0x60,
    0x86,
    0x48,
    0x01,
    0x65,
    0x03,
    0x04,
    0x03,
    oid,
  ]
  const octetString = [0x04, ...derLength(4 * n)]
  const privateKeyPrefix = Buffer.from([
    0x30,
    ...derLength(3 + algorithm.length + octetString.length + 4 * n),
    0x02,
    0x01,
    0x00,
    ...algorithm,
    ...octetString,
  ])
  const bitString = [0x03, ...derLength(2 * n + 1), 0x00]
  const publicKeyPrefix = Buffer.from([
    0x30,
    ...derLength(algorithm.length + bitString.length + 2 * n),
    ...algorithm,
    ...bitString,
  ])

  function toPrivateKey(privateKey: Uint8Array) {
    assertLength(privateKey, 4 * n, 'private key')
    const der = Buffer.concat([privateKeyPrefix, privateKey])
    try {
      return crypto.createPrivateKey({ format: 'der', key: der, type: 'pkcs8' })
    } finally {
      der.fill(0)
    }
  }

  function toPublicKey(publicKey: Uint8Array) {
    assertLength(publicKey, 2 * n, 'public key')
    return crypto.createPublicKey({
      format: 'der',
      key: Buffer.concat([publicKeyPrefix, publicKey]),
      type: 'spki',
    })
  }

  // Node before 24.8, or a build linked against OpenSSL before 3.5, either
  // rejects the key or does not recognize its type.
  const supported = (() => {
    try {
      return toPublicKey(new Uint8Array(2 * n)).asymmetricKeyType === type
    } catch {
      return false
    }
  })()
  if (!supported) throw new UnsupportedError({ name })

  function assertLength(value: Uint8Array, length: number, label: string) {
    if (value.length !== length)
      throw new RangeError(
        `${name} ${label} must be ${length} bytes, got ${value.length}`,
      )
  }

  return {
    randomSecretKey() {
      const { privateKey } = crypto.generateKeyPairSync(type as never)
      const der = privateKey.export({ format: 'der', type: 'pkcs8' })
      try {
        return Uint8Array.from(der.subarray(der.length - 4 * n))
      } finally {
        der.fill(0)
      }
    },
    sign(payload, privateKey, options) {
      const { context, extraEntropy, prehash } = options
      // Explicit entropy fixes the randomizer, which Node cannot accept.
      if (typeof extraEntropy !== 'boolean' || prehash)
        return fallback.sign(payload, privateKey, options)
      const key = toPrivateKey(privateKey)
      return new Uint8Array(
        crypto.sign(
          null,
          payload,
          // 0.x's `@types/node` predates the `context` option (Node.js 24.8).
          context?.length
            ? ({ context, key } as crypto.SignKeyObjectInput)
            : key,
        ),
      )
    },
    verify(signature, payload, publicKey, options) {
      const { context, prehash } = options
      if (prehash)
        return fallback.verify(signature, payload, publicKey, options)
      const key = toPublicKey(publicKey)
      // A malformed signature is a verification failure, not an error.
      if (signature.length !== signatureSize) return false
      return crypto.verify(
        null,
        payload,
        context?.length
          ? ({ context, key } as crypto.VerifyKeyObjectInput)
          : key,
        signature,
      )
    },
  }
}

export declare namespace engine {
  /** Every SLH-DSA primitive. */
  type Complete = SlhDsa.Primitives

  /** Every SLH-DSA primitive `node:crypto` implements. */
  type ReturnType = Pick<Complete, 'randomSecretKey' | 'sign' | 'verify'>
}

/**
 * Picks the SLH-DSA implementation for one parameter set: fastslhdsa when it
 * is installed, otherwise `node:crypto`. `backend` selects one of them and
 * rejects when it is unavailable.
 *
 * @internal
 */
export async function select(
  parameters: Parameters & Omit<fastslhdsa.Parameters, 'threads'>,
  options: select.Options,
): Promise<select.ReturnType> {
  const { backend, threads = 1 } = options
  const { fallback, name, set } = parameters
  if (backend !== 'node:crypto') {
    const slot = await fastslhdsa.engine({ fallback, set, threads })
    if (slot) return slot
    if (backend === 'fastslhdsa')
      throw new UnsupportedError({ backend: 'fastslhdsa', name })
  }
  return engine(parameters)
}

export declare namespace select {
  /** Options for {@link select}. */
  type Options =
    | {
        /**
         * Implementation to use. By default fastslhdsa when it is installed,
         * otherwise `node:crypto`.
         */
        backend?: 'fastslhdsa' | undefined
        /**
         * Threads each fastslhdsa signature uses, from 1 to 16, or `'auto'`
         * for `min(logical CPUs, 8)`. The calling thread counts as one.
         *
         * @default 1
         */
        threads?: fastslhdsa.Threads | undefined
      }
    | {
        /** Implementation to use. */
        backend: 'node:crypto'
        /** `node:crypto` signs on one thread. */
        threads?: undefined
      }

  /** Every SLH-DSA primitive the chosen implementation provides. */
  type ReturnType = engine.ReturnType & {
    /** Seeded key generation, which only fastslhdsa provides. */
    keygen?: engine.Complete['keygen']
    /** Reusable signers, which only fastslhdsa provides. */
    signer?: engine.Complete['signer']
  }
}

/** An `ox/node` SLH-DSA implementation. */
export type Backend = 'fastslhdsa' | 'node:crypto'

// DER definite-length encoding, for lengths below 65536.
function derLength(length: number): number[] {
  if (length < 0x80) return [length]
  if (length < 0x100) return [0x81, length]
  return [0x82, length >> 8, length & 0xff]
}

/**
 * Thrown when no requested SLH-DSA implementation is available: `node:crypto`
 * lacks the parameter set, or fastslhdsa is not installed.
 *
 * @internal
 */
export class UnsupportedError extends Errors.BaseError {
  override readonly name = 'SlhDsa.UnsupportedError'

  constructor({
    backend = 'node:crypto',
    name,
  }: {
    backend?: Backend | undefined
    name: string
  }) {
    super(
      backend === 'fastslhdsa'
        ? `fastslhdsa is not available for ${name}.`
        : `node:crypto in this runtime does not support ${name}.`,
      {
        metaMessages:
          backend === 'fastslhdsa'
            ? [
                'Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:',
                'pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"',
              ]
            : [
                'SLH-DSA needs Node.js 24.8 or later, built with OpenSSL 3.5 or later, or the optional fastslhdsa peer dependency.',
              ],
      },
    )
  }
}
