/**
 * Differential fuzzing of `Rlp` against independent implementations: the
 * reference `ethereum_rlp` from ethereum/execution-specs (through
 * `scripts/differential/rlp.py`), ethers, and viem.
 *
 * Generates seeded inputs (encodings of random items at length boundaries,
 * mutations of them, and biased random bytes), decodes each with every
 * implementation, and reports how often each one disagrees with Ox. Encodings of
 * the random items are also compared with execution-specs' encoder.
 *
 * Usage: node --import tsx scripts/differential/rlp.ts [count] [seed]
 * Needs `uv` for the Python reference.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { decodeRlp } from 'ethers'
import { Hex, Rlp } from 'ox'
import { fromRlp } from 'viem'

type Tree = string | Tree[]

const count = Number(process.argv[2] ?? 100_000)
let seed = Number(process.argv[3] ?? 1) >>> 0

function random() {
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const int = (n: number) => Math.floor(random() * n)
const boundaries = [0, 1, 2, 54, 55, 56, 57, 255, 256, 257]
const prefixes = [
  0x00, 0x7f, 0x80, 0x81, 0xb7, 0xb8, 0xb9, 0xba, 0xbb, 0xbc, 0xbf, 0xc0, 0xc1,
  0xf7, 0xf8, 0xf9, 0xfa, 0xfb, 0xfc, 0xff,
]

function byteHex(n: number) {
  return n.toString(16).padStart(2, '0')
}

function randomBytes(length: number): string {
  let out = '0x'
  const small = random() < 0.3
  for (let i = 0; i < length; i++) out += byteHex(small ? int(0x80) : int(256))
  return out
}

function randomTree(depth: number): Tree {
  if (depth > 4 || random() < 0.55) {
    const length =
      random() < 0.5 ? boundaries[int(boundaries.length)]! : int(64)
    return randomBytes(length)
  }
  // Long lists hold only leaves, which keeps the trees small.
  if (random() < 0.1)
    return Array.from({ length: 56 + int(10) }, () => randomTree(5))
  return Array.from({ length: int(5) }, () => randomTree(depth + 1))
}

function mutate(hex: string): string {
  const body = hex.slice(2)
  const at = int(body.length / 2 + 1) * 2
  const kind = int(4)
  if (kind === 0) return `0x${body.slice(0, at)}`
  if (kind === 1)
    return `0x${body.slice(0, at)}${byteHex(int(256))}${body.slice(at + 2)}`
  if (kind === 2)
    return `0x${body.slice(0, at)}${byteHex(prefixes[int(prefixes.length)]!)}${body.slice(at)}`
  return `0x${body}${byteHex(int(256))}`
}

function randomInput(): { input: string; tree?: Tree } {
  const r = random()
  if (r < 0.4) {
    const tree = randomTree(0)
    return { input: Rlp.fromHex(tree as never), tree }
  }
  if (r < 0.8) return { input: mutate(Rlp.fromHex(randomTree(0) as never)) }
  let input = '0x'
  const length = int(12)
  for (let i = 0; i < length; i++)
    input += byteHex(
      random() < 0.4 ? prefixes[int(prefixes.length)]! : int(256),
    )
  return { input }
}

function attempt<T>(fn: () => T): T | null {
  try {
    return fn()
  } catch {
    return null
  }
}

function normalize(value: unknown): Tree {
  if (Array.isArray(value)) return value.map(normalize)
  return (value as string).toLowerCase()
}

const dir = mkdtempSync(join(tmpdir(), 'rlp-differential-'))
const batch = 50_000
const stats = {
  accepted: 0,
  encodings: 0,
  ethers: 0,
  executionSpecs: 0,
  executionSpecsEncode: 0,
  inputs: 0,
  viem: 0,
}
const examples: Record<string, string[]> = {
  ethers: [],
  executionSpecs: [],
  executionSpecsEncode: [],
  viem: [],
}

function record(name: keyof typeof examples, input: string) {
  stats[name]++
  if (examples[name]!.length < 5) examples[name]!.push(input.slice(0, 80))
}

for (let done = 0; done < count; done += batch) {
  const cases = Array.from(
    { length: Math.min(batch, count - done) },
    randomInput,
  )
  const requests = cases.flatMap(({ input, tree }) => [
    `d ${input}`,
    ...(tree === undefined ? [] : [`e ${JSON.stringify(tree)}`]),
  ])
  const requestFile = join(dir, 'requests.txt')
  writeFileSync(requestFile, `${requests.join('\n')}\n`)
  const output = execFileSync(
    'uv',
    [
      'run',
      '--quiet',
      '--with',
      'ethereum-rlp==0.1.7',
      'python',
      join(import.meta.dirname, 'rlp.py'),
    ],
    { input: readFileSync(requestFile), maxBuffer: 1 << 30 },
  )
    .toString()
    .trimEnd()
    .split('\n')
    .map((line) => JSON.parse(line) as Tree | null)

  let line = 0
  for (const { input, tree } of cases) {
    stats.inputs++
    // Ox decodes the empty input to `0x`; the others reject it. This is the
    // documented difference `oxDecode_iff` states, so it is not counted.
    const empty = input === '0x'
    const ox = attempt(() => normalize(Rlp.toHex(input as Hex.Hex)))
    if (ox !== null) stats.accepted++
    const reference = output[line++]!
    if (JSON.stringify(ox) !== JSON.stringify(reference) && !empty)
      record('executionSpecs', input)
    if (tree !== undefined) {
      stats.encodings++
      if (output[line++] !== input) record('executionSpecsEncode', input)
    }
    const fromEthers = attempt(() => normalize(decodeRlp(input)))
    if (JSON.stringify(ox) !== JSON.stringify(fromEthers) && !empty)
      record('ethers', input)
    const fromViem = attempt(() => normalize(fromRlp(input as Hex.Hex, 'hex')))
    if (JSON.stringify(ox) !== JSON.stringify(fromViem) && !empty)
      record('viem', input)
  }
  process.stderr.write(`${stats.inputs} inputs\n`)
}

console.log(
  JSON.stringify({ examples, seed: process.argv[3] ?? 1, stats }, null, 2),
)
if (stats.executionSpecs > 0 || stats.executionSpecsEncode > 0) process.exit(1)
