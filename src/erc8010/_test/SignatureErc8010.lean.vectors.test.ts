import { readFileSync } from 'node:fs'
import { Address, Errors, type Hex } from 'ox'
import { SignatureErc8010 } from 'ox/erc8010'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/erc8010.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the Lean model in `proofs/lean/OxProofs/Erc8010*.lean`.
 * `validate` is ERC-8010's detection rule (ends with `MAGIC`) and `unwrap` is
 * the model of Ox's `unwrap`: the verifier's parse of
 * `signature ‖ context ‖ context.length ‖ MAGIC` with Ox's context types. Numbers
 * are decimal strings.
 */

type Unwrapped = {
  authorization: {
    address: Hex.Hex
    chainId: string
    nonce: string
    r: Hex.Hex
    s: Hex.Hex
    yParity: string
  }
  data: Hex.Hex
  signature: Hex.Hex
  to: Hex.Hex
}
type Vector = {
  input: Hex.Hex
  name: string
  parts?: Unwrapped | undefined
  unwrap: Unwrapped | null
  validate: boolean
}

const all = vectors as readonly Vector[]

/** The `SignatureErc8010.Unwrapped` for a vector's parts, as Ox returns it. */
function toOx({ authorization, data, signature, to }: Unwrapped) {
  return {
    authorization: {
      address: Address.checksum(authorization.address),
      chainId: Number(authorization.chainId),
      nonce: BigInt(authorization.nonce),
      r: authorization.r,
      s: authorization.s,
      yParity: Number(authorization.yParity),
    },
    signature,
    // Ox omits `data` and `to` when there is no init data.
    ...(data !== '0x' ? { data, to: Address.checksum(to) } : {}),
  }
}

describe('wrap', () => {
  test('matches the Lean model', () => {
    const cases = all.filter((v) => v.parts)
    expect(cases.length).toBeGreaterThan(0)
    for (const { input, name, parts } of cases)
      expect(
        SignatureErc8010.wrap({
          ...toOx(parts!),
          data: parts!.data,
          to: parts!.to,
        }),
        name,
      ).toBe(input)
  })
})

describe('validate', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, name, validate } of all)
      expect(SignatureErc8010.validate(input), name).toBe(validate)
  })
})

describe('unwrap', () => {
  test(`matches the Lean model on ${all.length} inputs`, () => {
    for (const { input, name, unwrap } of all) {
      if (unwrap === null) {
        expect(() => SignatureErc8010.unwrap(input), name).toThrow(
          Errors.BaseError,
        )
        continue
      }
      expect(SignatureErc8010.unwrap(input), name).toEqual(toOx(unwrap))
    }
  })
})
