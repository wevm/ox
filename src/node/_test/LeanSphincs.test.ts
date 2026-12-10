import * as childProcess from 'node:child_process'
import * as url from 'node:url'
import { LeanSphincs as Core } from 'ox'
import { describe, expect, test } from 'vitest'
import * as internal from '../../core/internal/leanSphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

const root = url.fileURLToPath(new URL('../../../', import.meta.url))
childProcess.execFileSync(
  process.execPath,
  ['wasm/native/leansphincs/build.ts'],
  {
    cwd: root,
  },
)
// Relative to the working directory, the repository root.
const path = 'wasm/native/leansphincs/build/leansphincs.node'

const seed = new Uint8Array(32).fill(0x5a)
const payload = new Uint8Array(36).fill(0xa5)

describe('engine', () => {
  test('behavior: exposes every primitive', async () => {
    const engine = await LeanSphincs.engine({ path })

    expect(Object.keys(engine).sort()).toMatchInlineSnapshot(`
      [
        "getSigningKey",
        "sign",
        "verify",
      ]
    `)
  })

  test('behavior: matches the TypeScript implementation', async () => {
    const engine = await LeanSphincs.engine({ path })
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
      signature[5_645]! ^= 1
      expect(engine.verify(signature, payload, publicKey)).toBe(false)
      expect(engine.verify(signature.subarray(1), payload, publicKey)).toBe(
        false,
      )
    }
  })

  test('error: rejects malformed inputs', async () => {
    const engine = await LeanSphincs.engine({ path })
    const signingKey = engine.getSigningKey(seed, { b: 0 })

    expect(() =>
      engine.getSigningKey(new Uint8Array(31), { b: 10 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS private key must be 32 bytes]`,
    )
    expect(() =>
      engine.getSigningKey(seed, { b: 19 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS b must be from 0 to 18]`,
    )
    expect(() =>
      engine.sign(payload, signingKey.subarray(1)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS signing key is malformed]`,
    )
    expect(() =>
      engine.sign(new Uint8Array(0), signingKey),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS payload must be 36 bytes]`,
    )
  })
})

describe('install', () => {
  test('behavior: routes LeanSphincs through the binding until uninstall', async () => {
    await LeanSphincs.install({ path })
    try {
      expect(internal.overrides.LeanSphincs).toBeDefined()
      const { privateKey, publicKey } = Core.createKeyPair()
      const signature = Core.sign({ payload, privateKey })
      expect(Core.verify({ payload, publicKey, signature })).toBe(true)
    } finally {
      LeanSphincs.uninstall()
    }
    expect(internal.overrides.LeanSphincs).toBeUndefined()
  })
})
