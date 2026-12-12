import { fc, test } from '@fast-check/vitest'
import { LeanSphincs as WasmLeanSphincs } from 'ox/wasm'
import { beforeAll, describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'
import * as internal from '../../core/internal/leanSphincs.js'

const seed = new Uint8Array(32).fill(0x33)
const payload = new Uint8Array(36).fill(0x44)
let engine: WasmLeanSphincs.engine.ReturnType
let publicKey: Uint8Array
let signature: Uint8Array

function publicKeyOf(signingKey: Uint8Array) {
  return new Uint8Array([
    ...signingKey.subarray(32, 50),
    ...signingKey.subarray(82, 100),
  ])
}

beforeAll(async () => {
  engine = await WasmLeanSphincs.engine()
  const signingKey = engine.getSigningKey(seed, { b: 10 })
  publicKey = publicKeyOf(signingKey)
  signature = engine.sign(payload, signingKey)
})

/**
 * The TypeScript implementation is the oracle here, and the vectors of the
 * compiled `Scheme/Spec.lean` in `LeanSphincs.lean.vectors.test.ts` pin both
 * to the specification. Small kept trees (`b` up to 6) keep key generation
 * fast and exercise the surrogates.
 */
describe('LeanSphincs', () => {
  test.prop(
    {
      b: fc.integer({ max: 6, min: 0 }),
      payload: fc.uint8Array({ maxLength: 36, minLength: 36 }),
      seed: fc.uint8Array({ maxLength: 32, minLength: 32 }),
    },
    // A TypeScript signature costs about half a second.
    { numRuns: Math.min(numRuns, 20) },
  )('the C computes the keys and signatures of the TypeScript', (options) => {
    const { b, payload: message, seed: key } = options
    const signingKey = engine.getSigningKey(key, { b })
    expect(signingKey).toEqual(internal.getSigningKey(key, { b }))
    const signed = engine.sign(message, signingKey)
    expect(signed).toEqual(internal.sign(message, signingKey))
    expect(engine.verify(signed, message, publicKeyOf(signingKey))).toBe(true)
  })

  test.prop(
    {
      edits: fc.array(
        fc.record({
          offset: fc.nat({ max: 5_645 }),
          value: fc.integer({ max: 255, min: 1 }),
        }),
        { maxLength: 4, minLength: 0 },
      ),
      payloadBit: fc.option(fc.nat({ max: 287 })),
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
        internal.verify(edited, message, publicKey),
      )
    },
  )
})
