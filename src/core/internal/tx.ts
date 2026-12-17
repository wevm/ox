import * as Bytes from '../Bytes.js'
import * as Hex from '../Hex.js'
import * as Rlp from '../Rlp.js'
import * as Solidity from '../Solidity.js'

/**
 * Asserts that an RLP-decoded integer field is canonical: no leading zero
 * byte, and at most `size` bytes for a fixed-width field (`32` for `uint256`,
 * `8` for `uint64`). The execution specs reject both when decoding, and
 * accepting them would let two different byte strings decode to the same
 * transaction, so that re-serializing (and hashing) would not reproduce the
 * input.
 *
 * @internal
 */
export function assertScalar(value: Hex.Hex | undefined, size?: number): void {
  if (value === undefined) return
  if (value.startsWith('0x00'))
    throw new Rlp.NonCanonicalError({
      reason: `integer \`${value}\` has a leading zero byte`,
    })
  if (size !== undefined && value.length - 2 > size * 2)
    throw new Bytes.SizeOverflowError({
      givenSize: (value.length - 2) / 2,
      maxSize: size,
    })
}

/**
 * Asserts that a transaction `value` fits in 256 bits. The execution specs
 * type it as `U256`, and `deserialize` rejects a wider one, so a larger value
 * would serialize to bytes that no node, nor Ox itself, decodes.
 *
 * @internal
 */
export function assertValue(value: bigint | number | undefined): void {
  if (value === undefined || BigInt(value) <= Solidity.maxUint256) return
  throw new Hex.IntegerOutOfRangeError({
    max: `${Solidity.maxUint256}`,
    min: '0',
    signed: false,
    size: 32,
    value: `${value}`,
  })
}

/**
 * Whether the RLP-decoded fields of a typed envelope have the shapes the
 * envelope defines. Every field is a byte string, except those named in
 * `lists`: an `accessList` is a list of `[address, [storageKey, ...]]` pairs,
 * a `bytesList` is a list of byte strings, and a `list` is any list (checked
 * by its own decoder). A list field may also be the empty string, which is
 * read as an empty list.
 *
 * @internal
 */
export function hasFieldShapes(
  fields: unknown,
  lists: Readonly<Record<number, 'accessList' | 'bytesList' | 'list'>>,
): boolean {
  if (!Array.isArray(fields)) return false
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i]
    const shape = lists[i]
    if (shape === undefined) {
      if (typeof field !== 'string') return false
    } else if (typeof field === 'string') {
      if (field !== '0x') return false
    } else if (shape === 'accessList') {
      if (!(field as readonly unknown[]).every(isAccessListEntry)) return false
    } else if (shape === 'bytesList') {
      if (!(field as readonly unknown[]).every(isString)) return false
    }
  }
  return true
}

function isString(value: unknown): boolean {
  return typeof value === 'string'
}

function isAccessListEntry(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'string' &&
    Array.isArray(value[1]) &&
    value[1].every(isString)
  )
}
