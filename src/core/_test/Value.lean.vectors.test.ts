import { readFileSync } from 'node:fs'
import { Value } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/value.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from `proofs/lean/OxProofs/Primitives/Value.lean`. `from` vectors
 * are exact decimal fixed-point, rounded half away from zero when the input
 * has more fraction digits than `decimals` (`null` where the input is not a
 * decimal number); `format` vectors are exact decimals without trailing
 * fractional zeros.
 */

type Vector =
  | { from: { decimals: number; input: string; value: string | null } }
  | { format: { decimals: number; output: string; value: string } }

const all = vectors as readonly Vector[]
const fromVectors = all.flatMap((v) => ('from' in v ? [v.from] : []))
const formatVectors = all.flatMap((v) => ('format' in v ? [v.format] : []))

describe('from', () => {
  test(`matches ${fromVectors.length} spec vectors`, () => {
    for (const { decimals, input, value } of fromVectors) {
      if (value === null)
        expect(() => Value.from(input, decimals), input).toThrow(
          Value.InvalidDecimalNumberError,
        )
      else
        expect(Value.from(input, decimals), `${input} ${decimals}`).toBe(
          BigInt(value),
        )
    }
  })
})

describe('fromEther', () => {
  test('matches the spec vectors with 18 decimals', () => {
    for (const { decimals, input, value } of fromVectors)
      if (decimals === 18 && value !== null)
        expect(Value.fromEther(input)).toBe(BigInt(value))
  })
})

describe('fromGwei', () => {
  test('matches the spec vectors with 9 decimals', () => {
    for (const { decimals, input, value } of fromVectors)
      if (decimals === 9 && value !== null)
        expect(Value.fromGwei(input)).toBe(BigInt(value))
  })
})

describe('format', () => {
  test(`matches ${formatVectors.length} spec vectors, and from inverts it`, () => {
    for (const { decimals, output, value } of formatVectors) {
      expect(Value.format(BigInt(value), decimals)).toBe(output)
      expect(Value.from(output, decimals)).toBe(BigInt(value))
    }
  })
})

describe('formatEther', () => {
  test('matches the spec vectors with 18 decimals', () => {
    for (const { decimals, output, value } of formatVectors)
      if (decimals === 18) expect(Value.formatEther(BigInt(value))).toBe(output)
  })
})

describe('formatGwei', () => {
  test('matches the spec vectors with 9 decimals', () => {
    for (const { decimals, output, value } of formatVectors)
      if (decimals === 9) expect(Value.formatGwei(BigInt(value))).toBe(output)
  })
})
