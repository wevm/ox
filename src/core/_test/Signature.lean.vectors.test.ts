import * as fs from 'node:fs'
import * as path from 'node:path'
import { Bytes, Hex, Rlp, Signature } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, '../../../test/vectors/lean/signature.json'),
    'utf8',
  ),
) as unknown

/**
 * Vectors from the Lean models in `proofs/lean/OxProofs/Signature.lean`.
 * `oxValid` is the model of `Signature.assert` (`OxAssert`), `eip2` the
 * EIP-2 / `recover_sender` validity of `r`, `s` and `yParity`. `hex`,
 * `recovered`, `compact` and `tuple` are the byte layouts the model proves
 * round-trip.
 */

type Vector = {
  compact?: Hex.Hex
  eip2?: boolean
  hex?: Hex.Hex
  kind: 'fromHex' | 'fromRecoveredBytes' | 'signature'
  name: string
  oxValid?: boolean
  r?: string
  recovered?: Hex.Hex
  s?: string
  tuple?: Hex.Hex
  yParity?: string
}

const all = vectors as readonly Vector[]
const signatures = all.filter((v) => v.kind === 'signature')

function build(vector: Vector) {
  return {
    r: Hex.fromNumber(BigInt(vector.r!)),
    s: Hex.fromNumber(BigInt(vector.s!)),
    ...(vector.yParity === undefined
      ? {}
      : { yParity: Number(vector.yParity) }),
  } as Signature.Signature<boolean>
}

function padded(vector: Vector) {
  return {
    r: Hex.fromNumber(BigInt(vector.r!), { size: 32 }),
    s: Hex.fromNumber(BigInt(vector.s!), { size: 32 }),
    ...(vector.yParity === undefined
      ? {}
      : { yParity: Number(vector.yParity) }),
  }
}

describe('validate', () => {
  test(`matches the model of assert on ${signatures.length} signatures`, () => {
    for (const vector of signatures) {
      expect(Signature.validate(build(vector)), vector.name).toBe(
        vector.oxValid,
      )
      if (!vector.oxValid)
        expect(() => Signature.assert(build(vector)), vector.name).toThrow()
    }
  })

  test('accepts every signature EIP-2 accepts', () => {
    for (const vector of signatures.filter((v) => v.eip2))
      expect(vector.oxValid, vector.name).toBe(true)
  })
})

describe('toHex', () => {
  test('writes r || s || 27 + yParity', () => {
    for (const vector of signatures.filter((v) => v.hex)) {
      expect(Signature.toHex(build(vector)), vector.name).toBe(vector.hex)
      expect(Signature.fromHex(vector.hex!), vector.name).toEqual(
        padded(vector),
      )
    }
  })
})

describe('fromHex', () => {
  test('reads yParity from v, and rejects other sizes and v values', () => {
    for (const vector of all.filter((v) => v.kind === 'fromHex'))
      if (vector.yParity === undefined)
        expect(() => Signature.fromHex(vector.hex!), vector.name).toThrow()
      else
        expect(Signature.fromHex(vector.hex!).yParity, vector.name).toBe(
          Number(vector.yParity),
        )
  })
})

describe('toRecoveredBytes', () => {
  test('writes yParity || r || s', () => {
    for (const vector of signatures.filter((v) => v.recovered)) {
      const bytes = Signature.toRecoveredBytes(build(vector) as never)
      expect(Hex.fromBytes(bytes), vector.name).toBe(vector.recovered)
      expect(Signature.fromRecoveredBytes(bytes), vector.name).toEqual(
        padded(vector),
      )
    }
  })
})

describe('fromRecoveredBytes', () => {
  test('rejects a first byte other than 0 or 1', () => {
    for (const vector of all.filter((v) => v.kind === 'fromRecoveredBytes'))
      expect(
        () => Signature.fromRecoveredBytes(Bytes.fromHex(vector.hex!)),
        vector.name,
      ).toThrow()
  })
})

describe('toCompactBytes', () => {
  test('writes r || s', () => {
    for (const vector of signatures.filter((v) => v.compact)) {
      const bytes = Signature.toCompactBytes(build(vector))
      expect(Hex.fromBytes(bytes), vector.name).toBe(vector.compact)
      const { yParity: _, ...rs } = padded(vector)
      expect(Signature.fromCompactBytes(bytes), vector.name).toEqual(rs)
    }
  })
})

describe('toTuple', () => {
  test('writes [y_parity, r, s] as minimal integers', () => {
    for (const vector of signatures.filter((v) => v.tuple)) {
      const tuple = Signature.toTuple(build(vector) as never)
      expect(Rlp.fromHex(tuple), vector.name).toBe(vector.tuple)
      expect(
        Signature.fromTuple(Rlp.toHex(vector.tuple!) as never),
        vector.name,
      ).toEqual(padded(vector))
    }
  })
})
