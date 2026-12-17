import * as fs from 'node:fs'
import * as path from 'node:path'
import { Hash, Secp256k1, TransactionEnvelope } from 'ox'
import { describe, expect, test } from 'vp/test'

const fixtures = JSON.parse(
  fs.readFileSync(
    path.join(
      import.meta.dirname,
      '../../../test/vectors/transaction-tests/transaction-tests.json',
    ),
    'utf8',
  ),
) as unknown

/**
 * `ethereum/tests` `TransactionTests`, checked against the latest fork in the
 * fixtures (Prague). See `test/vectors/transaction-tests/README.md`.
 *
 * A valid fixture must deserialize, re-serialize byte for byte, hash to the
 * expected hash, and recover the expected sender. An invalid fixture must be
 * rejected by `deserialize` or fail sender recovery, unless its exception is a
 * state-transition rule rather than an encoding rule (below), or it is one of
 * the named high-`s` fixtures: EIP-2's low-`s` rule is a transaction validity
 * rule that `deserialize` and `Secp256k1.recoverAddress` do not apply.
 */

type Result = { exception: string } | { hash: string; sender: string }
type Fixture = {
  file: string
  name: string
  result: Record<string, Result>
  txbytes: `0x${string}`
}

const fork = 'Prague'
const all = (fixtures as { tests: readonly Fixture[] }).tests

/**
 * Exceptions that depend on the chain or on transaction validation, not on the
 * encoding: gas and init-code limits, the EIP-2681 nonce limit, and the chain
 * ID (the fixtures run on chain 1, so a well-formed EIP-155 `v` for another
 * chain is invalid there).
 */
const stateRules = new Set([
  'TransactionException.GASLIMIT_OVERFLOW',
  'TransactionException.GASLIMIT_PRICE_PRODUCT_OVERFLOW',
  'TransactionException.INITCODE_SIZE_EXCEEDED',
  'TransactionException.INTRINSIC_GAS_TOO_LOW',
  'TransactionException.INTRINSIC_NO_FLOOR_GAS',
  'TransactionException.INVALID_CHAINID',
  'TransactionException.NONCE_OVERFLOW',
  'TransactionException.NONCE_TOO_BIG',
])

/** High-`s` signatures (EIP-2), which recover to an address. */
const highS = new Set([
  'ttRSValue/TransactionWithSvalueHigh.json',
  'ttRSValue/TransactionWithSvalueLargerThan_c_secp256k1n_x05.json',
])

function recover(serialized: `0x${string}`) {
  const envelope = TransactionEnvelope.deserialize(serialized) as never
  return {
    envelope,
    sender: Secp256k1.recoverAddress({
      payload: TransactionEnvelope.getSignPayload(envelope),
      signature: envelope,
    }),
  }
}

function outcome(serialized: `0x${string}`) {
  try {
    TransactionEnvelope.deserialize(serialized)
  } catch {
    return 'rejected'
  }
  try {
    recover(serialized)
  } catch {
    return 'unrecoverable'
  }
  return 'accepted'
}

const valid = all.filter((f) => 'hash' in f.result[fork]!)
const invalid = all.filter((f) => 'exception' in f.result[fork]!)

describe('deserialize', () => {
  test(`reads all ${valid.length} valid fixtures`, () => {
    expect(valid.length).toBe(49)
    for (const fixture of valid) {
      const expected = fixture.result[fork] as { hash: string; sender: string }
      const { envelope, sender } = recover(fixture.txbytes)
      expect(TransactionEnvelope.serialize(envelope), fixture.file).toBe(
        fixture.txbytes,
      )
      expect(TransactionEnvelope.hash(envelope), fixture.file).toBe(
        expected.hash,
      )
      expect(Hash.keccak256(fixture.txbytes), fixture.file).toBe(expected.hash)
      expect(sender.toLowerCase(), fixture.file).toBe(expected.sender)
    }
  })

  test(`rejects the ${invalid.length} invalid fixtures that break an encoding or signature rule`, () => {
    const counts = { accepted: 0, rejected: 0, stateRule: 0, unrecoverable: 0 }
    const accepted: string[] = []
    for (const fixture of invalid) {
      const { exception } = fixture.result[fork] as { exception: string }
      if (stateRules.has(exception)) {
        counts.stateRule++
        continue
      }
      const result = outcome(fixture.txbytes)
      counts[result]++
      if (result === 'accepted') accepted.push(fixture.file)
    }
    expect(accepted.sort()).toEqual([...highS].sort())
    expect(counts).toMatchInlineSnapshot(`
      {
        "accepted": 2,
        "rejected": 89,
        "stateRule": 57,
        "unrecoverable": 13,
      }
    `)
  })

  test('re-serializes every accepted fixture byte for byte, except a zero signature', () => {
    // A legacy transaction with `v`, `r` and `s` all empty reads as an
    // unsigned envelope, which serializes without the three empty fields.
    const zeroSignature = new Set([
      'ttSignature/EmptyTransaction.json',
      'ttSignature/ZeroSigTransaction.json',
    ])
    for (const fixture of all) {
      if (outcome(fixture.txbytes) === 'rejected') continue
      if (zeroSignature.has(fixture.file)) continue
      expect(
        TransactionEnvelope.serialize(
          TransactionEnvelope.deserialize(fixture.txbytes) as never,
        ),
        fixture.file,
      ).toBe(fixture.txbytes)
    }
  })
})
