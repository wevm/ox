import { readFileSync } from 'node:fs'
import { keccak_256 } from '@noble/hashes/sha3.js'
import { Bytes, Hex, TypedData } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/typed-data.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean model in `proofs/lean/OxProofs/TypedData*.lean`.
 * `encodeType` comes from the model of Ox's dependency search, which
 * `oxEncodeType_spec` proves meets EIP-712's definition (primary type first,
 * referenced struct types sorted by name, each once). Hashes are EIP-712's
 * `encodeData`, `hashStruct`, domain separator and digest with Keccak-256 left
 * symbolic, evaluated here with `@noble/hashes`. A `null` hash means the model
 * rejects the message.
 */

type Sym = Hex.Hex | { keccak: readonly Sym[] }
type Vector = {
  derivedDomainType: boolean
  domain: Record<string, unknown>
  domainSeparator: Sym | null
  encodeType: Record<string, string>
  hashStruct: Sym | null
  message: Record<string, unknown>
  name: string
  primaryType: string
  signPayload: Sym | null
  types: Record<string, readonly { name: string; type: string }[]>
}

const all = vectors as readonly Vector[]

function evaluate(sym: Sym): Bytes.Bytes {
  if (typeof sym === 'string') return Bytes.fromHex(sym)
  return keccak_256(Bytes.concat(...sym.keccak.map(evaluate)))
}

function hash(sym: Sym): Hex.Hex {
  return Hex.fromBytes(evaluate(sym))
}

/** Numbers are written as `{ $bigint: "..." }`. */
function revive<value>(value: value): value {
  if (Array.isArray(value)) return value.map(revive) as value
  if (value && typeof value === 'object') {
    if ('$bigint' in value) return BigInt(value.$bigint as string) as value
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, revive(v)]),
    ) as value
  }
  return value
}

describe('encodeType', () => {
  test(`matches the Lean model on ${all.length} type sets`, () => {
    let count = 0
    for (const { derivedDomainType, encodeType, types } of all)
      for (const [primaryType, expected] of Object.entries(encodeType)) {
        // Ox derives the omitted domain type from the domain; see `getSignPayload`.
        if (derivedDomainType && primaryType === 'EIP712Domain') continue
        count++
        expect(TypedData.encodeType({ primaryType, types }), primaryType).toBe(
          expected,
        )
      }
    expect(count).toBeGreaterThan(20)
  })
})

describe('hashStruct', () => {
  test('matches the Lean model', () => {
    for (const { hashStruct, message, name, primaryType, types } of all) {
      if (hashStruct === null) continue
      expect(
        TypedData.hashStruct({ data: revive(message), primaryType, types }),
        name,
      ).toBe(hash(hashStruct))
    }
  })
})

describe('domainSeparator', () => {
  test('matches the Lean model', () => {
    for (const { domain, domainSeparator, name, types } of all) {
      if (domainSeparator === null) continue
      expect(
        TypedData.hashDomain({ domain: revive(domain), types }),
        name,
      ).toBe(hash(domainSeparator))
    }
  })
})

describe('getSignPayload', () => {
  test('matches the Lean model', () => {
    for (const {
      domain,
      message,
      name,
      primaryType,
      signPayload,
      types,
    } of all) {
      const value = {
        domain: revive(domain),
        message: revive(message),
        primaryType,
        types,
      } as never
      if (signPayload === null) {
        expect(() => TypedData.getSignPayload(value), name).toThrow()
        continue
      }
      expect(TypedData.getSignPayload(value), name).toBe(hash(signPayload))
    }
  })

  test("matches EIP-712's Example.js", () => {
    const [mail] = all
    expect(
      TypedData.hashType({ primaryType: 'Mail', types: mail!.types }),
    ).toBe('0xa0cedeb2dc280ba39b857546d74f5549c3a1d7bdc2dd96bf881f76108e23dac2')
    expect(hash(mail!.hashStruct!)).toBe(
      '0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e',
    )
    expect(hash(mail!.domainSeparator!)).toBe(
      '0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f',
    )
    expect(hash(mail!.signPayload!)).toBe(
      '0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2',
    )
  })

  test('rejects messages the model rejects', () => {
    expect(all.filter((v) => v.signPayload === null).map((v) => v.name))
      .toMatchInlineSnapshot(`
      [
        "missing struct member",
        "missing atomic member",
        "integer out of range",
        "fixed array of the wrong length",
      ]
    `)
  })

  test('behavior: a missing string member hashes as the empty string', () => {
    // EIP-712 does not define missing members; Ox encodes `undefined` as "".
    const { domain, types } = all[0]!
    const value = (contents: string | undefined) =>
      TypedData.getSignPayload({
        domain: revive(domain),
        message: {
          ...(contents === undefined ? {} : { contents }),
          from: {
            name: 'Cow',
            wallet: '0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
          },
        },
        primaryType: 'Mail',
        types,
      } as never)
    expect(value(undefined)).toBe(value(''))
  })
})
