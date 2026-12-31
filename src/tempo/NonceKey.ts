import type * as Bytes from '../core/Bytes.js'
import * as Errors from '../core/Errors.js'
import * as Hash from '../core/Hash.js'
import * as Hex from '../core/Hex.js'

/** Most-significant nonce key byte that Tempo reserves for subblock transactions. */
const subblockPrefix = 0x5bn

/**
 * Derives a deterministic nonce key from a seed.
 *
 * Hashes the seed with keccak256 and keeps the low 192 bits. The most-significant byte of
 * the key is therefore always `0x00`, so it never collides with the subblock prefix Tempo
 * reserves (`0x5b`) or with the expiring nonce key (`uint256.max`).
 *
 * Use it instead of hashing a seed into a full 256-bit key, which lands on the reserved
 * prefix for about 1 in 256 seeds.
 *
 * [Tempo Transaction Specification](https://docs.tempo.xyz/protocol/transactions/spec-tempo-transaction)
 *
 * @example
 * ```ts twoslash
 * import { Hex } from 'ox'
 * import { NonceKey } from 'ox/tempo'
 *
 * const nonceKey = NonceKey.from(
 *   Hex.fromString('promo-claim:campaign-1:user-1')
 * )
 * ```
 *
 * @param seed - Seed to derive the nonce key from.
 * @returns The nonce key.
 */
export function from(seed: Hex.Hex | Bytes.Bytes): bigint {
  return Hex.toBigInt(Hex.slice(Hash.keccak256(seed, { as: 'Hex' }), 8))
}

export declare namespace from {
  type ErrorType =
    | Hash.keccak256.ErrorType
    | Hex.slice.ErrorType
    | Hex.toBigInt.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Asserts that a nonce key does not use the prefix Tempo reserves for subblock transactions.
 *
 * Tempo rejects a transaction whose nonce key has `0x5b` as its most-significant byte before
 * it reaches a block, so the transaction never lands or reverts.
 *
 * @example
 * ```ts twoslash
 * import { NonceKey } from 'ox/tempo'
 *
 * NonceKey.assert(1n)
 * ```
 *
 * @param nonceKey - The nonce key to check.
 */
export function assert(nonceKey: bigint): void {
  if (nonceKey >> 248n === subblockPrefix)
    throw new ReservedPrefixError({ nonceKey })
}

export declare namespace assert {
  type ErrorType = ReservedPrefixError | Errors.GlobalErrorType
}

/**
 * Checks whether a nonce key avoids the prefix Tempo reserves for subblock transactions.
 *
 * @example
 * ```ts twoslash
 * import { NonceKey } from 'ox/tempo'
 *
 * NonceKey.validate(1n)
 * // @log: true
 *
 * NonceKey.validate(0x5bn << 248n)
 * // @log: false
 * ```
 *
 * @param nonceKey - The nonce key to check.
 * @returns Whether the nonce key is allowed.
 */
export function validate(nonceKey: bigint): boolean {
  try {
    assert(nonceKey)
    return true
  } catch {
    return false
  }
}

export declare namespace validate {
  type ErrorType = Errors.GlobalErrorType
}

/** Thrown when a nonce key uses the subblock prefix (`0x5b`) that Tempo reserves. */
export class ReservedPrefixError extends Errors.BaseError {
  override readonly name = 'NonceKey.ReservedPrefixError'
  constructor({ nonceKey }: { nonceKey: bigint }) {
    super(
      `Nonce key ${Hex.fromNumber(nonceKey, { size: 32 })} uses the subblock prefix (0x5b) that Tempo reserves.`,
      {
        metaMessages: [
          'Tempo rejects these transactions before they reach a block. Use `NonceKey.from` to derive a key from a seed.',
        ],
      },
    )
  }
}
