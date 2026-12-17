/**
 * Benchmarks `LeanSphincs` across Ox's TypeScript default, `ox/wasm` and the
 * `ox/node` binding, against two references, each built twice:
 *
 * - portable, as it ships by default: the C as WASM builds it (two Keccak
 *   lanes, no SIMD flags), and leansphincs-rs for baseline x86-64;
 * - tuned for this CPU (`-march=native` with the lane width `ox/node` picks,
 *   and `-C target-cpu=native`). A tuned binary runs only on CPUs like this
 *   one, so these rows are references, not something Ox could ship.
 *
 * On x86-64, LLVM keeps auto-vectorized code to 256-bit registers even on
 * AVX-512 CPUs, while the C spells out its vector width. A third
 * leansphincs-rs row lifts that limit (`-C target-feature=-prefer-256-bit`)
 * to compare like with like.
 *
 * Everything runs on one core, except a last row of tuned leansphincs-rs on
 * every core, its default, which only key generation uses.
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
type Column = {
  build: string
  name: string
  rows: Partial<Record<Primitive, number>>
  threads: number
}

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
function ox(name: string, build: string, slot: Slot): Column {
  const signingKey = slot.getSigningKey(seed, { b: 10 })
  const publicKey = new Uint8Array([
    ...signingKey.subarray(32, 50),
    ...signingKey.subarray(82, 100),
  ])
  const signature = slot.sign(payload, signingKey)
  if (!slot.verify(signature, payload, publicKey))
    throw new Error(`${name} does not verify its own signature`)
  return {
    build,
    name,
    rows: {
      getSigningKey: measure(() => slot.getSigningKey(seed, { b: 10 })),
      sign: measure(() => slot.sign(payload, signingKey)),
      verify: measure(() => slot.verify(signature, payload, publicKey)),
    },
    threads: 1,
  }
}

/** Runs a reference that prints `primitive,nanoseconds` lines. */
function reference(
  name: string,
  build: string,
  threads: number,
  compile: () => string,
): Column {
  try {
    const stdout = childProcess.execFileSync(compile(), ['bench'], {
      encoding: 'utf8',
      env,
    })
    const rows: Column['rows'] = {}
    for (const line of stdout.trim().split('\n')) {
      const [primitive, ns] = line.split(',') as [Primitive, string]
      rows[primitive] = Number(ns)
    }
    return { build, name, rows, threads }
  } catch (error) {
    console.log(
      `${name} ${build} unavailable: ${(error as Error).message.split('\n')[0]}`,
    )
    return { build, name, rows: {}, threads }
  }
}

function cargo(features: readonly string[], targetDir: string, rustflags = '') {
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
    {
      env: { ...process.env, RUSTFLAGS: rustflags },
      stdio: ['ignore', 'ignore', 'pipe'],
    },
  )
  return path.join(targetDir, 'release/leansphincs-oracle')
}

/** The C bench, portable (WASM's two lanes) or tuned for this CPU. */
function cc(binary: string, tuned: boolean) {
  childProcess.execFileSync(
    process.env.CC ?? 'cc',
    [
      '-std=c11',
      '-O3',
      '-DOX_RT_HOST',
      ...(tuned
        ? [
            process.arch === 'arm64' ? '-mcpu=native' : '-march=native',
            `-DLANES=${lanes}`,
          ]
        : []),
      '-Iwasm/src',
      '-Ibench/native',
      'bench/native/leansphincs_bench.c',
      '-o',
      binary,
    ],
    { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] },
  )
  return binary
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
/** The Keccak lanes of the variant `ox/node` picked, for the tuned C. */
const lanes = (() => {
  if (variant === 'avx512') return 8
  if (variant === 'avx2') return 4
  return 2
})()
const portable = process.arch === 'arm64' ? 'neon' : 'sse2'
const directory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'ox-bench-leansphincs-'),
)
const rustTarget = path.join(root, 'proofs/lean-sphincs/rust/target')
const native = '-C target-cpu=native'

const columns = [
  ox('ox', 'TypeScript', internal),
  ox('ox/wasm', 'wasm simd128', await WasmLeanSphincs.engine()),
  ox('ox/node', variant, node),
  reference('C', `portable (${portable})`, 1, () =>
    cc(path.join(directory, 'portable'), false),
  ),
  reference('C', `tuned (native, ${lanes} lanes)`, 1, () =>
    cc(path.join(directory, 'tuned'), true),
  ),
  reference('leansphincs-rs', `portable (${portable})`, 1, () =>
    cargo(['--no-default-features'], path.join(rustTarget, 'portable')),
  ),
  reference('leansphincs-rs', 'tuned (native)', 1, () =>
    cargo(['--no-default-features'], path.join(rustTarget, 'tuned'), native),
  ),
  ...(process.arch === 'x64'
    ? [
        reference('leansphincs-rs', 'tuned (native, 512-bit)', 1, () =>
          cargo(
            ['--no-default-features'],
            path.join(rustTarget, 'tuned-512'),
            `${native} -C target-feature=-prefer-256-bit`,
          ),
        ),
      ]
    : []),
  reference('leansphincs-rs', 'tuned (native)', os.availableParallelism(), () =>
    cargo([], path.join(rustTarget, 'tuned-parallel'), native),
  ),
]
fs.rmSync(directory, { force: true, recursive: true })

const format = (ns: number | undefined) => {
  if (ns === undefined) return 'unavailable'
  if (ns >= 1e6) return `${(ns / 1e6).toFixed(2)} ms`
  if (ns >= 1e3) return `${(ns / 1e3).toFixed(2)} µs`
  return `${Math.round(ns)} ns`
}

const headers = ['implementation', 'build', 'cores', ...primitives]
const rows = columns.map((column) => [
  column.name,
  column.build,
  String(column.threads),
  ...primitives.map((primitive) => format(column.rows[primitive])),
])
const widths = headers.map((header, i) =>
  Math.max(header.length, ...rows.map((row) => row[i]!.length)),
)
const line = (cells: readonly string[]) =>
  cells
    .map((cell, i) =>
      i < 2 ? cell.padEnd(widths[i]! + 2) : cell.padStart(widths[i]! + 2),
    )
    .join('')

console.log(
  `LeanSphincs, standard profile, on ${os.cpus()[0]?.model ?? os.arch()}.`,
)
console.log(
  'Best-observed time per call. Lower is better. Tuned builds run only on CPUs like this one: references, not shippable.\n',
)
console.log(line(headers))
for (const row of rows) console.log(line(row))
void sink
