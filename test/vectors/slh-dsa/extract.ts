/**
 * @module Writes `acvp.json`, the subset of the NIST ACVP SLH-DSA vectors that
 * `src/core/_test/SlhDsa.vectors.test.ts` runs. See `README.md`.
 *
 * Usage: node test/vectors/slh-dsa/extract.ts <rust-pq checkout>
 */
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'

type Test = Record<string, string | number | boolean>
type Group = Record<string, string | number | boolean | undefined> & {
  tests: readonly Test[]
}
type Vectors = Record<'keyGen' | 'sigGen' | 'sigVer', readonly Group[]>

const sets = [
  'SHA2-128s',
  'SHA2-128f',
  'SHA2-192s',
  'SHA2-192f',
  'SHA2-256s',
  'SHA2-256f',
  'SHAKE-128s',
  'SHAKE-128f',
  'SHAKE-192s',
  'SHAKE-192f',
  'SHAKE-256s',
  'SHAKE-256f',
] as const

const source = process.argv[2]
if (!source) throw new Error('Pass the path of a rust-pq checkout.')

const lower = (hex: unknown) => String(hex).toLowerCase()
const byMessage = (a: Test, b: Test) =>
  String(a.message).length - String(b.message).length ||
  Number(a.tcId) - Number(b.tcId)

const out: Record<string, unknown> = {}
for (const name of sets) {
  const vectors = JSON.parse(
    fs.readFileSync(
      path.join(source, 'vectors', `slh-dsa-${name.toLowerCase()}.json`),
      'utf8',
    ),
  ) as Vectors
  const small = name.endsWith('s')
  const n128 = name.includes('128')

  const keyGen = vectors.keyGen
    .flatMap((group) => group.tests)
    .slice(0, small ? 2 : 3)
    .map((test) => ({
      privateKey: lower(test.sk),
      publicKey: lower(test.pk),
      seed: lower(`${test.skSeed}${test.skPrf}${test.pkSeed}`),
      tcId: test.tcId,
    }))

  // One case per group (deterministic or hedged, external or internal
  // interface) for the fast sets. Signing with a small set takes seconds, so
  // only the two 128-bit small sets sign, once each.
  const groups = vectors.sigGen.filter((group) => {
    if (!small) return true
    if (name === 'SHA2-128s')
      return group.deterministic && group.signatureInterface === 'external'
    if (name === 'SHAKE-128s')
      return !group.deterministic && group.signatureInterface === 'internal'
    return false
  })
  const sigGen = groups.map((group) => {
    const test = [...group.tests].sort(byMessage)[0]!
    return {
      context: lower(test.context ?? ''),
      deterministic: group.deterministic,
      internal: group.signatureInterface === 'internal',
      message: lower(test.message),
      privateKey: lower(test.sk),
      random: lower(test.additionalRandomness ?? ''),
      signatureSha256: crypto
        .createHash('sha256')
        .update(Buffer.from(String(test.signature), 'hex'))
        .digest('hex'),
      tcId: test.tcId,
    }
  })

  // Every failure reason once, for the 128-bit sets, whose signatures are the
  // smallest. The interface alternates between reasons.
  const cases = vectors.sigVer
    .flatMap((group) =>
      group.tests.map((test): Test & { internal: boolean } => ({
        ...test,
        internal: group.signatureInterface === 'internal',
      })),
    )
    .sort(byMessage)
  const reasons = n128 ? [...new Set(cases.map((test) => test.reason))] : []
  const sigVer = reasons.map((reason, i) => {
    const test = cases.find(
      (test) => test.reason === reason && test.internal === (i % 2 === 1),
    )!
    return {
      context: lower(test.context ?? ''),
      internal: test.internal,
      message: lower(test.message),
      publicKey: lower(test.pk),
      reason: test.reason,
      signature: lower(test.signature),
      tcId: test.tcId,
      valid: test.testPassed,
    }
  })

  out[name] = { keyGen, sigGen, sigVer }
}

fs.writeFileSync(
  path.join(import.meta.dirname, 'acvp.json'),
  `${JSON.stringify(out, null, 1)}\n`,
)
