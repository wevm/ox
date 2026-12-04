import { Engine, LeanSphincs as CoreLeanSphincs } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as LeanSphincs from '../LeanSphincs.js'

/** The TypeScript default takes seconds per key; a loaded CI runner needs more. */
const timeout = 60_000

const seed = new Uint8Array(32).fill(0x5a)
const payload = new Uint8Array(32).fill(0xa5)

describe('engine', () => {
  test('behavior: exposes every primitive', async () => {
    const engine = await LeanSphincs.engine()

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "getPublicKey",
        "sign",
        "verify",
      ]
    `)
  })

  test(
    'behavior: matches the TypeScript implementation',
    async () => {
      const engine = await LeanSphincs.engine()
      const publicKey = engine.getPublicKey(seed)
      const signature = engine.sign(payload, seed)

      expect(publicKey).toEqual(
        CoreLeanSphincs.getPublicKey({ as: 'Bytes', privateKey: seed }),
      )
      expect(signature).toEqual(
        CoreLeanSphincs.sign({ as: 'Bytes', payload, privateKey: seed }),
      )
      expect(engine.verify(signature, payload, publicKey)).toBe(true)
      expect(CoreLeanSphincs.verify({ payload, publicKey, signature })).toBe(
        true,
      )
    },
    timeout,
  )

  test('behavior: rejects corrupted, truncated and misdirected signatures', async () => {
    const engine = await LeanSphincs.engine()
    const publicKey = engine.getPublicKey(seed)
    const signature = engine.sign(payload, seed)

    // The randomizer, a FORS secret and path node, then each layer's
    // counter and first chain value, and the last top path node.
    for (const offset of [
      0, 16, 32, 4_240, 4_244, 5_396, 5_400, 6_552, 6_556, 7_739,
    ]) {
      const bad = signature.slice()
      bad[offset]! ^= 1
      expect(engine.verify(bad, payload, publicKey)).toBe(false)
    }
    expect(engine.verify(signature.slice(1), payload, publicKey)).toBe(false)
    expect(engine.verify(signature, payload.slice(1), publicKey)).toBe(false)
    expect(engine.verify(signature, payload, publicKey.slice(1))).toBe(false)
    expect(
      engine.verify(signature, payload, engine.getPublicKey(payload)),
    ).toBe(false)
  })

  test('behavior: installs into the Engine registry', async () => {
    await Engine.install({ LeanSphincs: LeanSphincs.engine() })
    try {
      expect(Object.keys(Engine.get().LeanSphincs ?? {}).sort())
        .toMatchInlineSnapshot(`
        [
          "getPublicKey",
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
  })

  test('error: rejects malformed inputs', async () => {
    const engine = await LeanSphincs.engine()

    expect(() =>
      engine.getPublicKey(new Uint8Array(31)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS private key must be 32 bytes, got 31]`,
    )
    expect(() =>
      engine.sign(payload, new Uint8Array(33)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS private key must be 32 bytes, got 33]`,
    )
    expect(() =>
      engine.sign(new Uint8Array(0), seed),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS payload must be 32 bytes, got 0]`,
    )
  })
})
