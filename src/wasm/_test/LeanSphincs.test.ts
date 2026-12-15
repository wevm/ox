import { Engine } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as internal from '../../core/internal/leanSphincs.js'
import * as leansphincs from '../internal/leansphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

/** The TypeScript default takes seconds per key; a loaded CI runner needs more. */
const timeout = 60_000

const seed = new Uint8Array(32).fill(0x5a)
const payload = new Uint8Array(36).fill(0xa5)

describe('engine', () => {
  test('behavior: exposes every primitive', async () => {
    const engine = await LeanSphincs.engine()

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "getSigningKey",
        "sign",
        "verify",
      ]
    `)
  })

  test(
    'behavior: matches the TypeScript implementation',
    async () => {
      const engine = await LeanSphincs.engine()
      for (const b of [0, 1, 3, 10]) {
        const signingKey = engine.getSigningKey(seed, { b })
        expect(signingKey).toEqual(internal.getSigningKey(seed, { b }))
        const signature = engine.sign(payload, signingKey)
        expect(signature).toEqual(internal.sign(payload, signingKey))
        const publicKey = new Uint8Array([
          ...signingKey.subarray(32, 50),
          ...signingKey.subarray(82, 100),
        ])
        expect(engine.verify(signature, payload, publicKey)).toBe(true)
        expect(internal.verify(signature, payload, publicKey)).toBe(true)
      }
    },
    timeout,
  )

  test('behavior: rejects corrupted, truncated and misdirected signatures', async () => {
    const engine = await LeanSphincs.engine()
    const signingKey = engine.getSigningKey(seed, { b: 10 })
    const publicKey = new Uint8Array([
      ...signingKey.subarray(32, 50),
      ...signingKey.subarray(82, 100),
    ])
    const signature = engine.sign(payload, signingKey)

    // The randomizer, a FORS secret and path node, then each layer's
    // counter and first chain value, a kept sibling and the last surrogate.
    for (const offset of [
      0, 18, 36, 3_186, 3_190, 3_928, 3_932, 4_670, 4_674, 5_322, 5_645,
    ]) {
      const bad = signature.slice()
      bad[offset]! ^= 1
      expect(engine.verify(bad, payload, publicKey)).toBe(false)
    }
    expect(engine.verify(signature.slice(1), payload, publicKey)).toBe(false)
    expect(engine.verify(signature, payload.slice(1), publicKey)).toBe(false)
    expect(engine.verify(signature, payload, publicKey.slice(1))).toBe(false)
  })

  test('behavior: leaves no chain input on the stack after signing', async () => {
    const engine = await LeanSphincs.engine()
    const module = await leansphincs.load()
    const signingKey = engine.getSigningKey(seed, { b: 10 })
    engine.sign(payload, signingKey)

    // Every chain step hashes P ‖ adrs(layer, tree, CHAIN, ...) ‖ x, and x is
    // secret below the step a signature discloses. Stack frames live below
    // `heapBase`, which `zero` does not clear.
    const P = signingKey.subarray(32, 50)
    const stack = module.view().subarray(0, module.heapBase)
    const chainInputs: number[] = []
    for (let i = stack.indexOf(P[0]!); i >= 0; i = stack.indexOf(P[0]!, i + 1))
      if (
        P.every((byte, j) => stack[i + j] === byte) &&
        stack[i + 18]! <= 2 &&
        stack[i + 27] === 0
      )
        chainInputs.push(i)
    expect(chainInputs).toMatchInlineSnapshot(`[]`)
  })

  test(
    'behavior: installs into the Engine registry',
    async () => {
      await Engine.install({ LeanSphincs: LeanSphincs.engine() })
      try {
        expect(Object.keys(Engine.get().LeanSphincs ?? {}).sort())
          .toMatchInlineSnapshot(`
          [
            "getSigningKey",
            "sign",
            "verify",
          ]
        `)
        const { privateKey, publicKey } = LeanSphincs.createKeyPair()
        const signature = LeanSphincs.sign({ payload, privateKey })
        expect(LeanSphincs.verify({ payload, publicKey, signature })).toBe(true)
      } finally {
        Engine.reset('LeanSphincs')
      }
    },
    timeout,
  )

  test('error: rejects malformed inputs', async () => {
    const engine = await LeanSphincs.engine()
    const signingKey = engine.getSigningKey(seed, { b: 0 })

    expect(() =>
      engine.getSigningKey(new Uint8Array(31), { b: 10 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS private key must be 32 bytes, got 31]`,
    )
    expect(() =>
      engine.getSigningKey(seed, { b: 19 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS b must be from 0 to 18, got 19]`,
    )
    expect(() =>
      engine.sign(payload, signingKey.subarray(1)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS signing key is malformed]`,
    )
    expect(() =>
      engine.sign(new Uint8Array(0), signingKey),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS payload must be 36 bytes, got 0]`,
    )
  })

  test('error: rejects a signing key whose profile changes during the call', async () => {
    const engine = await LeanSphincs.engine()
    const signingKey = engine.getSigningKey(seed, { b: 10 })
    const { length } = signingKey
    // Reading the length raises the profile byte to 18, whose kept tree is
    // about 9.4 MB, past the end of this 37,091-byte key.
    Object.defineProperty(signingKey, 'length', {
      get() {
        signingKey[100] = 18
        return length
      },
    })

    expect(() =>
      engine.sign(payload, signingKey),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS signing key is malformed]`,
    )
  })
})
