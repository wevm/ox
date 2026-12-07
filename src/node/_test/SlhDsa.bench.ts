import {
  SlhDsaSha2_128s,
  SlhDsaSha2_256s,
  SlhDsaShake128s,
  SlhDsaShake256s,
} from 'ox'
import { bench, describe } from 'vitest'
import { createDefaults } from '../../core/internal/slhDsa.js'
import * as WasmSha2_128s from '../../wasm/SlhDsaSha2_128s.js'
import * as WasmSha2_256s from '../../wasm/SlhDsaSha2_256s.js'
import * as WasmShake128s from '../../wasm/SlhDsaShake128s.js'
import * as WasmShake256s from '../../wasm/SlhDsaShake256s.js'
import * as NodeSha2_128s from '../SlhDsaSha2_128s.js'
import * as NodeSha2_256s from '../SlhDsaSha2_256s.js'
import * as NodeShake128s from '../SlhDsaShake128s.js'
import * as NodeShake256s from '../SlhDsaShake256s.js'

// The default (`@noble/post-quantum`), WASM (slhdsa-c), and node:crypto
// (OpenSSL) primitives for each parameter set. Signing is hedged, the one
// variant node:crypto implements. A noble signature takes seconds, so the slow
// cases run a fixed number of iterations instead of for a fixed time.
const slow = { iterations: 3, time: 0, warmupIterations: 1, warmupTime: 0 }
const payload = new Uint8Array(32)

for (const [name, core, wasmEngine, nodeEngine, n] of [
  ['SlhDsaSha2_128s', SlhDsaSha2_128s, WasmSha2_128s, NodeSha2_128s, 16],
  ['SlhDsaShake128s', SlhDsaShake128s, WasmShake128s, NodeShake128s, 16],
  ['SlhDsaSha2_256s', SlhDsaSha2_256s, WasmSha2_256s, NodeSha2_256s, 32],
  ['SlhDsaShake256s', SlhDsaShake256s, WasmShake256s, NodeShake256s, 32],
] as const) {
  const engines = {
    node: await nodeEngine.engine(),
    ox: createDefaults(core.noble, 2 * n),
    wasm: await wasmEngine.engine(),
  }
  const seed = new Uint8Array(3 * n).fill(1)
  const { publicKey, secretKey } = engines.wasm.keygen(seed)
  const signature = engines.wasm.sign(payload, secretKey, {
    extraEntropy: false,
  })

  describe(`${name}.keygen`, () => {
    bench('ox', () => void engines.ox.keygen(seed), slow)
    bench('ox/wasm', () => void engines.wasm.keygen(seed), slow)
  })

  describe(`${name}.randomSecretKey`, () => {
    bench('ox', () => void engines.ox.randomSecretKey(), slow)
    bench('ox/node', () => void engines.node.randomSecretKey(), slow)
    bench('ox/wasm', () => void engines.wasm.randomSecretKey(), slow)
  })

  describe(`${name}.sign`, () => {
    for (const [label, engine] of [
      ['ox', engines.ox],
      ['ox/node', engines.node],
      ['ox/wasm', engines.wasm],
    ] as const)
      bench(
        label,
        () => void engine.sign(payload, secretKey, { extraEntropy: true }),
        slow,
      )
  })

  describe(`${name}.verify`, () => {
    for (const [label, engine] of [
      ['ox', engines.ox],
      ['ox/node', engines.node],
      ['ox/wasm', engines.wasm],
    ] as const)
      bench(label, () => void engine.verify(signature, payload, publicKey, {}))
  })
}
