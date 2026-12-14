import * as childProcess from 'node:child_process'
import * as url from 'node:url'
import * as workerThreads from 'node:worker_threads'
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
const payload = new Uint8Array(40).fill(0xa5)

/** Signing with a small kept tree searches long; a loaded CI runner needs more than the default. */
const timeout = 60_000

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

  test(
    'behavior: matches the TypeScript implementation',
    async () => {
      const engine = await LeanSphincs.engine({ path })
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
        signature[6_771]! ^= 1
        expect(engine.verify(signature, payload, publicKey)).toBe(false)
        expect(engine.verify(signature.subarray(1), payload, publicKey)).toBe(
          false,
        )
      }
    },
    timeout,
  )

  test('error: rejects malformed inputs', async () => {
    const engine = await LeanSphincs.engine({ path })
    const signingKey = engine.getSigningKey(seed, { b: 0 })

    expect(() =>
      engine.getSigningKey(new Uint8Array(31), { b: 10 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS private key must be 32 bytes]`,
    )
    expect(() =>
      engine.getSigningKey(seed, { b: 21 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS b must be from 0 to 20]`,
    )
    // `ToUint32` would read 10.5 and 2^32 + 10 as 10, and NaN and 2^32 as 0.
    expect(
      [
        10.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        -1,
        2 ** 32,
        2 ** 32 + 10,
      ].map((b) => {
        try {
          return engine.getSigningKey(seed, { b }).length
        } catch (error) {
          return (error as Error).message
        }
      }),
    ).toMatchInlineSnapshot(`
      [
        "leanSPHINCS b must be from 0 to 20",
        "leanSPHINCS b must be from 0 to 20",
        "leanSPHINCS b must be from 0 to 20",
        "leanSPHINCS b must be from 0 to 20",
        "leanSPHINCS b must be from 0 to 20",
        "leanSPHINCS b must be from 0 to 20",
      ]
    `)
    expect(() =>
      engine.sign(payload, signingKey.subarray(1)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS signing key is malformed]`,
    )
    expect(() =>
      engine.sign(new Uint8Array(0), signingKey),
    ).toThrowErrorMatchingInlineSnapshot(
      `[RangeError: leanSPHINCS payload must be 40 bytes]`,
    )
  })

  test('behavior: derives one key from a seed that another thread writes', async () => {
    const engine = await LeanSphincs.engine({ path })
    const shared = new Uint8Array(new SharedArrayBuffer(32))
    shared.set(seed)

    // Each key matches the key of the seed it stores, whichever that was.
    const consistent = await whileWriting(shared, 'bytes[0] ^= 1', () =>
      [0, 1, 2].map(() => {
        const signingKey = engine.getSigningKey(shared, { b: 10 })
        const again = engine.getSigningKey(signingKey.slice(0, 32), { b: 10 })
        return signingKey.every((byte, i) => byte === again[i])
      }),
    )
    expect(consistent).toMatchInlineSnapshot(`
      [
        true,
        true,
        true,
      ]
    `)
  })

  test('behavior: signs a payload that another thread writes', async () => {
    const engine = await LeanSphincs.engine({ path })
    const signingKey = engine.getSigningKey(seed, { b: 2 })
    const publicKey = publicKeyOf(signingKey)
    const shared = new Uint8Array(new SharedArrayBuffer(40))
    shared.set(payload)
    const flipped = payload.slice()
    flipped[0]! ^= 1

    // Each signature covers the payload as it was when signing began.
    const invalid = await whileWriting(shared, 'bytes[0] ^= 1', () =>
      Array.from({ length: 100 }, () => engine.sign(shared, signingKey)).filter(
        (signature) =>
          !engine.verify(signature, payload, publicKey) &&
          !engine.verify(signature, flipped, publicKey),
      ),
    )
    expect(invalid.length).toMatchInlineSnapshot(`0`)
  })

  test('behavior: signs with a key whose profile another thread writes', async () => {
    const engine = await LeanSphincs.engine({ path })
    const signingKey = engine.getSigningKey(seed, { b: 2 })
    const publicKey = publicKeyOf(signingKey)
    const shared = new Uint8Array(new SharedArrayBuffer(signingKey.length))
    shared.set(signingKey)

    // Profile 20 would read about 42 MB past this 605-byte key.
    const outcomes = await whileWriting(shared, 'bytes[104] ^= 22', () =>
      Array.from({ length: 100 }, () => {
        try {
          const signature = engine.sign(payload, shared)
          return engine.verify(signature, payload, publicKey)
            ? 'valid'
            : 'invalid'
        } catch (error) {
          return (error as Error).message
        }
      }),
    )
    expect(
      outcomes.filter(
        (outcome) =>
          outcome !== 'valid' &&
          outcome !== 'leanSPHINCS signing key is malformed',
      ),
    ).toMatchInlineSnapshot(`[]`)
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

/** @internal */
function publicKeyOf(signingKey: Uint8Array): Uint8Array {
  return new Uint8Array([
    ...signingKey.subarray(32, 52),
    ...signingKey.subarray(84, 104),
  ])
}

/**
 * Calls `fn` while a worker thread runs `write` on `shared` in a loop, as
 * another thread holding the same memory could.
 *
 * @internal
 */
async function whileWriting<result>(
  shared: Uint8Array,
  write: string,
  fn: () => result,
): Promise<result> {
  const flags = new Int32Array(new SharedArrayBuffer(8))
  const worker = new workerThreads.Worker(
    `
    const { workerData } = require('node:worker_threads')
    const bytes = new Uint8Array(workerData.buffer)
    const flags = new Int32Array(workerData.flags)
    Atomics.store(flags, 1, 1)
    Atomics.notify(flags, 1)
    while (Atomics.load(flags, 0) === 0) { ${write} }
    `,
    { eval: true, workerData: { buffer: shared.buffer, flags: flags.buffer } },
  )
  Atomics.wait(flags, 1, 0, 10_000)
  try {
    return fn()
  } finally {
    Atomics.store(flags, 0, 1)
    await new Promise((resolve) => worker.once('exit', resolve))
  }
}
