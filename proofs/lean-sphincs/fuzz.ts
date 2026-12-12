/**
 * Differential fuzzing of `LeanSphincs` against the compiled
 * `Scheme/Spec.lean`: random seeds through `keygen` with small kept trees, and
 * randomly edited signatures, payloads and public keys through `verify`, on
 * the TypeScript default, `ox/wasm` and the `ox/node` binding.
 *
 * Usage: `node --import tsx proofs/lean-sphincs/fuzz.ts [cases] [oracle binary]`. Build the
 * binding first with `node wasm/native/leansphincs/build.ts`.
 *
 * @module
 */
import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as readline from 'node:readline'
import * as internal from '../../src/core/internal/leanSphincs.js'
import * as NodeLeanSphincs from '../../src/node/LeanSphincs.js'
import * as WasmLeanSphincs from '../../src/wasm/LeanSphincs.js'

const root = path.resolve(import.meta.dirname, '../..')
const cases = Number(process.argv[2] ?? 200)
const oracle =
  process.argv[3] ?? path.join(import.meta.dirname, '.lake/build/bin/oracle')

const child = childProcess.spawn(oracle, [], {
  stdio: ['pipe', 'pipe', 'inherit'],
})
const lines = readline.createInterface({ input: child.stdout })
const pending: ((line: string) => void)[] = []
lines.on('line', (line) => pending.shift()?.(line))
const request = (line: string) =>
  new Promise<string>((resolve) => {
    pending.push(resolve)
    child.stdin.write(`${line}\n`)
  })

const engines = {
  default: internal,
  node: await NodeLeanSphincs.engine({
    path: path.join(root, 'wasm/native/leansphincs/build/leansphincs.node'),
  }),
  wasm: await WasmLeanSphincs.engine(),
}

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex')
const random = (length: number) =>
  crypto.getRandomValues(new Uint8Array(length))
const below = (n: number) => random(4).reduce((x, b) => x * 256 + b, 0) % n

const vectors = JSON.parse(
  fs.readFileSync(
    path.join(root, 'test/vectors/lean-sphincs/spec.json'),
    'utf8',
  ),
) as {
  keys: readonly {
    publicKey: string
    signatures: readonly { message: string; signature: string }[]
  }[]
}
const signed = vectors.keys.flatMap((key) =>
  key.signatures.map((s) => ({ ...s, publicKey: key.publicKey })),
)

let failures = 0
let accepted = 0
for (let i = 0; i < cases; i++) {
  if (i % 4 === 0) {
    // Key generation of a random seed with 2^b kept leaves.
    const seed = random(32)
    const b = below(4)
    const expected = await request(`keygen ${hex(seed)} ${b}`)
    for (const [name, engine] of Object.entries(engines)) {
      const key = engine.getSigningKey(seed, { b })
      const publicKey = hex(key.subarray(32, 50)) + hex(key.subarray(82, 100))
      if (publicKey !== expected) {
        failures++
        console.log(`FAIL keygen ${name} seed=${hex(seed)} b=${b}`)
      }
    }
    continue
  }
  // A signature, payload and public key with random edits, or none.
  const base = signed[below(signed.length)]!
  const signature = Buffer.from(base.signature, 'hex')
  const payload = Buffer.from(base.message, 'hex')
  const publicKey = Buffer.from(base.publicKey, 'hex')
  for (let edits = below(4); edits > 0; edits--)
    signature[below(signature.length)]! ^= 1 + below(255)
  if (below(8) === 0) payload[below(payload.length)]! ^= 1 << below(8)
  if (below(8) === 0) publicKey[below(publicKey.length)]! ^= 1 << below(8)
  const expected =
    (await request(
      `verify ${hex(publicKey)} ${hex(payload)} ${hex(signature)}`,
    )) === 'true'
  if (expected) accepted++
  for (const [name, engine] of Object.entries(engines))
    if (engine.verify(signature, payload, publicKey) !== expected) {
      failures++
      console.log(
        `FAIL verify ${name} pk=${hex(publicKey)} m=${hex(payload)} sig=${hex(signature)}`,
      )
    }
}
child.stdin.end()
console.log(
  `${cases} cases, ${accepted} signatures the Spec accepts, ${failures} disagreements`,
)
process.exitCode = failures ? 1 : 0
