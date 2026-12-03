/**
 * Differential testing of `SlhDsa` against rust-pq
 * (https://github.com/danrobinson/rust-pq), whose Lean proofs tie its SLH-DSA
 * key generation, signing and verification to FIPS 205. The reference runs
 * through `scripts/differential/slh-dsa`, a line protocol over rust-pq pinned
 * to one commit.
 *
 * Generates seeded cases over the twelve parameter sets: random and constant
 * seeds; messages and contexts at the hash block, rate and 255-byte context
 * boundaries; deterministic, hedged and wrong-length randomness; the internal
 * interface; and verification of the valid signature, single-bit flips in `R`,
 * the FORS signature and the hypertree signature, truncated and extended
 * signatures, and modified messages, contexts and public keys. Every key,
 * signature and verdict must match rust-pq byte for byte, including which
 * inputs both reject.
 *
 * Usage: node --import tsx scripts/differential/slhDsa.ts [count] [seed] [sets]
 * `sets` is a comma-separated list such as `SHA2-128f,SHAKE-128f`; the default
 * is all twelve, with the slow `s` sets drawn a fifth as often as the `f` sets.
 * Needs `cargo`.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { Bytes, Hex, SlhDsa } from '../../src/index.js'
import * as slhDsa from '../../src/core/internal/slhDsa.js'

const count = Number(process.argv[2] ?? 100)
let seed = Number(process.argv[3] ?? 1) >>> 0
const sets = (process.argv[4]?.split(',') ??
  Object.keys(slhDsa.parameters)) as SlhDsa.ParameterSet[]

function random() {
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const int = (n: number) => Math.floor(random() * n)
const pick = <T>(values: readonly T[]) => values[int(values.length)]!
const bytes = (length: number) => {
  const out = new Uint8Array(length)
  for (let i = 0; i < length; i++) out[i] = int(256)
  return out
}
const encode = (value: Uint8Array) => `x${Hex.fromBytes(value).slice(2)}`
const flip = (value: Uint8Array, index: number) => {
  const copy = value.slice()
  copy[index]! ^= 1 << int(8)
  return copy
}

// SHA-256 and SHA-512 blocks, the SHAKE256 rate, and around them.
const messageLengths = [
  0, 1, 31, 32, 33, 55, 56, 63, 64, 65, 111, 112, 127, 128, 129, 135, 136, 137,
  1024,
]
const contextLengths = [0, 1, 32, 254, 255, 256]

const harness = join(import.meta.dirname, 'slh-dsa')
execFileSync('cargo', ['build', '--release', '--quiet'], {
  cwd: harness,
  stdio: 'inherit',
})

type Check = {
  /** The request for rust-pq. */
  request: string
  /** What Ox returns, in the reply's encoding. */
  expected: string
  /** Names the check in the report. */
  label: string
}

function attempt(fn: () => Uint8Array | boolean): string {
  try {
    const value = fn()
    if (typeof value === 'boolean') return value ? '1' : '0'
    return encode(value)
  } catch (error) {
    if (error instanceof Error && error.name.startsWith('SlhDsa.')) return '-'
    throw error
  }
}

