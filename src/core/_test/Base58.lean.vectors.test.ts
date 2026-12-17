import { readFileSync } from 'node:fs'
import { Base58, Bytes, Hex } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/base58.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from `proofs/lean/OxProofs/Primitives/Base58.lean`: Bitcoin
 * `EncodeBase58` of byte strings with and without leading zero bytes, and
 * `DecodeBase58` of strings, `null` where a character is outside the alphabet
 * (`0`, `O`, `I`, `l`, and anything non-alphanumeric).
 */

type Vector =
  | { encode: { bytes: Hex.Hex; string: string } }
  | { decode: { bytes: Hex.Hex | null; string: string } }

const all = vectors as readonly Vector[]
const encodeVectors = all.flatMap((v) => ('encode' in v ? [v.encode] : []))
const decodeVectors = all.flatMap((v) => ('decode' in v ? [v.decode] : []))

describe('fromBytes', () => {
  test(`matches ${encodeVectors.length} spec encodings`, () => {
    for (const { bytes, string } of encodeVectors) {
      expect(Base58.fromBytes(Bytes.fromHex(bytes))).toBe(string)
      expect(Base58.fromHex(bytes)).toBe(string)
    }
  })
})

describe('toBytes', () => {
  test('inverts every spec encoding', () => {
    for (const { bytes, string } of encodeVectors) {
      expect(Hex.fromBytes(Base58.toBytes(string))).toBe(bytes)
      expect(Base58.toHex(string)).toBe(bytes)
    }
  })

  test(`matches ${decodeVectors.length} spec decodings`, () => {
    for (const { bytes, string } of decodeVectors) {
      if (bytes === null)
        expect(() => Base58.toBytes(string), string).toThrow(
          Base58.InvalidCharacterError,
        )
      else expect(Base58.toHex(string), string).toBe(bytes)
    }
  })
})
