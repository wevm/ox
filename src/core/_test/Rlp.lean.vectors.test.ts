import { readFileSync } from 'node:fs'
import { Bytes, Errors, Hex, Rlp } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/rlp.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean model in `proofs/lean/OxProofs/Rlp`. `ox` is what the
 * model of `Rlp.toBytes` returns, which `oxDecode_iff` proves equal to the
 * specification's `spec` except for the empty input and nesting past 1024.
 * See `proofs/lean/README.md`.
 */

type Decoded = string | readonly Decoded[]
type Vector = { input: Hex.Hex; ox: Decoded | null; spec: Decoded | null }

const all = vectors as readonly Vector[]

function toHexTree(value: unknown): Decoded {
  if (Array.isArray(value)) return value.map(toHexTree)
  return Hex.fromBytes(value as Bytes.Bytes)
}

describe('toHex', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, ox } of all) {
      if (ox === null) {
        expect(() => Rlp.toHex(input), input).toThrow(Errors.BaseError)
        continue
      }
      expect(Rlp.toHex(input), input).toEqual(ox)
    }
  })
})

describe('toBytes', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, ox } of all) {
      const bytes = Bytes.fromHex(input)
      if (ox === null) {
        expect(() => Rlp.toBytes(bytes), input).toThrow(Errors.BaseError)
        continue
      }
      expect(toHexTree(Rlp.toBytes(bytes)), input).toEqual(ox)
    }
  })
})

describe('fromHex', () => {
  test('encodes every item the specification decodes to its input', () => {
    let count = 0
    for (const { input, ox, spec } of all) {
      if (spec === null) continue
      count++
      expect(Rlp.fromHex(spec as never), input).toEqual(input)
      // The hex-leaf byte writer and the streaming encoder are separate paths.
      expect(Rlp.from(spec as never, { as: 'Bytes' }), input).toEqual(
        Bytes.fromHex(input),
      )
      const chunks: Bytes.Bytes[] = []
      Rlp.encodeTo(spec as never, (chunk) => {
        chunks.push(chunk.slice())
      })
      expect(Hex.fromBytes(Bytes.concat(...chunks)), input).toEqual(input)
      if (ox === null) continue
      expect(
        Rlp.fromBytes(Rlp.toBytes(input) as never, { as: 'Hex' }),
        input,
      ).toEqual(input)
    }
    expect(count).toBeGreaterThan(400)
  })

  test('uses the shortest length form around the three-byte boundary', () => {
    // Too large for the vector file: payloads whose length needs two or three
    // length bytes (Yellow Paper eq. 191: `0xb7 + ‖BE(len)‖ ‖ BE(len)`).
    for (const [length, prefix] of [
      [0xffff, '0xb9ffff'],
      [0x10000, '0xba010000'],
    ] as const) {
      const payload = Bytes.fromHex(`0x${'01'.repeat(length)}`)
      const encoded = Rlp.fromBytes(payload)
      expect(Hex.fromBytes(encoded.subarray(0, (prefix.length - 2) / 2))).toBe(
        prefix,
      )
      expect(Rlp.toBytes(encoded)).toEqual(payload)
      expect(Rlp.toHex(Hex.fromBytes(encoded))).toEqual(Hex.fromBytes(payload))
      const list = Rlp.fromBytes([payload])
      expect(Rlp.toBytes(list)).toEqual([payload])
    }
    // A three-byte length that fits in two bytes is not canonical.
    const padded = `0xba00ffff${'01'.repeat(0xffff)}` as const
    expect(() => Rlp.toHex(padded)).toThrow(Rlp.NonCanonicalError)
    expect(() => Rlp.toBytes(Bytes.fromHex(padded))).toThrow(
      Rlp.NonCanonicalError,
    )
    // So is a four-byte length that fits in three, rejected before the
    // payload is read.
    expect(() => Rlp.toHex('0xbb00ffffff')).toThrow(Rlp.NonCanonicalError)
    expect(() => Rlp.toHex('0xfb00ffffff')).toThrow(Rlp.NonCanonicalError)
  })

  test('differs from the specification only where the model says', () => {
    const differences = all
      .filter(({ ox, spec }) => JSON.stringify(ox) !== JSON.stringify(spec))
      .map(({ input, ox }) => ({
        input: input.length > 20 ? `${input.slice(0, 20)}…` : input,
        ox: ox === null ? null : 'decoded',
      }))
    expect(differences).toMatchInlineSnapshot(`
      [
        {
          "input": "0xf90b2cf90b29f90b26…",
          "ox": null,
        },
        {
          "input": "0x",
          "ox": "decoded",
        },
      ]
    `)
  })
})
