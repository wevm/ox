import { ensNormalize } from '@adraffy/ens-normalize.ts'
import * as Bytes from './Bytes.js'
import * as Errors from './Errors.js'
import * as Hash from './Hash.js'
import * as Hex from './Hex.js'
import * as internal from './internal/ens.js'

const slip44Msb = 0x80000000n

/**
 * Hashes ENS label.
 *
 * Since ENS labels prohibit certain forbidden characters (e.g. underscore) and have other validation rules, you likely want to [normalize ENS labels](https://docs.ens.domains/contract-api-reference/name-processing#normalising-names) with [UTS-46 normalization](https://unicode.org/reports/tr46) before passing them to `labelhash`. You can use the built-in {@link ox#Ens.(normalize:function)} function for this.
 *
 * @example
 * ```ts twoslash
 * import { Ens } from 'ox'
 * Ens.labelhash('eth')
 * ;('0x4f5b812789fc606be1b3b16908db13fc7a9adf7ca72641f84d75b47069d3d7f0')
 * ```
 *
 * @param label - ENS label.
 * @returns ENS labelhash.
 */
export function labelhash(label: string) {
  const result = new Uint8Array(32).fill(0)
  if (!label) return Hex.fromBytes(result)
  return (
    internal.unwrapLabelhash(label) || Hash.keccak256(Hex.fromString(label))
  )
}

export declare namespace labelhash {
  type ErrorType =
    | Hex.fromBytes.ErrorType
    | internal.unwrapLabelhash.ErrorType
    | Hash.keccak256.ErrorType
    | Hex.fromString.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Hashes ENS name.
 *
 * Since ENS names prohibit certain forbidden characters (e.g. underscore) and have other validation rules, you likely want to [normalize ENS names](https://docs.ens.domains/contract-api-reference/name-processing#normalising-names) with [UTS-46 normalization](https://unicode.org/reports/tr46) before passing them to `namehash`. You can use the built-in {@link ox#Ens.(normalize:function)} function for this.
 *
 * @example
 * ```ts twoslash
 * import { Ens } from 'ox'
 * Ens.namehash('wevm.eth')
 * // @log: '0x08c85f2f4059e930c45a6aeff9dcd3bd95dc3c5c1cddef6a0626b31152248560'
 * ```
 *
 * @param name - ENS name.
 * @returns ENS namehash.
 */
export function namehash(name: string) {
  let result: Bytes.Bytes = new Uint8Array(32).fill(0)
  if (!name) return Hex.fromBytes(result)

  const labels = name.split('.')
  // Iterate in reverse order building up hash
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    const hashFromEncodedLabel = internal.unwrapLabelhash(labels[i]!)
    const hashed = hashFromEncodedLabel
      ? Bytes.fromHex(hashFromEncodedLabel)
      : Hash.keccak256(Bytes.fromString(labels[i]!), { as: 'Bytes' })
    result = Hash.keccak256(Bytes.concat(result, hashed), { as: 'Bytes' })
  }

  return Hex.fromBytes(result)
}

export declare namespace namehash {
  type ErrorType =
    | Hex.fromBytes.ErrorType
    | internal.unwrapLabelhash.ErrorType
    | Bytes.fromHex.ErrorType
    | Hash.keccak256.ErrorType
    | Bytes.fromString.ErrorType
    | Bytes.concat.ErrorType
    | Errors.GlobalErrorType
}

/**
 * Normalizes ENS name according to [ENSIP-15](https://github.com/ensdomains/docs/blob/9edf9443de4333a0ea7ec658a870672d5d180d53/ens-improvement-proposals/ensip-15-normalization-standard.md).
 *
 * For more info see [ENS documentation](https://docs.ens.domains/contract-api-reference/name-processing#normalising-names) on name processing.
 *
 * @example
 * ```ts twoslash
 * import { Ens } from 'ox'
 * Ens.normalize('wevm.eth')
 * // @log: 'wevm.eth'
 * ```
 *
 * @param name - ENS name.
 * @returns Normalized ENS name.
 */
export function normalize(name: string): string {
  if (typeof name === 'string' && normalizedAscii.test(name)) return name
  return ensNormalize(name)
}

export declare namespace normalize {
  type ErrorType = Errors.GlobalErrorType
}

/**
 * Names that ENSIP-15 leaves unchanged without consulting its tables: labels
 * of lowercase ASCII letters, digits, `$` and `-` after any leading
 * underscores, none empty and none with `--` as its third and fourth
 * characters, which ENSIP-15 reserves for label extensions.
 */
const normalizedAscii =
  /^(?![^.]{2}--)(?=[^.])_*[a-z0-9$-]*(?:\.(?![^.]{2}--)(?=[^.])_*[a-z0-9$-]*)*$/

/**
 * Converts a chain ID to an ENSIP-9 compliant coin type.
 *
 * @example
 * ```ts twoslash
 * import { Ens } from 'ox'
 *
 * Ens.toCoinType(10n)
 * // @log: 2147483658n
 * ```
 *
 * @param chainId - Chain ID to convert.
 * @returns ENS coin type.
 */
export function toCoinType(chainId: bigint): bigint {
  if (chainId === 1n) return 60n
  if (chainId >= slip44Msb || chainId < 0n)
    throw new InvalidChainIdError({ chainId })
  return slip44Msb | chainId
}

export declare namespace toCoinType {
  type ErrorType = typeof InvalidChainIdError | Errors.GlobalErrorType
}

/** Thrown when an ENS chain ID is invalid. */
export class InvalidChainIdError extends Errors.BaseError {
  override readonly name = 'Ens.InvalidChainIdError'
  constructor({ chainId }: { chainId: bigint }) {
    super(`Invalid ENSIP-11 chain ID: ${chainId}.`, {
      metaMessages: ['Must be between 0 and 0x7fffffff, or 1.'],
    })
  }
}
