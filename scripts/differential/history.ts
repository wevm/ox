/**
 * Replays the Lean model's RLP vectors (`test/vectors/lean/rlp.json`) against
 * an older Ox, to show which previously fixed bugs the vectors catch.
 *
 * Usage: node --import tsx scripts/differential/history.ts <module>
 * where <module> is `ox-v0` (the npm ox@0.14.33 devDependency) or the path to
 * an old `src/core/Rlp.ts`, such as one in a `git worktree` of an old commit.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

type Decoded = string | Decoded[]
type Vector = { input: string; ox: Decoded | null; spec: Decoded | null }

const target = process.argv[2] ?? 'ox-v0'
const Rlp =
  target === 'ox-v0'
    ? (await import('ox-v0')).Rlp
    : await import(resolve(target))
const vectors = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../test/vectors/lean/rlp.json'),
    'utf8',
  ),
) as Vector[]

const failures: { expected: string; got: string; input: string }[] = []
for (const { input, ox } of vectors) {
  const got = (() => {
    try {
      return JSON.stringify(Rlp.toHex(input))
    } catch {
      return 'throws'
    }
  })()
  const expected = ox === null ? 'throws' : JSON.stringify(ox)
  if (got !== expected) failures.push({ expected, got, input })
}

const short = (s: string) => (s.length > 24 ? `${s.slice(0, 24)}…` : s)
console.log(`${target}: ${failures.length} of ${vectors.length} vectors fail`)
for (const { expected, got, input } of failures.slice(0, 12))
  console.log(
    `  ${short(input)} expected ${short(expected)}, got ${short(got)}`,
  )
process.exit(failures.length === 0 ? 0 : 1)
