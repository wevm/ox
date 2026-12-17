/**
 * Writes `test/vectors/lean-sphincs/spec.json` from the compiled
 * `Scheme/Spec.lean`: keys and signatures the Spec computes, and the Spec's
 * verdict on valid, tampered and malformed signatures.
 *
 * The Spec takes about a minute per standard key and cannot build an
 * automated key (`b = 18`) in reasonable time, so the automated case comes
 * from leansphincs-rs (`rust/`, built with `cargo build --release`) and only
 * its signature's verdict comes from the Spec.
 *
 * Usage: `node --import tsx proofs/lean-sphincs/vectors.ts [oracle binary]`.
 *
 * @module
 */
import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as readline from 'node:readline'

const root = path.resolve(import.meta.dirname, '../..')
const oracle =
  process.argv[2] ?? path.join(import.meta.dirname, '.lake/build/bin/oracle')
const rust = path.join(
  import.meta.dirname,
  'rust/target/release/leansphincs-oracle',
)

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex')
const ramp = (length: number, start: number) =>
  Uint8Array.from({ length }, (_, i) => (start + i) & 0xff)
const fill = (length: number, value: number) =>
  new Uint8Array(length).fill(value)

/** One oracle process: a request per line, a response per line. */
function spawn(binary = oracle) {
  const child = childProcess.spawn(binary, [], {
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const lines = readline.createInterface({ input: child.stdout })
  const pending: ((line: string) => void)[] = []
  lines.on('line', (line) => pending.shift()?.(line))
  return {
    close: () => child.stdin.end(),
    request: (line: string) =>
      new Promise<string>((resolve) => {
        pending.push(resolve)
        child.stdin.write(`${line}\n`)
      }),
  }
}

type Key = {
  b: number
  messages: readonly Uint8Array[]
  seed: Uint8Array
}

/** Keys and signatures the Spec computes. */
const keys: readonly Key[] = [
  // The vector of `formal/Tests/Spec.lean`, with two more messages.
  {
    b: 10,
    messages: [ramp(36, 0xa0), fill(36, 0), fill(36, 0xff)],
    seed: ramp(32, 0x80),
  },
  { b: 10, messages: [ramp(36, 0x01), ramp(36, 0xa0)], seed: ramp(32, 0) },
  // Small kept trees: more surrogates, and a longer randomizer search.
  { b: 4, messages: [ramp(36, 0xa0)], seed: ramp(32, 0x80) },
  { b: 7, messages: [fill(36, 0)], seed: fill(32, 0) },
]

const t0 = performance.now()
const log = (message: string) =>
  console.log(`[${((performance.now() - t0) / 1000).toFixed(0)}s] ${message}`)

const computed = await Promise.all(
  keys.map(async (key) => {
    const worker = spawn()
    const publicKey = await worker.request(`keygen ${hex(key.seed)} ${key.b}`)
    log(`keygen b=${key.b} ${publicKey}`)
    const signatures = []
    for (const message of key.messages) {
      const signature = await worker.request(
        `sign ${hex(key.seed)} ${key.b} ${hex(message)}`,
      )
      if (signature === 'none') throw new Error('the Spec found no signature')
      log(`sign b=${key.b} ${signature.slice(0, 16)}…`)
      signatures.push({ message: hex(message), signature })
    }
    worker.close()
    return {
      b: key.b,
      by: 'spec',
      publicKey,
      seed: hex(key.seed),
      signatures,
    }
  }),
)

// An automated key from leansphincs-rs; the Spec only verifies its signature.
const automatedSeed = hex(ramp(32, 0x80))
const automatedMessage = hex(ramp(36, 0xa0))
const rs = spawn(rust)
const automated = {
  b: 18,
  by: 'leansphincs-rs',
  publicKey: await rs.request(`keygen ${automatedSeed} 18`),
  seed: automatedSeed,
  signatures: [
    {
      message: automatedMessage,
      signature: await rs.request(
        `sign ${automatedSeed} 18 ${automatedMessage}`,
      ),
    },
  ],
}
rs.close()
log(`automated ${automated.publicKey}`)

/** The offsets of a signature's parts. */
const wots = 4 + 36 * 18
const fors = 18
const layer0 = fors + 16 * 11 * 18
const layer1 = layer0 + wots + 5 * 18
const layer2 = layer1 + wots + 5 * 18
const flips = {
  'bottom chain value': layer0 + 4,
  'bottom counter': layer0,
  'bottom sibling': layer0 + wots,
  'fors last path node': layer0 - 1,
  'fors path node': fors + 18,
  'fors secret': fors,
  'middle chain value': layer1 + 4 + 35 * 18,
  'middle counter': layer1 + 3,
  'middle sibling': layer1 + wots + 4 * 18,
  randomizer: 0,
  'randomizer last byte': 17,
  'top chain value': layer2 + 4 + 18 * 18,
  'top counter': layer2,
  'top kept sibling': layer2 + wots,
  'top surrogate': 5645,
} as const

type Case = {
  description: string
  flip?: number | undefined
  key: number
  length?: number | undefined
  message?: string | undefined
  publicKey?: string | undefined
  signature: number
}

const cases: Case[] = [
  ...computed.flatMap((key, k) =>
    key.signatures.map((_, s) => ({
      description: `valid: key ${k}, signature ${s}`,
      key: k,
      signature: s,
    })),
  ),
  { description: 'valid: automated', key: computed.length, signature: 0 },
  ...Object.entries(flips).map(([name, flip]) => ({
    description: `tampered ${name}`,
    flip,
    key: 0,
    signature: 0,
  })),
  {
    description: 'tampered automated top kept sibling',
    flip: layer2 + wots + 17 * 18,
    key: computed.length,
    signature: 0,
  },
  {
    description: 'wrong message',
    key: 0,
    message: hex(ramp(36, 0xa0).reverse()),
    signature: 0,
  },
  {
    description: 'other key',
    key: 0,
    publicKey: computed[1]!.publicKey,
    signature: 0,
  },
  {
    description: 'wrong P',
    key: 0,
    publicKey: `ff${computed[0]!.publicKey.slice(2)}`,
    signature: 0,
  },
  {
    description: 'wrong root',
    key: 0,
    publicKey: `${computed[0]!.publicKey.slice(0, 70)}00`,
    signature: 0,
  },
  { description: 'short signature', key: 0, length: 5645, signature: 0 },
  { description: 'long signature', key: 0, length: 5647, signature: 0 },
  {
    description: 'short message',
    key: 0,
    message: hex(ramp(35, 0xa0)),
    signature: 0,
  },
  {
    description: 'short public key',
    key: 0,
    publicKey: computed[0]!.publicKey.slice(0, 70),
    signature: 0,
  },
]

const all = [...computed, automated]
const worker = spawn()
const verify = []
for (const c of cases) {
  const key = all[c.key]!
  const { message, signature: original } = key.signatures[c.signature]!
  let signature = original
  if (c.flip !== undefined) {
    const bytes = Buffer.from(signature, 'hex')
    bytes[c.flip]! ^= 1
    signature = bytes.toString('hex')
  }
  if (c.length !== undefined)
    signature = Buffer.concat([Buffer.from(signature, 'hex'), Buffer.alloc(18)])
      .subarray(0, c.length)
      .toString('hex')
  const verdict = await worker.request(
    `verify ${c.publicKey ?? key.publicKey} ${c.message ?? message} ${signature}`,
  )
  log(`verify ${c.description}: ${verdict}`)
  verify.push({ ...c, valid: verdict === 'true' })
}
worker.close()

const file = path.join(root, 'test/vectors/lean-sphincs/spec.json')
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(
  file,
  `${JSON.stringify(
    {
      keys: all,
      source:
        'https://github.com/ethereum/lean-sphincs/blob/28e21de4740a7028094fc8ceb29faa6fbd8fcdd3/formal/Scheme/Spec.lean',
      verify,
    },
    null,
    2,
  )}\n`,
)
log(`wrote ${path.relative(root, file)}`)
