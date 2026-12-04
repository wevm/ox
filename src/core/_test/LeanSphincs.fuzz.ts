import { fc, test } from '@fast-check/vitest'
import { Bytes, LeanSphincs } from 'ox'
import { describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'

const parameters = LeanSphincs.parameters({
  keptHeight: 8,
  lifetime: 24,
  shape: 'pruned',
})
const privateKey = Bytes.from(new Uint8Array(32).fill(7))
const payload = Bytes.from(new Uint8Array(32).fill(1))
const publicKey = LeanSphincs.getPublicKey({
  as: 'Bytes',
  parameters,
  privateKey,
})
const signature = LeanSphincs.sign({
  as: 'Bytes',
  parameters,
  payload,
  privateKey,
})

function flip(bytes: Bytes.Bytes, bit: number) {
  const copy = bytes.slice()
  copy[(bit >> 3) % copy.length]! ^= 1 << (bit & 7)
  return copy
}

describe('LeanSphincs.parameters', () => {
  test.prop(
    {
      code: fc.constantFrom('compact', 'signer', undefined),
      keptHeight: fc.option(fc.integer({ max: 40, min: -2 }), {
        nil: undefined,
      }),
      lifetime: fc.constantFrom(24, 26, 28, 30, 32),
      shape: fc.constantFrom('layered', 'pruned'),
    },
    { numRuns },
  )(
    'returns a proven configuration or throws InvalidParametersError',
    (options) => {
      const result = (() => {
        try {
          return LeanSphincs.parameters(
            options as LeanSphincs.parameters.Options,
          )
        } catch (error) {
          expect(error).toBeInstanceOf(LeanSphincs.InvalidParametersError)
          return undefined
        }
      })()
      if (!result) return
      expect(result.lifetime).toBe(options.lifetime)
      expect(result.layerHeights.reduce((a, b) => a + b, 0)).toBe(result.height)
      expect(result.keptHeight).toBeLessThanOrEqual(result.height)
      if (options.shape === 'pruned')
        expect(result.keptHeight).toBe(options.keptHeight)
    },
  )
})

describe('LeanSphincs.verify', () => {
  test.prop(
    {
      payload: fc.uint8Array({ maxLength: 40 }),
      publicKey: fc.uint8Array({ maxLength: 40 }),
      signature: fc.oneof(
        fc.uint8Array({ maxLength: 64 }),
        fc.uint8Array({
          maxLength: parameters.signatureSize,
          minLength: parameters.signatureSize,
        }),
      ),
    },
    { numRuns },
  )('rejects arbitrary bytes without throwing', (options) => {
    expect(LeanSphincs.verify({ ...options, parameters })).toBe(false)
  })

  test.prop(
    {
      bit: fc.nat(),
      target: fc.constantFrom('payload', 'publicKey', 'signature'),
    },
    { numRuns },
  )('rejects a signature with any one bit flipped', ({ bit, target }) => {
    const options = { parameters, payload, publicKey, signature }
    expect(
      LeanSphincs.verify({ ...options, [target]: flip(options[target], bit) }),
    ).toBe(false)
  })
})
