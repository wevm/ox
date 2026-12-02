import * as fs from 'node:fs'
import * as path from 'node:path'
import { Authorization, Hash, Hex, Rlp } from 'ox'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  fs.readFileSync(
    path.join(
      import.meta.dirname,
      '../../../test/vectors/lean/authorization.json',
    ),
    'utf8',
  ),
) as unknown

/**
 * Vectors from the Lean spec in `proofs/lean/OxProofs/Tx`: `tuple` is the RLP
 * encoding of the EIP-7702 authorization tuple
 * `[chain_id, address, nonce, y_parity, r, s]`, and `signingPreimage` is
 * `0x05 || rlp([chain_id, address, nonce])`, the keccak input the authority
 * signs.
 */

type Vector = {
  authorization: {
    address: Hex.Hex
    chainId: string
    nonce: string
    r: string
    s: string
    yParity: string
  }
  name: string
  signingPreimage: Hex.Hex
  tuple: Hex.Hex
}

const all = vectors as readonly Vector[]

function build({ authorization: a }: Vector) {
  return Authorization.from({
    address: a.address,
    chainId: Number(a.chainId),
    nonce: BigInt(a.nonce),
    r: Hex.fromNumber(BigInt(a.r), { size: 32 }),
    s: Hex.fromNumber(BigInt(a.s), { size: 32 }),
    yParity: Number(a.yParity),
  })
}

describe('toTuple', () => {
  test(`writes the EIP-7702 tuple for ${all.length} authorizations`, () => {
    for (const vector of all)
      expect(
        Rlp.fromHex(Authorization.toTuple(build(vector))),
        vector.name,
      ).toBe(vector.tuple)
  })
})

describe('fromTuple', () => {
  test('reads the EIP-7702 tuple back', () => {
    for (const vector of all)
      expect(
        Authorization.fromTuple(Rlp.toHex(vector.tuple) as never),
        vector.name,
      ).toEqual(build(vector))
  })
})

describe('getSignPayload', () => {
  test('is keccak(0x05 || rlp([chain_id, address, nonce]))', () => {
    for (const vector of all)
      expect(Authorization.getSignPayload(build(vector)), vector.name).toBe(
        Hash.keccak256(vector.signingPreimage),
      )
  })
})
