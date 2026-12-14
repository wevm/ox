import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as url from 'node:url'
import { Bytes, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vitest'
import * as NodeLeanSphincs from '../../node/LeanSphincs.js'
import * as WasmLeanSphincs from '../../wasm/LeanSphincs.js'
import * as internal from '../internal/leanSphincs.js'

/**
 * `test/vectors/lean-sphincs/spec.json`, which `proofs/lean-sphincs/vectors.ts`
 * writes by running the compiled `Scheme/Spec.lean` of ethereum/lean-sphincs:
 *
 * - keys of the standard profile and of `b = 4` and `b = 7`, with their
 *   signatures, all computed by the Spec;
 * - an automated key (`b = 20`) computed by leansphincs-rs, too slow for the
 *   Spec, whose signature the Spec verified;
 * - the Spec's verdict on each signature with one bit flipped per region, on
 *   another payload and public key, and at the wrong length.
 *
 * Every vector runs on the default TypeScript implementation, on the
 * `ox/wasm` C engine, and on the `ox/node` binding of the same C, built here.
 * Keys whose `b` is not a profile's go through the engine directly, which
 * takes any `b`.
 */

type Vectors = {
  keys: readonly {
    b: number
    by: 'leansphincs-rs' | 'spec'
    publicKey: string
    seed: string
    signatures: readonly { message: string; signature: string }[]
  }[]
  verify: readonly {
    description: string
    flip?: number | undefined
    key: number
    length?: number | undefined
    message?: string | undefined
    publicKey?: string | undefined
    signature: number
    valid: boolean
  }[]
}

/** Key generation and signing take seconds each; a loaded CI runner needs more than the default. */
const timeout = 120_000

const vectors = JSON.parse(
  fs.readFileSync(
    new URL('../../../test/vectors/lean-sphincs/spec.json', import.meta.url),
    'utf8',
  ),
) as Vectors

const root = url.fileURLToPath(new URL('../../../', import.meta.url))
childProcess.execFileSync(
  process.execPath,
  ['wasm/native/leansphincs/build.ts'],
  {
    cwd: root,
  },
)

/** The engines every vector runs on. */
const engines = {
  default: internal,
  node: await NodeLeanSphincs.engine({
    path: `${root}wasm/native/leansphincs/build/leansphincs.node`,
  }),
  wasm: await WasmLeanSphincs.engine(),
} as const

for (const [name, engine] of Object.entries(engines)) {
  // Runs `fn` with the engine installed; the default needs none.
  const run = <result>(fn: () => result) => {
    if (engine === internal) return fn()
    internal.overrides.LeanSphincs = engine
    try {
      return fn()
    } finally {
      delete internal.overrides.LeanSphincs
    }
  }

  describe(name, () => {
    for (const key of vectors.keys) {
      if (key.by !== 'spec') continue
      describe(`key ${key.seed} b=${key.b}`, () => {
        const seed = Bytes.fromHex(`0x${key.seed}`)
        const signingKey = engine.getSigningKey(seed, { b: key.b })

        test('getSigningKey', () => {
          expect(
            Hex.fromBytes(
              Bytes.concat(
                signingKey.subarray(32, 52),
                signingKey.subarray(84, 104),
              ),
            ),
          ).toBe(`0x${key.publicKey}`)
        })

        if (key.b === 10)
          test('getPublicKey', () => {
            expect(
              run(() => LeanSphincs.getPublicKey({ privateKey: seed })),
            ).toBe(`0x${key.publicKey}`)
          })

        for (const { message, signature } of key.signatures)
          test(
            `sign ${message.slice(0, 8)}`,
            () => {
              expect(
                Hex.fromBytes(
                  engine.sign(Bytes.fromHex(`0x${message}`), signingKey),
                ),
              ).toBe(`0x${signature}`)
            },
            timeout,
          )
      })
    }

    for (const c of vectors.verify)
      test(`verify: ${c.description}`, () => {
        const key = vectors.keys[c.key]!
        const original = key.signatures[c.signature]!
        const signature = Bytes.fromHex(`0x${original.signature}`)
        if (c.flip !== undefined) signature[c.flip]! ^= 1
        const resized = new Uint8Array(c.length ?? signature.length)
        resized.set(signature.subarray(0, resized.length))
        expect(
          run(() =>
            LeanSphincs.verify({
              payload: `0x${c.message ?? original.message}`,
              publicKey: `0x${c.publicKey ?? key.publicKey}`,
              signature: resized,
            }),
          ),
        ).toBe(c.valid)
      })
  })
}

test('the vectors include the known answer of `formal/Tests/Spec.lean`', () => {
  const key = vectors.keys[0]!
  expect({
    publicKey: key.publicKey,
    signature: key.signatures[0]!.signature.slice(0, 40),
  }).toMatchInlineSnapshot(`
    {
      "publicKey": "4b63438300850703518aa350eae47e8f786ec3f6759fa3bee2fadfab29a18c6a067d5ec9a48c4e48",
      "signature": "c469a3c866d8b9174ff3d1bebc9a4e63aaff46c9",
    }
  `)
})
