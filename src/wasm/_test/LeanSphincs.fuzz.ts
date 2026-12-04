import { fc, test } from '@fast-check/vitest'
import { LeanSphincs as CoreLeanSphincs } from 'ox'
import { LeanSphincs as WasmLeanSphincs } from 'ox/wasm'
import { beforeAll, describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'

const seed = new Uint8Array(32).fill(0x33)
const payload = new Uint8Array(32).fill(0x44)
let engine: WasmLeanSphincs.engine.ReturnType
let publicKey: Uint8Array
let signature: Uint8Array

beforeAll(async () => {
  engine = await WasmLeanSphincs.engine()
  publicKey = engine.getPublicKey(seed)
  signature = engine.sign(payload, seed)
})

/**
 * The TypeScript implementation is the oracle here, and the Lean vectors in
 * `LeanSphincs.lean.vectors.test.ts` pin both to EthLib's specification.
 *
 * Accepting a signature checks every hash on the path from the FORS leaves to
 * `PK.root`. So the TypeScript verifier accepting what the C signed, under the
 * key the C derived, checks the C's key generation and signing for that seed
 * and payload.
 */
describe('LeanSphincs', () => {
  test.prop(
    {
      payload: fc.uint8Array({ maxLength: 32, minLength: 32 }),
      seed: fc.uint8Array({ maxLength: 32, minLength: 32 }),
    },
    // A key and a signature cost about half a second.
    { numRuns: Math.min(numRuns, 20) },
  )('the TypeScript verifier accepts what the C signs', (options) => {
    const { payload: message, seed: key } = options
    const derived = engine.getPublicKey(key)
    const signed = engine.sign(message, key)
    expect(
      CoreLeanSphincs.verify({
        payload: message,
        publicKey: derived,
        signature: signed,
      }),
    ).toBe(true)
    expect(engine.verify(signed, message, derived)).toBe(true)
  })

  test.prop(
    {
      edits: fc.array(
        fc.record({
          offset: fc.nat({ max: 7_739 }),
          value: fc.integer({ max: 255, min: 1 }),
        }),
        { maxLength: 4, minLength: 0 },
      ),
      payloadBit: fc.option(fc.nat({ max: 255 })),
    },
    { numRuns },
  )(
    'the C and TypeScript verifiers agree on edited signatures',
    ({ edits, payloadBit }) => {
      const edited = signature.slice()
      for (const { offset, value } of edits) edited[offset]! ^= value
      const message = payload.slice()
      if (payloadBit !== null)
        message[payloadBit >> 3]! ^= 1 << (payloadBit & 7)
      expect(engine.verify(edited, message, publicKey)).toBe(
        CoreLeanSphincs.verify({
          payload: message,
          publicKey,
          signature: edited,
        }),
      )
    },
  )
})
