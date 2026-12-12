import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as readline from 'node:readline'
import * as url from 'node:url'
import { fc, test } from '@fast-check/vitest'
import { afterAll, describe, expect } from 'vp/test'
import { numRuns } from '../../../test/fuzz/numRuns.js'
import * as internal from '../../core/internal/leanSphincs.js'
import * as WasmLeanSphincs from '../../wasm/LeanSphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

/**
 * Differential properties against leansphincs-rs, an independent
 * implementation of the same Lean Spec, which `proofs/lean-sphincs/rust`
 * wraps as an oracle: every engine must sign and verify exactly as it does.
 * The vectors of the compiled Spec itself are in
 * `LeanSphincs.lean.vectors.test.ts`.
 */

const root = url.fileURLToPath(new URL('../../../', import.meta.url))
childProcess.execFileSync(
  process.execPath,
  ['wasm/native/leansphincs/build.ts'],
  {
    cwd: root,
  },
)
childProcess.execFileSync(
  'cargo',
  [
    'build',
    '--release',
    '--quiet',
    '--manifest-path',
    'proofs/lean-sphincs/rust/Cargo.toml',
  ],
  { cwd: root, stdio: 'inherit' },
)

const oracle = childProcess.spawn(
  `${root}proofs/lean-sphincs/rust/target/release/leansphincs-oracle`,
  [],
  { stdio: ['pipe', 'pipe', 'inherit'] },
)
const lines = readline.createInterface({ input: oracle.stdout })
const pending: ((line: string) => void)[] = []
lines.on('line', (line) => pending.shift()?.(line))
afterAll(() => {
  oracle.stdin.end()
})

/** One request to the oracle. */
function request(line: string) {
  return new Promise<string>((resolve) => {
    pending.push(resolve)
    oracle.stdin.write(`${line}\n`)
  })
}

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex')

const engines = {
  default: internal,
  node: await LeanSphincs.engine({
    path: 'wasm/native/leansphincs/build/leansphincs.node',
  }),
  wasm: await WasmLeanSphincs.engine(),
}

/** A standard key and signature to edit, from the Spec's vectors. */
const vector = (
  JSON.parse(
    fs.readFileSync(`${root}test/vectors/lean-sphincs/spec.json`, 'utf8'),
  ) as {
    keys: readonly {
      publicKey: string
      signatures: readonly { message: string; signature: string }[]
    }[]
  }
).keys[0]!

describe('LeanSphincs', () => {
  test.prop(
    {
      payload: fc.uint8Array({ maxLength: 36, minLength: 36 }),
      seed: fc.uint8Array({ maxLength: 32, minLength: 32 }),
    },
    // The TypeScript default takes about a second per key, so it signs with
    // the key the C built, which must equal its own.
    { numRuns: Math.min(numRuns, 25) },
  )('every engine signs as leansphincs-rs', async ({ payload, seed }) => {
    const publicKey = await request(`keygen ${hex(seed)} 10`)
    const signature = await request(`sign ${hex(seed)} 10 ${hex(payload)}`)
    const signingKey = engines.wasm.getSigningKey(seed, { b: 10 })
    expect(engines.node.getSigningKey(seed, { b: 10 })).toEqual(signingKey)
    expect(
      hex(signingKey.subarray(32, 50)) + hex(signingKey.subarray(82, 100)),
    ).toBe(publicKey)
    for (const engine of Object.values(engines))
      expect(hex(engine.sign(payload, signingKey))).toBe(signature)
  })

  test.prop(
    {
      edits: fc.array(
        fc.record({
          offset: fc.nat({ max: 5_645 }),
          value: fc.integer({ max: 255, min: 1 }),
        }),
        { maxLength: 3 },
      ),
      payloadBit: fc.option(fc.nat({ max: 287 })),
      publicKeyBit: fc.option(fc.nat({ max: 287 })),
    },
    { numRuns },
  )(
    'every engine verifies as leansphincs-rs',
    async ({ edits, payloadBit, publicKeyBit }) => {
      const signature = Buffer.from(vector.signatures[0]!.signature, 'hex')
      const payload = Buffer.from(vector.signatures[0]!.message, 'hex')
      const publicKey = Buffer.from(vector.publicKey, 'hex')
      for (const { offset, value } of edits) signature[offset]! ^= value
      if (payloadBit !== null)
        payload[payloadBit >> 3]! ^= 1 << (payloadBit & 7)
      if (publicKeyBit !== null)
        publicKey[publicKeyBit >> 3]! ^= 1 << (publicKeyBit & 7)
      const expected =
        (await request(
          `verify ${hex(publicKey)} ${hex(payload)} ${hex(signature)}`,
        )) === 'true'
      for (const engine of Object.values(engines))
        expect(engine.verify(signature, payload, publicKey)).toBe(expected)
    },
  )
})
