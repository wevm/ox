import { readFileSync } from 'node:fs'
import { keccak_256 } from '@noble/hashes/sha3.js'
import {
  AbiEvent,
  AbiFunction,
  AbiItem,
  AbiParameters,
  Bytes,
  Errors,
  Hex,
} from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/abi.json', import.meta.url),
    'utf8',
  ),
)
const packedVectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/abi-packed.json', import.meta.url),
    'utf8',
  ),
)
const signatureVectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/abi-signatures.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean model in `proofs/lean/OxProofs/Abi`. `values` and
 * `input` are the spec's `encode` (`Abi/Spec.lean`), `decoded` is what the
 * model of Ox's decoder (`Abi/Ox.lean`) returns, and `spec` is what the spec
 * decoder returns, which follows offsets without checking that they are
 * canonical and validates value words strictly. Numbers are decimal strings and
 * `string` values are their UTF-8 bytes in hex.
 */

type Json = string | boolean | readonly Json[]
type Parameter = {
  components?: readonly Parameter[] | undefined
  type: string
}
type Vector = {
  decoded: readonly Json[] | null
  input: Hex.Hex
  name: string
  params: readonly Parameter[]
  spec: readonly Json[] | null
  values?: readonly Json[] | undefined
}

const all = vectors as readonly Vector[]

/** The element parameter of an array parameter. */
function element(param: Parameter): Parameter | undefined {
  const match = param.type.match(/^(.*)\[\d*\]$/)
  if (!match) return undefined
  return { components: param.components, type: match[1]! }
}

/** Converts a vector value to the value Ox takes for `param`. */
function toOx(param: Parameter, value: Json): unknown {
  const child = element(param)
  if (child) return (value as readonly Json[]).map((v) => toOx(child, v))
  if (param.type === 'tuple')
    return (value as readonly Json[]).map((v, i) =>
      toOx(param.components![i]!, v),
    )
  if (/^u?int\d*$/.test(param.type)) return BigInt(value as string)
  if (param.type === 'string')
    return new TextDecoder('utf-8', { fatal: true }).decode(
      Bytes.fromHex(value as Hex.Hex),
    )
  return value
}

/** Ox decodes integers of up to 48 bits as numbers; compare them as bigints. */
function normalize(value: unknown): unknown {
  if (typeof value === 'number') return BigInt(value)
  if (Array.isArray(value)) return value.map(normalize)
  return value
}

describe('encode', () => {
  const cases = all.filter((v) => v.values)
  test(`matches the spec's encoding on ${cases.length} values`, () => {
    for (const { input, name, params, values } of cases)
      expect(
        AbiParameters.encode(
          params,
          values!.map((v, i) => toOx(params[i]!, v)) as never,
        ),
        name,
      ).toBe(input)
  })

  test("matches the Solidity documentation's worked examples", () => {
    const encoded = (name: string) => all.find((v) => v.name === name)!.input
    expect(encoded('solidity docs: f(uint256,uint32[],bytes10,bytes)')).toBe(
      `0x${[
        '0000000000000000000000000000000000000000000000000000000000000123',
        '0000000000000000000000000000000000000000000000000000000000000080',
        '3132333435363738393000000000000000000000000000000000000000000000',
        '00000000000000000000000000000000000000000000000000000000000000e0',
        '0000000000000000000000000000000000000000000000000000000000000002',
        '0000000000000000000000000000000000000000000000000000000000000456',
        '0000000000000000000000000000000000000000000000000000000000000789',
        '000000000000000000000000000000000000000000000000000000000000000d',
        '48656c6c6f2c20776f726c642100000000000000000000000000000000000000',
      ].join('')}`,
    )
    expect(encoded('solidity docs: g(uint256[][],string[])')).toBe(
      `0x${[
        '0000000000000000000000000000000000000000000000000000000000000040',
        '0000000000000000000000000000000000000000000000000000000000000140',
        '0000000000000000000000000000000000000000000000000000000000000002',
        '0000000000000000000000000000000000000000000000000000000000000040',
        '00000000000000000000000000000000000000000000000000000000000000a0',
        '0000000000000000000000000000000000000000000000000000000000000002',
        '0000000000000000000000000000000000000000000000000000000000000001',
        '0000000000000000000000000000000000000000000000000000000000000002',
        '0000000000000000000000000000000000000000000000000000000000000001',
        '0000000000000000000000000000000000000000000000000000000000000003',
        '0000000000000000000000000000000000000000000000000000000000000003',
        '0000000000000000000000000000000000000000000000000000000000000060',
        '00000000000000000000000000000000000000000000000000000000000000a0',
        '00000000000000000000000000000000000000000000000000000000000000e0',
        '0000000000000000000000000000000000000000000000000000000000000003',
        '6f6e650000000000000000000000000000000000000000000000000000000000',
        '0000000000000000000000000000000000000000000000000000000000000003',
        '74776f0000000000000000000000000000000000000000000000000000000000',
        '0000000000000000000000000000000000000000000000000000000000000005',
        '7468726565000000000000000000000000000000000000000000000000000000',
      ].join('')}`,
    )
  })
})

