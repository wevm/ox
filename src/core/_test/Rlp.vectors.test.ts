import { readFileSync } from 'node:fs'
import { Bytes, Errors, Hex, Rlp } from 'ox'
import { describe, expect, test } from 'vp/test'

const invalid: Fixtures = JSON.parse(
  readFileSync(
    new URL(
      '../../../test/vectors/rlp-tests/invalidRLPTest.json',
      import.meta.url,
    ),
    'utf8',
  ),
)
const random: Fixtures = JSON.parse(
  readFileSync(
    new URL(
      '../../../test/vectors/rlp-tests/randomRLPTest.json',
      import.meta.url,
    ),
    'utf8',
  ),
)
const valid: Fixtures = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/rlp-tests/rlptest.json', import.meta.url),
    'utf8',
  ),
)

/**
 * ethereum/tests `RLPTests` (v17.2). See `test/vectors/rlp-tests/README.md`.
 */

type Input = string | number | Input[]
type Decoded = Hex.Hex | Decoded[]
type Fixtures = Record<string, { in: Input; out: string }>

/** Converts a fixture's `in` to the value Ox encodes. */
function toValue(input: Input): Decoded {
  if (Array.isArray(input)) return input.map(toValue)
  if (typeof input === 'number') return integer(BigInt(input))
  if (input.startsWith('#')) return integer(BigInt(input.slice(1)))
  return Hex.fromString(input)
}

function integer(value: bigint): Hex.Hex {
  if (value === 0n) return '0x'
  const hex = value.toString(16)
  return `0x${hex.length % 2 === 0 ? hex : `0${hex}`}`
}

describe('fromHex', () => {
  const cases = Object.entries(valid)
  test(`encodes ${cases.length} valid fixtures`, () => {
    for (const [name, { in: input, out }] of cases)
      expect(Rlp.fromHex(toValue(input) as never), name).toEqual(
        out.toLowerCase(),
      )
  })
})

describe('toHex', () => {
  const cases = Object.entries(valid)
  test(`decodes ${cases.length} valid fixtures`, () => {
    for (const [name, { in: input, out }] of cases)
      expect(Rlp.toHex(out as Hex.Hex), name).toEqual(toValue(input))
  })

  const rejected = Object.entries(invalid)
  test(`rejects ${rejected.length} invalid fixtures`, () => {
    for (const [name, { out }] of rejected) {
      expect(() => Rlp.toHex(out as Hex.Hex), name).toThrow(Errors.BaseError)
      expect(() => Rlp.toBytes(Bytes.fromHex(out as Hex.Hex)), name).toThrow(
        Errors.BaseError,
      )
    }
  })

  test('decodes the random fixture', () => {
    for (const { out } of Object.values(random))
      expect(Rlp.fromHex(Rlp.toHex(out as Hex.Hex) as never)).toEqual(out)
  })
})
