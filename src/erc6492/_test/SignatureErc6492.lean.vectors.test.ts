import { readFileSync } from 'node:fs'
import { Address, Errors, type Hex } from 'ox'
import { SignatureErc6492 } from 'ox/erc6492'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/erc6492.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean model in `proofs/lean/OxProofs/Erc6492*.lean`.
 * `validate` is ERC-6492's detection rule (ends with the magic bytes),
 * `unwrap` is the model of Ox's `unwrap` (drop the suffix, ABI-decode the
 * body, as the ERC's reference validator does), and `unwrapValidator` is what
 * the validator contract Ox ships (`universalSignatureValidatorBytecode`)
 * decodes: `abi.decode(signature, (address, bytes, bytes))` of the whole
 * signature, suffix included.
 */

type Parts = { data: Hex.Hex; signature: Hex.Hex; to: Hex.Hex }
type Vector = {
  input: Hex.Hex
  name: string
  parts?: Parts | undefined
  unwrap: Parts | null
  unwrapValidator: Parts | null
  validate: boolean
}

const all = vectors as readonly Vector[]

/** Ox returns the factory address checksummed. */
function checksum(parts: Parts) {
  return { ...parts, to: Address.checksum(parts.to) }
}

describe('wrap', () => {
  test('matches the Lean model', () => {
    const cases = all.filter((v) => v.parts)
    expect(cases.length).toBeGreaterThan(0)
    for (const { input, name, parts } of cases)
      expect(SignatureErc6492.wrap(parts!), name).toBe(input)
  })
})

describe('validate', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, name, validate } of all) {
      expect(SignatureErc6492.validate(input), name).toBe(validate)
      if (validate)
        expect(() => SignatureErc6492.assert(input), name).not.toThrow()
      else
        expect(() => SignatureErc6492.assert(input), name).toThrow(
          SignatureErc6492.InvalidWrappedSignatureError,
        )
    }
  })
})

describe('unwrap', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, name, unwrap } of all) {
      if (unwrap === null) {
        expect(() => SignatureErc6492.unwrap(input), name).toThrow(
          Errors.BaseError,
        )
        continue
      }
      expect(SignatureErc6492.unwrap(input), name).toEqual(checksum(unwrap))
      expect(SignatureErc6492.from(input), name).toEqual(checksum(unwrap))
    }
  })

  test('round-trips every wrapped signature', () => {
    for (const { input, name, parts } of all)
      if (parts)
        expect(SignatureErc6492.unwrap(input), name).toEqual(checksum(parts))
  })

  test('differs from the shipped validator only where its decoding reads the magic bytes', () => {
    const differ = all.filter(
      (v) => JSON.stringify(v.unwrap) !== JSON.stringify(v.unwrapValidator),
    )
    expect(differ.map((v) => v.name)).toMatchInlineSnapshot(`
      [
        "tail read from the magic bytes",
      ]
    `)
  })
})
