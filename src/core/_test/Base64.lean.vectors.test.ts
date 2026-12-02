import { readFileSync } from 'node:fs'
import { Base64, Bytes, Hex } from 'ox'
import { describe, expect, test } from 'vp/test'
import { fromBytesLoop, fromBytesNative } from '../internal/codec/base64.js'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/base64.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from `proofs/lean/OxProofs/Primitives/Base64.lean`. `encode`
 * vectors are RFC 4648 §4/§5 encodings in all four variants. `decode` vectors
 * carry two verdicts: `rfc`, the strict RFC reading (padding exactly as §3.2
 * prescribes, pad bits zero per §3.5, one alphabet), and `ox`, the Lean model
 * of Ox's deliberately lenient decoder. `null` means rejected.
 */

type Encode = {
  bytes: Hex.Hex
  std: string
  stdNoPad: string
  url: string
  urlNoPad: string
}
type Decode = { input: string; ox: Hex.Hex | null; rfc: Hex.Hex | null }
type Vector = { encode: Encode } | { decode: Decode }

const all = vectors as readonly Vector[]
const encodeVectors = all.flatMap((v) => ('encode' in v ? [v.encode] : []))
const decodeVectors = all.flatMap((v) => ('decode' in v ? [v.decode] : []))

describe('fromBytes', () => {
  test(`matches ${encodeVectors.length} RFC 4648 encodings in every variant`, () => {
    const tiers = [fromBytesLoop, ...(fromBytesNative ? [fromBytesNative] : [])]
    for (const { bytes, std, stdNoPad, url, urlNoPad } of encodeVectors) {
      const value = Bytes.fromHex(bytes)
      expect(Base64.fromBytes(value)).toBe(std)
      expect(Base64.fromBytes(value, { pad: false })).toBe(stdNoPad)
      expect(Base64.fromBytes(value, { url: true })).toBe(url)
      expect(Base64.fromBytes(value, { pad: false, url: true })).toBe(urlNoPad)
      expect(Base64.fromHex(bytes, { url: true })).toBe(url)
      for (const tier of tiers) {
        expect(tier(value)).toBe(std)
        expect(tier(value, { pad: false, url: true })).toBe(urlNoPad)
      }
    }
  })
})

describe('toBytes', () => {
  test('decodes every RFC-valid input to the RFC bytes', () => {
    const valid = decodeVectors.filter((v) => v.rfc !== null)
    expect(valid.length).toBeGreaterThan(10)
    for (const { input, rfc } of valid)
      expect(Base64.toHex(input), input).toBe(rfc)
  })

  test(`matches the model of Ox's lenient decoder on ${decodeVectors.length} inputs`, () => {
    for (const { input, ox } of decodeVectors) {
      if (ox === null) expect(() => Base64.toBytes(input), input).toThrow()
      else expect(Base64.toHex(input), input).toBe(ox)
    }
  })

  test('decodes every encoding back to its bytes', () => {
    for (const { bytes, std, stdNoPad, url, urlNoPad } of encodeVectors)
      for (const encoded of [std, stdNoPad, url, urlNoPad])
        expect(Base64.toHex(encoded)).toBe(bytes)
  })
})