describe('decode', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { decoded, input, name, params } of all) {
      if (decoded === null) {
        expect(() => AbiParameters.decode(params, input), name).toThrow(
          Errors.BaseError,
        )
        continue
      }
      expect(
        normalize(
          AbiParameters.decode(params, input, { checksumAddress: false }),
        ),
        name,
      ).toEqual(normalize(decoded.map((v, i) => toOx(params[i]!, v))))
    }
  })

  test('re-encodes every accepted input canonically, to bytes that decode to the same value', () => {
    for (const { decoded, input, name, params, values } of all) {
      if (decoded === null) continue
      const value = AbiParameters.decode(params, input, {
        checksumAddress: false,
      })
      const encoded = AbiParameters.encode(params, value as never)
      // Only inputs built by the spec's `encode` are canonical.
      if (values) expect(encoded, name).toBe(input)
      if (encoded === '0x') continue
      expect(
        normalize(
          AbiParameters.decode(params, encoded, { checksumAddress: false }),
        ),
        name,
      ).toEqual(normalize(value))
    }
  })

  test('accepts the hand-written inputs the spec decoder accepts, including non-canonical ones', () => {
    const nonCanonical = all.filter(
      (v) => !v.values && v.decoded !== null && v.spec !== null,
    )
    expect(nonCanonical.map((v) => v.name)).toMatchInlineSnapshot(`
      [
        "non-canonical: offset skips a gap",
        "non-canonical: two offsets share one tail",
        "non-canonical: offset points back into the head",
        "non-canonical: trailing bytes",
        "non-canonical: dirty padding after bytes",
        "non-canonical: unaligned offset",
        "clean address",
        "int8 sign-extended",
        "self-referencing offsets",
        "empty data, no parameters",
        "overlapping tails within the read limit",
      ]
    `)
  })

  test('rejects only inputs the spec decoder rejects, plus its resource limits and empty data', () => {
    const stricter = all.filter((v) => v.decoded === null && v.spec !== null)
    expect(stricter.map((v) => v.name)).toMatchInlineSnapshot(`
      [
        "zero-width only: uint256[0]",
        "overlapping tails beyond the read limit",
        "overlapping tails growing quadratically",
      ]
    `)
  })
})

describe('encodePacked', () => {
  type PackedVector = {
    ox: Hex.Hex | null
    spec: Hex.Hex | null
    types: readonly string[]
    values: readonly Json[]
  }
  const packed = packedVectors as readonly PackedVector[]

  test(`matches the Lean model on ${packed.length} inputs`, () => {
    for (const { ox, types, values } of packed) {
      const args = values.map((v, i) => toOx({ type: types[i]! }, v))
      if (ox === null) {
        expect(() =>
          AbiParameters.encodePacked(types as never, args as never),
        ).toThrow()
        continue
      }
      expect(
        AbiParameters.encodePacked(types as never, args as never),
        types.join(','),
      ).toBe(ox)
    }
  })

  test('differs from the spec only for arrays of bytes or strings', () => {
    const differ = packed.filter((v) => v.ox !== v.spec)
    expect(differ.map((v) => v.types.join(','))).toMatchInlineSnapshot(`
      [
        "string[]",
        "bytes[]",
      ]
    `)
  })

  test('is not injective', () => {
    const [a, b] = packed.filter((v) => v.types.join(',') === 'string,string')
    expect(a!.ox).toBe(b!.ox)
    expect(a!.values).not.toEqual(b!.values)
  })
})

describe('signatures and topics', () => {
  type Signature = {
    name: string
    params: readonly Parameter[]
    signature: string
  }
  type Topic = {
    hashed: boolean
    param: Parameter
    preimage: Hex.Hex
    value: Json
  }
  const { signatures, topics } = (
    signatureVectors as readonly {
      signatures: readonly Signature[]
      topics: readonly Topic[]
    }[]
  )[0]!

  test('selector is the first 4 bytes of keccak256 of the canonical signature', () => {
    for (const { name, params, signature } of signatures) {
      const abiFunction = AbiFunction.from({
        inputs: params as never,
        name,
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      })
      expect(AbiItem.getSignature(abiFunction)).toBe(signature)
      const hash = Hex.fromBytes(keccak_256(Bytes.fromString(signature)))
      expect(AbiFunction.getSelector(abiFunction), signature).toBe(
        Hex.slice(hash, 0, 4),
      )
    }
  })

  test('indexed topics are the padded value or keccak256 of the in-place encoding', () => {
    for (const { hashed, param, preimage, value } of topics) {
      const abiEvent = AbiEvent.from({
        inputs: [{ ...param, indexed: true, name: 'x' }] as never,
        name: 'E',
        type: 'event',
      }) as AbiEvent.AbiEvent
      const expected = hashed
        ? Hex.fromBytes(keccak_256(Bytes.fromHex(preimage)))
        : preimage
      // `encode` rejects array and tuple filter values, so `extractLogs`
      // matches the log carrying the spec topic against the value instead.
      if (param.type === 'tuple' || param.type.endsWith(']')) {
        const logs = AbiEvent.extractLogs(
          [abiEvent],
          [
            {
              data: '0x',
              topics: [AbiEvent.getSelector(abiEvent), expected],
            },
          ] as never,
          { args: { x: toOx(param, value) } as never },
        )
        expect(logs.length, param.type).toBe(1)
        continue
      }
      const { topics } = AbiEvent.encode(abiEvent, [
        toOx(param, value),
      ] as never)
      expect(topics[1], param.type).toBe(expected)
    }
  })

  test('indexed arrays and tuples are not supported', () => {
    for (const param of [
      { type: 'uint256[]' },
      { components: [{ type: 'uint256' }], type: 'tuple' },
    ]) {
      const abiEvent = AbiEvent.from({
        inputs: [{ ...param, indexed: true, name: 'x' }] as never,
        name: 'E',
        type: 'event',
      }) as AbiEvent.AbiEvent
      expect(() =>
        AbiEvent.encode(abiEvent, [
          param.type === 'tuple' ? [1n] : [1n],
        ] as never),
      ).toThrow(AbiEvent.FilterTypeNotSupportedError)
    }
  })
})
