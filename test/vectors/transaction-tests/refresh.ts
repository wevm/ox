/**
 * Refreshes `transaction-tests.json` from `ethereum/tests` `TransactionTests/`.
 *
 * Usage (from the repository root):
 *
 *   node test/vectors/transaction-tests/refresh.ts [tag]
 *
 * Clones the given release tag (default below) sparsely into a temporary
 * directory and keeps, for every test, only what Ox can check: the
 * transaction bytes and the expected result (hash and sender, or the
 * exception) per fork. Tests whose `txbytes` exceed `maxTxBytes` are dropped
 * to keep the vendored file small.
 */
import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const tag = process.argv[2] ?? 'v17.2'
const maxTxBytes = 1_000_000

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ethereum-tests-'))
const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: tmp, encoding: 'utf8' }).trim()
git(
  '-c',
  'advice.detachedHead=false',
  'clone',
  '--quiet',
  '--depth=1',
  `--branch=${tag}`,
  '--filter=blob:none',
  '--sparse',
  'https://github.com/ethereum/tests',
  '.',
)
git('sparse-checkout', 'set', 'TransactionTests')
const commit = git('rev-parse', 'HEAD')

type Result = { exception: string } | { hash: string; sender: string }

const tests: {
  file: string
  name: string
  result: Record<string, Result>
  txbytes: string
}[] = []
const dropped: string[] = []

const root = path.join(tmp, 'TransactionTests')
for (const dir of fs.readdirSync(root).sort())
  for (const file of fs.readdirSync(path.join(root, dir)).sort()) {
    const json = JSON.parse(
      fs.readFileSync(path.join(root, dir, file), 'utf8'),
    ) as Record<
      string,
      {
        result: Record<
          string,
          { exception?: string; hash?: string; sender?: string }
        >
        txbytes: string
      }
    >
    for (const [name, test] of Object.entries(json)) {
      const id = `${dir}/${file}`
      if ((test.txbytes.length - 2) / 2 > maxTxBytes) {
        dropped.push(`${id} (${name})`)
        continue
      }
      const result: Record<string, Result> = {}
      for (const [fork, r] of Object.entries(test.result).sort(([a], [b]) =>
        a.localeCompare(b),
      ))
        result[fork] = r.exception
          ? { exception: r.exception }
          : { hash: r.hash!, sender: r.sender! }
      tests.push({ file: id, name, result, txbytes: test.txbytes })
    }
  }

fs.writeFileSync(
  path.join(import.meta.dirname, 'transaction-tests.json'),
  `${JSON.stringify({ commit, dropped, source: 'https://github.com/ethereum/tests', tag, tests }, null, 1)}\n`,
)
fs.rmSync(tmp, { force: true, recursive: true })
console.log(
  `wrote ${tests.length} tests from ${tag} (${commit}); dropped ${dropped.length}`,
)
