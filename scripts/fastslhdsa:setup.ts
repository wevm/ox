/**
 * Builds the optional `fastslhdsa` peer dependency from a pinned commit and
 * installs it into this checkout's `node_modules`, where `FastSlhDsa` from
 * `ox/node` loads it.
 *
 * fastslhdsa is not on npm yet, and its Node package builds a native addon with
 * Zig 0.17.1, found as `$ZIG`, `zig` on `PATH`, or `python3 -m ziglang`.
 * This script clones fastslhdsa at {@link commit}, builds and packs
 * it, and unpacks the tarball into `node_modules/fastslhdsa` without touching
 * the lockfile. `--pack` prints the tarball path instead, for installing it in
 * another project with `pnpm add <path>`.
 *
 * @module
 */
import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'

const commit = 'a51c6d3c6ae5ece67847f6d29338b95432d42406'
const zigVersion = '0.17.1'
const root = path.resolve(import.meta.dirname, '..')
const cache = path.join(root, 'node_modules', '.cache', 'fastslhdsa', commit)
const pack = process.argv.includes('--pack')

// fastslhdsa's build looks Zig up the same way; this only fails early.
if (!hasZig()) {
  console.error(`fastslhdsa needs Zig ${zigVersion}. Install it with one of:
  pip install ziglang==${zigVersion}
  https://ziglang.org/download/ (then put it on PATH or set ZIG=/path/to/zig)`)
  process.exit(1)
}

const repo = path.join(cache, 'repo')
if (!fs.existsSync(path.join(repo, '.git'))) {
  fs.mkdirSync(repo, { recursive: true })
  run('git', ['init', '-q'], repo)
  run(
    'git',
    ['remote', 'add', 'origin', 'https://github.com/gakonst/fastslhdsa'],
    repo,
  )
}
run('git', ['fetch', '-q', '--depth', '1', 'origin', commit], repo)
run('git', ['checkout', '-q', '--force', 'FETCH_HEAD'], repo)

const binding = path.join(repo, 'bindings', 'node')
run('node', ['scripts/build-native.mjs'], binding)
run('node', ['scripts/build.mjs'], binding)
for (const file of fs.readdirSync(cache))
  if (file.endsWith('.tgz')) fs.rmSync(path.join(cache, file))
run('npm', ['pack', '--silent', '--pack-destination', cache], binding)
const tarball = path.join(
  cache,
  fs.readdirSync(cache).find((file) => file.endsWith('.tgz'))!,
)

if (pack) {
  console.log(tarball)
} else {
  const target = path.join(root, 'node_modules', 'fastslhdsa')
  fs.rmSync(target, { force: true, recursive: true })
  fs.mkdirSync(target, { recursive: true })
  run('tar', ['-xzf', tarball, '-C', target, '--strip-components=1'], root)
  console.log(`Installed fastslhdsa ${commit.slice(0, 7)} into ${target}`)
}

function hasZig() {
  const candidates = process.env.ZIG
    ? [[process.env.ZIG]]
    : [['zig'], ['python3', '-m', 'ziglang']]
  return candidates.some((command) => {
    const result = childProcess.spawnSync(
      command[0]!,
      [...command.slice(1), 'version'],
      { encoding: 'utf8' },
    )
    return result.status === 0 && result.stdout.trim() === zigVersion
  })
}

function run(command: string, args: readonly string[], cwd: string) {
  const result = childProcess.spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
  })
  if (result.status !== 0)
    throw new Error(`${command} ${args.join(' ')} failed in ${cwd}`)
}
