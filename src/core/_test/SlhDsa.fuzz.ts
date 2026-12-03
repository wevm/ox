import { fc, test } from '@fast-check/vitest'
import * as noble from '@noble/post-quantum/slh-dsa.js'
import { Bytes, SlhDsa } from 'ox'
import { describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'

/**
 * Differential fuzzing of `SlhDsa` against `@noble/post-quantum`'s
 * independent SLH-DSA, in process. Only the fast (`f`) sets run here: a small
 * set's signature costs seconds. `scripts/differential/slhDsa.ts` compares all
 * twelve sets with rust-pq, whose implementation is proven against FIPS 205.
 */

const references = {
  'SHA2-128f': noble.slh_dsa_sha2_128f,
  'SHA2-192f': noble.slh_dsa_sha2_192f,
  'SHA2-256f': noble.slh_dsa_sha2_256f,
  'SHAKE-128f': noble.slh_dsa_shake_128f,
  'SHAKE-192f': noble.slh_dsa_shake_192f,
  'SHAKE-256f': noble.slh_dsa_shake_256f,
} as const
type Fast = keyof typeof references
const fast = Object.keys(references) as Fast[]
const size = (parameterSet: Fast) => Number(parameterSet.slice(-4, -1)) / 8

const arbitraryCase = fc.constantFrom(...fast).chain((parameterSet) =>
  fc.record({
    context: fc.uint8Array({ maxLength: 255 }),
    parameterSet: fc.constant(parameterSet),
    payload: fc.uint8Array({ maxLength: 300 }),
    random: fc.option(
      fc.uint8Array({
        maxLength: size(parameterSet),
        minLength: size(parameterSet),
      }),
      { nil: undefined },
    ),
    seed: fc.uint8Array({
      maxLength: 3 * size(parameterSet),
      minLength: 3 * size(parameterSet),
    }),
  }),
)

describe('SlhDsa differential', () => {
  test.prop({ input: arbitraryCase }, { numRuns: Math.min(numRuns, 12) })(
    'keys, signatures and verdicts match noble',
    ({ input }) => {
      const { context, parameterSet, payload, random, seed } = input
      const reference = references[parameterSet]
      const keys = reference.keygen(seed)
      const privateKey = SlhDsa.fromSeed(seed, { as: 'Bytes', parameterSet })
      expect(privateKey).toEqual(keys.secretKey)
      expect(SlhDsa.getPublicKey({ as: 'Bytes', privateKey })).toEqual(
        keys.publicKey,
      )

      const signature = SlhDsa.sign({
        as: 'Bytes',
        context,
        extraEntropy: random ?? false,
        parameterSet,
        payload,
        privateKey,
      })
      expect(signature).toEqual(
        reference.sign(payload, keys.secretKey, {
          context,
          extraEntropy: random ?? false,
        }),
      )
      expect(
        SlhDsa.verify({
          context,
          parameterSet,
          payload,
          publicKey: keys.publicKey,
          signature,
        }),
      ).toBe(true)
    },
  )

  const signed = fast.map((parameterSet) => {
    const privateKey = SlhDsa.fromSeed(
      new Uint8Array(3 * size(parameterSet)).fill(7),
      { as: 'Bytes', parameterSet },
    )
    return {
      parameterSet,
      publicKey: SlhDsa.getPublicKey({ as: 'Bytes', privateKey }),
      signature: SlhDsa.sign({
        as: 'Bytes',
        parameterSet,
        payload: new Uint8Array(),
        privateKey,
      }),
    }
  })

  test.prop(
    {
      index: fc.nat({ max: signed.length - 1 }),
      // Byte positions and values to overwrite, then bytes to drop or append.
      edits: fc.array(fc.tuple(fc.nat(), fc.integer({ max: 255, min: 0 })), {
        maxLength: 3,
      }),
      resize: fc.integer({ max: 2, min: -2 }),
    },
    { numRuns: Math.min(numRuns, 200) },
  )(
    'verdicts on modified signatures match noble',
    ({ edits, index, resize }) => {
      const { parameterSet, publicKey, signature } = signed[index]!
      const modified = (() => {
        const copy = signature.slice()
        for (const [position, value] of edits)
          copy[position % copy.length] = value
        if (resize < 0) return copy.subarray(0, copy.length + resize)
        return Bytes.concat(copy, new Uint8Array(resize))
      })()
      expect(
        SlhDsa.verify({
          parameterSet,
          payload: new Uint8Array(),
          publicKey,
          signature: modified,
        }),
      ).toBe(
        // noble throws on a signature of the wrong length, where FIPS 205 and
        // Ox return `false`.
        (() => {
          try {
            return references[parameterSet].verify(
              modified,
              new Uint8Array(),
              publicKey,
            )
          } catch {
            return false
          }
        })(),
      )
    },
  )
})