/** Draws one case. `valid` keeps the context and randomness ones that signing accepts. */
function cases(parameterSet: SlhDsa.ParameterSet, valid: boolean): Check[] {
  const p = slhDsa.parameters[parameterSet]
  const { n } = p
  const checks: Check[] = []
  const add = (label: string, request: string, expected: string) =>
    checks.push({ expected, label: `${parameterSet} ${label}`, request })

  const keySeed = pick([
    () => bytes(3 * n),
    () => new Uint8Array(3 * n),
    () => new Uint8Array(3 * n).fill(0xff),
  ])()
  const privateKey = SlhDsa.fromSeed(keySeed, { as: 'Bytes', parameterSet })
  const publicKey = SlhDsa.getPublicKey({ as: 'Bytes', privateKey })
  add(
    'keygen',
    `k ${parameterSet} ${encode(keySeed)}`,
    `${encode(privateKey)} ${encode(publicKey)}`,
  )

  const message = bytes(random() < 0.7 ? pick(messageLengths) : int(300))
  const context = bytes(
    random() < 0.6
      ? pick(contextLengths.slice(0, valid ? -1 : undefined))
      : int(64),
  )
  const randomness = pick([
    () => new Uint8Array(),
    () => bytes(n),
    () => bytes(n),
    ...(valid ? [] : [() => bytes(n - 1)]),
  ])()
  const signature = attempt(() =>
    SlhDsa.sign({
      as: 'Bytes',
      context,
      extraEntropy: randomness.length === 0 ? false : randomness,
      parameterSet,
      payload: message,
      privateKey,
    }),
  )
  add(
    'sign',
    `s ${parameterSet} ${encode(privateKey)} ${encode(message)} ${encode(context)} ${encode(randomness)}`,
    signature,
  )

  if (signature !== '-') {
    const valid = Bytes.fromHex(`0x${signature.slice(1)}`)
    const forsEnd = n + p.k * (1 + p.a) * n
    const variants: [string, Uint8Array, Uint8Array, Uint8Array, Uint8Array][] =
      [
        ['valid', valid, message, context, publicKey],
        ['flip R', flip(valid, int(n)), message, context, publicKey],
        [
          'flip FORS',
          flip(valid, n + int(forsEnd - n)),
          message,
          context,
          publicKey,
        ],
        [
          'flip HT',
          flip(valid, forsEnd + int(valid.length - forsEnd)),
          message,
          context,
          publicKey,
        ],
        [
          'truncated',
          valid.subarray(0, valid.length - 1 - int(n)),
          message,
          context,
          publicKey,
        ],
        [
          'extended',
          Bytes.concat(valid, bytes(1 + int(n))),
          message,
          context,
          publicKey,
        ],
        [
          'message',
          valid,
          message.length
            ? flip(message, int(message.length))
            : new Uint8Array([0]),
          context,
          publicKey,
        ],
        [
          'context',
          valid,
          message,
          context.length ? context.subarray(1) : new Uint8Array([0]),
          publicKey,
        ],
        ['public key', valid, message, context, flip(publicKey, int(2 * n))],
      ]
    for (const [label, sig, msg, ctx, pk] of variants)
      add(
        `verify ${label}`,
        `v ${parameterSet} ${encode(pk)} ${encode(msg)} ${encode(ctx)} ${encode(sig)}`,
        attempt(() =>
          SlhDsa.verify({
            context: ctx,
            parameterSet,
            payload: msg,
            publicKey: pk,
            signature: sig,
          }),
        ),
      )
  }

  // The internal interface signs any byte string, without the context prefix.
  if (random() < 0.25) {
    const random_ = bytes(n)
    const internal = slhDsa.sign(p, message, privateKey, random_)
    add(
      'sign internal',
      `S ${parameterSet} ${encode(privateKey)} ${encode(message)} ${encode(random_)}`,
      encode(internal),
    )
    add(
      'verify internal',
      `V ${parameterSet} ${encode(publicKey)} ${encode(message)} ${encode(internal)}`,
      slhDsa.verify(p, message, internal, publicKey) ? '1' : '0',
    )
  }
  return checks
}

const weights = sets.flatMap((set) =>
  Array.from({ length: set.endsWith('f') ? 5 : 1 }, () => set),
)
const stats: Record<
  string,
  { cases: number; checks: number; mismatches: number }
> = {}
const examples: string[] = []
const batch = 10
for (let done = 0; done < count; done += batch) {
  const checks: Check[] = []
  for (let i = 0; i < Math.min(batch, count - done); i++) {
    // The first case of each set signs, so every set's signing is compared.
    const first = done + i < sets.length
    const set = first ? sets[done + i]! : pick(weights)
    stats[set] ??= { cases: 0, checks: 0, mismatches: 0 }
    stats[set].cases++
    checks.push(...cases(set, first))
  }
  const replies = execFileSync(
    join(harness, 'target/release/slh-dsa-differential'),
    {
      input: `${checks.map((check) => check.request).join('\n')}\n`,
      maxBuffer: 1 << 30,
    },
  )
    .toString()
    .trimEnd()
    .split('\n')
  checks.forEach((check, i) => {
    const set = check.label.split(' ')[0]!
    stats[set]!.checks++
    if (replies[i] === check.expected) return
    stats[set]!.mismatches++
    if (examples.length < 5)
      examples.push(`${check.label}: ${check.request.slice(0, 160)}`)
  })
  process.stderr.write(`${Math.min(done + batch, count)} cases\n`)
}

console.log(
  JSON.stringify({ examples, seed: process.argv[3] ?? 1, stats }, null, 2),
)
if (examples.length > 0) process.exit(1)
