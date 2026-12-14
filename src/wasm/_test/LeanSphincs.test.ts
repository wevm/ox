import { Engine } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as internal from '../../core/internal/leanSphincs.js'
import * as leansphincs from '../internal/leansphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

/** The TypeScript default takes seconds per key; a loaded CI runner needs more. */
const timeout = 60_000

const seed = new Uint8Array(32).fill(0x5a)
const payload = new Uint8Array(40).fill(0xa5)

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
          ...signingKey.subarray(32, 52),
          ...signingKey.subarray(84, 104),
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
      ...signingKey.subarray(32, 52),
      ...signingKey.subarray(84, 104),
    ])
    const signature = engine.sign(payload, signingKey)

    // The randomizer, a FORS secret and path node, then each layer's
    // counter and first chain value, a kept sibling and the last surrogate.
    for (const offset of [
      0, 20, 40, 3_760, 3_764, 4_664, 4_668, 5_568, 5_572, 6_372, 6_771,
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
    const P = signingKey.subarray(32, 52)
    const stack = module.view().subarray(0, module.heapBase)
    const chainInputs: number[] = []
    for (let i = stack.indexOf(P[0]!); i >= 0; i = stack.indexOf(P[0]!, i + 1))
      if (
        P.every((byte, j) => stack[i + j] === byte) &&
        stack[i + 20]! <= 2 &&
        stack[i + 29] === 0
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
      engine.getSigningKey(seed, { b: 21 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS b must be from 0 to 20, got 21]`,
    )
    expect(() =>
      engine.sign(payload, signingKey.subarray(1)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS signing key is malformed]`,
    )
    expect(() =>
      engine.sign(new Uint8Array(0), signingKey),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS payload must be 40 bytes, got 0]`,
    )
  })

  test('behavior: signs with an automated-size signing key', async () => {
    const engine = await LeanSphincs.engine()
    // Every randomizer lands in a kept tree of 2^20 leaves, so signing is fast
    // even though building a real automated key takes minutes.
    const signingKey = new Uint8Array(internal.signingKeySize(20))
    signingKey[104] = 20

    expect(engine.sign(payload, signingKey).length).toMatchInlineSnapshot(
      `6772`,
    )
  })

  test('error: rejects a signing key whose profile changes during the call', async () => {
    const engine = await LeanSphincs.engine()
    const signingKey = engine.getSigningKey(seed, { b: 10 })
    const { length } = signingKey
    // Reading the length raises the profile byte to 20, whose kept tree is
    // about 42 MB, past the end of this 41,245-byte key.
    Object.defineProperty(signingKey, 'length', {
      get() {
        signingKey[104] = 20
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
