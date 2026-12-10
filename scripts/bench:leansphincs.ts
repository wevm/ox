/**
 * Benchmarks `LeanSphincs` across Ox's TypeScript default, `ox/wasm` and the
 * `ox/node` binding, against two references: the same C built for the host as
 * WASM builds it (two Keccak lanes, no SIMD flags), and leansphincs-rs, on one
 * core and on every core (its default, which only key generation uses).
 *
 * Every row uses the standard profile. The references need `cc` and `cargo`;
 * a missing one reports `unavailable`. `OX_BENCH_WARMUP_MS`,
 * `OX_BENCH_BUDGET_MS` and `OX_BENCH_REPEATS` work as in `bench:engines`.
 *
 * @module
 */
import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as module from 'node:module'
import * as os from 'node:os'
import * as path from 'node:path'
import * as url from 'node:url'
import * as internal from '../src/core/internal/leanSphincs.js'
import * as NodeLeanSphincs from '../src/node/LeanSphincs.js'
import * as WasmLeanSphincs from '../src/wasm/LeanSphincs.js'

const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..')
const warmupMs = Number(process.env.OX_BENCH_WARMUP_MS ?? 200)
const budgetMs = Number(process.env.OX_BENCH_BUDGET_MS ?? 900)
const repeats = Number(process.env.OX_BENCH_REPEATS ?? 3)
const env = {
  ...process.env,
  OX_BENCH_BUDGET_MS: String(budgetMs),
  OX_BENCH_REPEATS: String(repeats),
  OX_BENCH_WARMUP_MS: String(warmupMs),
}

const primitives = ['getSigningKey', 'sign', 'verify'] as const
type Primitive = (typeof primitives)[number]
type Column = { name: string; rows: Partial<Record<Primitive, number>> }

let sink: unknown

/** Nanoseconds per call, using the best-observed repeat. */
function measure(run: () => unknown) {
  let best = Number.POSITIVE_INFINITY
  for (let repeat = 0; repeat < repeats; repeat++) {
    const warmup = performance.now()
    while (performance.now() - warmup < warmupMs) sink = run()
    let iterations = 0
    const start = performance.now()
    do {
      sink = run()
      iterations++
    } while (performance.now() - start < budgetMs)
    best = Math.min(best, ((performance.now() - start) * 1e6) / iterations)
  }
  return best
}

const seed = Uint8Array.from({ length: 32 }, (_, i) => i)
const payload = Uint8Array.from({ length: 36 }, (_, i) => i)

type Slot = typeof internal

/** The three primitives of one Ox engine. */
function ox(name: string, slot: Slot): Column {
  const signingKey = slot.getSigningKey(seed, { b: 10 })
  const publicKey = new Uint8Array([
    ...signingKey.subarray(32, 50),
    ...signingKey.subarray(82, 100),
  ])
  const signature = slot.sign(payload, signingKey)
  if (!slot.verify(signature, payload, publicKey))
    throw new Error(`${name} does not verify its own signature`)
  return {
    name,
    rows: {
      getSigningKey: measure(() => slot.getSigningKey(seed, { b: 10 })),
      sign: measure(() => slot.sign(payload, signingKey)),
      verify: measure(() => slot.verify(signature, payload, publicKey)),
    },
  }
}

/** Runs a reference that prints `primitive,nanoseconds` lines. */
function reference(name: string, build: () => string): Column {
  try {
    const stdout = childProcess.execFileSync(build(), ['bench'], {
      encoding: 'utf8',
      env,
    })
    const rows: Column['rows'] = {}
    for (const line of stdout.trim().split('\n')) {
      const [primitive, ns] = line.split(',') as [Primitive, string]
      rows[primitive] = Number(ns)
    }
    return { name, rows }
  } catch (error) {
    console.log(
      `${name} unavailable: ${(error as Error).message.split('\n')[0]}`,
    )
    return { name, rows: {} }
  }
}

function cargo(features: readonly string[], targetDir: string) {
  const manifest = path.join(root, 'proofs/lean-sphincs/rust/Cargo.toml')
  childProcess.execFileSync(
    'cargo',
    [
      'build',
      '--release',
      '--quiet',
      '--manifest-path',
      manifest,
      '--target-dir',
      targetDir,
      ...features,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  return path.join(targetDir, 'release/leansphincs-oracle')
}

childProcess.execFileSync(
  process.execPath,
  ['wasm/native/leansphincs/build.ts'],
  {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
  },
)
const binding = path.join(
  root,
  'wasm/native/leansphincs/build/leansphincs.node',
)
const node = await NodeLeanSphincs.engine({ path: binding })
/** The vector width the binding picked: avx512, avx2, sse2, neon-sha3 or neon. */
const { variant } = module.createRequire(import.meta.url)(binding) as {
  variant: string
}
const directory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'ox-bench-leansphincs-'),
)
const rustTarget = path.join(root, 'proofs/lean-sphincs/rust/target')

const columns = [
  ox('ox', internal),
  ox('ox/wasm', await WasmLeanSphincs.engine()),
  ox('ox/node', node),
  reference('C', () => {
    const binary = path.join(directory, 'bench')
    childProcess.execFileSync(
      process.env.CC ?? 'cc',
      [
        '-std=c11',
        '-O3',
        '-DOX_RT_HOST',
        '-Iwasm/src',
        '-Ibench/native',
        'bench/native/leansphincs_bench.c',
        '-o',
        binary,
      ],
      { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] },
    )
    return binary
  }),
  reference('rs, 1 core', () =>
    cargo(['--no-default-features'], path.join(rustTarget, 'single')),
  ),
  reference(`rs, ${os.availableParallelism()} cores`, () =>
    cargo([], rustTarget),
  ),
]
fs.rmSync(directory, { force: true, recursive: true })

const format = (ns: number | undefined) => {
  if (ns === undefined) return 'unavailable'
  if (ns >= 1e6) return `${(ns / 1e6).toFixed(2)} ms`
  if (ns >= 1e3) return `${(ns / 1e3).toFixed(2)} µs`
  return `${Math.round(ns)} ns`
}

const headers = ['primitive', ...columns.map((column) => column.name)]
const rows = primitives.map((primitive) => [
  primitive,
  ...columns.map((column) => format(column.rows[primitive])),
])
const widths = headers.map((header, i) =>
  Math.max(header.length, ...rows.map((row) => row[i]!.length)),
)
const line = (cells: readonly string[]) =>
  cells.map((cell, i) => cell.padStart(widths[i]! + 2)).join('')

console.log(
  `LeanSphincs, standard profile, on ${os.cpus()[0]?.model ?? os.arch()} (ox/node: ${variant}).`,
)
console.log('Best-observed time per call. Lower is better.\n')
console.log(line(headers))
for (const row of rows) console.log(line(row))
void sink
