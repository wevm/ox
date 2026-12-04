/**
 * Extracts `evm.json` from sphincs.art's Solidity verifier tests.
 *
 * Usage: `node test/vectors/lean-sphincs/extract.ts <sphincs.art checkout>`
 *
 * @module
 */
import * as fs from 'node:fs'
import * as path from 'node:path'

const root = process.argv[2]
if (!root) throw new Error('usage: extract.ts <sphincs.art checkout>')

const lines: string[] = []
for (const code of ['Signer', 'Compact'])
  for (const lifetime of [24, 26, 28, 30, 32])
    for (const shape of ['P', 'U']) {
      const verifier = `${code}${shape}${lifetime}`
      const source = fs.readFileSync(
        path.join(root, 'evm/test', `${verifier}.t.sol`),
        'utf8',
      )
      const accepted =
        /check\("(\w+)", (0x[0-9a-f]{64}), (0x[0-9a-f]{64}),\s*hex"([0-9a-f]*)"\)/g
      const rejected =
        /\(v\.verify, \((0x[0-9a-f]{64}), (0x[0-9a-f]{64}),\s*hex"([0-9a-f]*)"\)\)\);\s*require\(!ok, "(\w+): accepted"\)/g
      const cases = [
        ...[...source.matchAll(accepted)].map((match) => ({
          case: match[1]!,
          index: match.index,
          payload: match[3]!,
          publicKey: match[2]!,
          signature: `0x${match[4]}`,
          valid: true,
        })),
        ...[...source.matchAll(rejected)].map((match) => ({
          case: match[4]!,
          index: match.index,
          payload: match[2]!,
          publicKey: match[1]!,
          signature: `0x${match[3]}`,
          valid: false,
        })),
      ].sort((a, b) => a.index - b.index)
      for (const { index: _, ...vector } of cases)
        lines.push(
          JSON.stringify({
            case: vector.case,
            code: code.toLowerCase(),
            lifetime,
            payload: vector.payload,
            publicKey: vector.publicKey,
            shape: shape === 'P' ? 'pruned' : 'layered',
            signature: vector.signature,
            valid: vector.valid,
            verifier,
          }),
        )
    }

fs.writeFileSync(
  path.join(import.meta.dirname, 'evm.json'),
  `[\n${lines.join(',\n')}\n]\n`,
)
