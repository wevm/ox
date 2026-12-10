import { fc, test } from '@fast-check/vitest'
import { Bytes, LeanSphincs } from 'ox'
import { describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'

const privateKey = Bytes.from(new Uint8Array(32).fill(7))
const payload = Bytes.from(new Uint8Array(36).fill(1))
const signingKey = LeanSphincs.getSigningKey({ as: 'Bytes', privateKey })
const publicKey = LeanSphincs.getPublicKey({ as: 'Bytes', privateKey })
const signature = LeanSphincs.sign({ as: 'Bytes', payload, signingKey })

function flip(bytes: Bytes.Bytes, bit: number) {
  const copy = bytes.slice()
  copy[(bit >> 3) % copy.length]! ^= 1 << (bit & 7)
  return copy
}

describe('LeanSphincs.verify', () => {
  test.prop(
    {
      payload: fc.uint8Array({ maxLength: 40 }),
      publicKey: fc.uint8Array({ maxLength: 40 }),
      signature: fc.oneof(
        fc.uint8Array({ maxLength: 64 }),
        fc.uint8Array({
          maxLength: LeanSphincs.signatureSize,
          minLength: LeanSphincs.signatureSize,
        }),
      ),
    },
    { numRuns },
  )('rejects arbitrary bytes without throwing', (options) => {
    expect(LeanSphincs.verify(options)).toBe(false)
  })

  test.prop(
    {
      bit: fc.nat(),
      target: fc.constantFrom('payload', 'publicKey', 'signature'),
    },
    { numRuns },
  )('rejects a signature with any one bit flipped', ({ bit, target }) => {
    const options = { payload, publicKey, signature }
    expect(
      LeanSphincs.verify({ ...options, [target]: flip(options[target], bit) }),
    ).toBe(false)
  })
})
