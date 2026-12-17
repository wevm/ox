import { readFileSync } from 'node:fs'
import { Bytes, Hex } from 'ox'
import { describe, expect, test } from 'vp/test'
import { hexToBytesBuffer, hexToBytesLoop } from '../internal/codec/hex.js'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/hex.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean specs in `proofs/lean/OxProofs/Primitives/Hex.lean`.
 * `fromNumber` vectors sit on both sides of every range boundary for each size
 * and signedness (`hex` is `null` where the spec rejects); `toBigInt` vectors
 * read two's complement at the hex's own byte width, odd digit counts
 * included; `decode` vectors are hex strings the spec accepts (`bytes`) or
 * rejects (`null`), on both of Ox's decoding tiers.
 */

type FromNumber = {
  hex: Hex.Hex | null
  signed: boolean
  size: number | null
  value: string
}
type ToBigInt = { hex: Hex.Hex; signed: boolean; value: string }
type Decode = { bytes: Hex.Hex | null; input: string }
type Vector =
  | { fromNumber: FromNumber }
  | { toBigInt: ToBigInt }
  | { decode: Decode }

const all = vectors as readonly Vector[]
const fromNumberVectors = all.flatMap((v) =>
  'fromNumber' in v ? [v.fromNumber] : [],
)
const toBigIntVectors = all.flatMap((v) =>
  'toBigInt' in v ? [v.toBigInt] : [],
)
const decodeVectors = all.flatMap((v) => ('decode' in v ? [v.decode] : []))

function options({
  signed,
  size,
}: {
  signed: boolean
  size: number | null
}): Hex.fromNumber.Options {
  if (size !== null) return { signed, size }
  // `signed` without `size` is outside the option types, but reachable from
  // JavaScript, and the spec rejects negatives there.
  return (signed ? { signed } : {}) as Hex.fromNumber.Options
}

function isSafe(value: bigint) {
  return Number.isSafeInteger(Number(value)) && BigInt(Number(value)) === value
}

describe('fromNumber', () => {
  test(`matches ${fromNumberVectors.length} spec vectors (bigint)`, () => {
    for (const vector of fromNumberVectors) {
      const value = BigInt(vector.value)
      if (vector.hex === null)
        expect(
          () => Hex.fromNumber(value, options(vector)),
          vector.value,
        ).toThrow(Hex.IntegerOutOfRangeError)
      else expect(Hex.fromNumber(value, options(vector))).toBe(vector.hex)
    }
  })

  test('matches the spec vectors (number)', () => {
    for (const vector of fromNumberVectors) {
      const value = BigInt(vector.value)
      if (!isSafe(value)) continue
      if (vector.hex === null)
        expect(() => Hex.fromNumber(Number(value), options(vector))).toThrow(
          Hex.IntegerOutOfRangeError,
        )
      else
        expect(Hex.fromNumber(Number(value), options(vector))).toBe(vector.hex)
    }
  })

  test('Bytes.fromNumber matches the sized spec vectors (bigint and number)', () => {
    for (const vector of fromNumberVectors) {
      if (vector.size === null) continue
      const value = BigInt(vector.value)
      const inputs = isSafe(value) ? [value, Number(value)] : [value]
      for (const input of inputs) {
        if (vector.hex === null)
          expect(
            () => Bytes.fromNumber(input, options(vector)),
            vector.value,
          ).toThrow(Hex.IntegerOutOfRangeError)
        else
          expect(Hex.fromBytes(Bytes.fromNumber(input, options(vector)))).toBe(
            vector.hex,
          )
      }
    }
  })

  test('Bytes.fromNumber matches the unsized spec vectors (bigint)', () => {
    for (const vector of fromNumberVectors) {
      if (vector.size !== null) continue
      const value = BigInt(vector.value)
      if (vector.hex === null)
        expect(() => Bytes.fromNumber(value, options(vector))).toThrow(
          Hex.IntegerOutOfRangeError,
        )
      else
        expect(Bytes.toBigInt(Bytes.fromNumber(value, options(vector)))).toBe(
          value,
        )
    }
  })

  test('accepted sized values round-trip through toBigInt and toNumber', () => {
    for (const vector of fromNumberVectors) {
      if (vector.hex === null || vector.size === null) continue
      const value = BigInt(vector.value)
      expect(Hex.toBigInt(vector.hex, options(vector))).toBe(value)
      expect(Bytes.toBigInt(Bytes.fromHex(vector.hex), options(vector))).toBe(
        value,
      )
      if (isSafe(value)) {
        expect(Hex.toNumber(vector.hex, options(vector))).toBe(Number(value))
        expect(Bytes.toNumber(Bytes.fromHex(vector.hex), options(vector))).toBe(
          Number(value),
        )
      }
    }
  })
})

describe('toBigInt', () => {
  test(`matches ${toBigIntVectors.length} spec vectors`, () => {
    for (const { hex, signed, value } of toBigIntVectors) {
      expect(Hex.toBigInt(hex, { signed }), hex).toBe(BigInt(value))
      const even = hex.length % 2 ? (`0x0${hex.slice(2)}` as Hex.Hex) : hex
      expect(Bytes.toBigInt(Bytes.fromHex(even), { signed })).toBe(
        BigInt(value),
      )
      if (isSafe(BigInt(value)))
        expect(Hex.toNumber(hex, { signed })).toBe(Number(value))
    }
  })
})

describe('toBytes', () => {
  test(`matches ${decodeVectors.length} spec vectors`, () => {
    for (const { bytes, input } of decodeVectors) {
      if (bytes === null) {
        expect(() => Hex.toBytes(input as Hex.Hex), input).toThrow()
        expect(() => Bytes.fromHex(input as Hex.Hex), input).toThrow()
      } else {
        expect(Hex.fromBytes(Hex.toBytes(input as Hex.Hex))).toBe(bytes)
        expect(Hex.fromBytes(Bytes.fromHex(input as Hex.Hex))).toBe(bytes)
      }
    }
  })

  test('both decoding tiers match the spec vectors', () => {
    for (const { bytes, input } of decodeVectors) {
      // The tiers run after `hexToBytes` has checked the prefix and parity.
      if (!input.startsWith('0x') || input.length % 2) continue
      const length = (input.length - 2) / 2
      const tiers = [
        hexToBytesLoop,
        ...(hexToBytesBuffer ? [hexToBytesBuffer] : []),
      ]
      for (const tier of tiers) {
        if (bytes === null) expect(() => tier(input, length), input).toThrow()
        else expect(Hex.fromBytes(tier(input, length))).toBe(bytes)
      }
    }
  })
})
