/**
 * Compiles the Node-API binding of `wasm/src/leansphincs.c` for this machine
 * into `wasm/native/leansphincs/build/leansphincs.node`.
 *
 * The C is compiled once per vector width (see `binding.c`), with `cc` from
 * the environment (`CC` overrides it) and Node's own `node_api.h`.
 *
 * Usage: `node wasm/native/leansphincs/build.ts`.
 *
 * @module
 */
import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'

const dir = import.meta.dirname
const out = path.join(dir, 'build')
const cc = process.env.CC ?? 'cc'
const include = path.join(path.dirname(process.execPath), '../include/node')

/** The variants of `variant.c` for this architecture: prefix, lanes, flags. */
const variants = (() => {
  if (process.arch === 'x64')
    return [
      ['ls_base', 2, []],
      ['ls_avx2', 4, ['-mavx2']],
      ['ls_avx512', 8, ['-mavx512f', '-mavx512vl']],
    ] as const
  if (process.arch === 'arm64')
    return [
      ['ls_base', 2, []],
      ['ls_sha3', 2, ['-march=armv8.2-a+sha3']],
    ] as const
  return [['ls_base', 1, []]] as const
})()

const common = [
  '-std=c11',
  '-O3',
  '-fPIC',
  '-DOX_RT_HOST',
  '-fvisibility=hidden',
]

fs.mkdirSync(out, { recursive: true })
const objects = variants.map(([prefix, lanes, flags]) => {
  const object = path.join(out, `${prefix}.o`)
  childProcess.execFileSync(
    cc,
    [
      ...common,
      ...flags,
      `-DLANES=${lanes}`,
      `-DLS(name)=${prefix}_##name`,
      `-I${path.join(dir, '../../src')}`,
      '-c',
      path.join(dir, 'variant.c'),
      '-o',
      object,
    ],
    { stdio: 'inherit' },
  )
  return object
})

const binding = path.join(out, 'leansphincs.node')
childProcess.execFileSync(
  cc,
  [
    ...common,
    `-I${include}`,
    '-shared',
    ...(process.platform === 'darwin' ? ['-undefined', 'dynamic_lookup'] : []),
    path.join(dir, 'binding.c'),
    ...objects,
    '-o',
    binding,
  ],
  { stdio: 'inherit' },
)
console.log(path.relative(process.cwd(), binding))
