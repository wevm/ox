import { MlDsa87, SlhDsaSha2_128s } from 'ox'
import { bench, describe } from 'vitest'
import * as WasmMlDsa87 from './MlDsa87.js'
import * as WasmSlhDsa from './SlhDsaSha2_128s.js'

// noble default vs the WASM implementations from `ox/wasm`. Each group runs the
// noble case first, then installs WASM for the second case.

const payload = new Uint8Array(32).fill(0x42)

const mlDsa = (() => {
  const privateKey = MlDsa87.fromPrf(new Uint8Array(32).fill(1), {
    as: 'Bytes',
  })
  const publicKey = MlDsa87.getPublicKey({ as: 'Bytes', privateKey })
  const signature = MlDsa87.sign({ as: 'Bytes', payload, privateKey })
  return { privateKey, publicKey, signature }
})()

const slhDsa = (() => {
  const privateKey = SlhDsaSha2_128s.fromPrf(new Uint8Array(32).fill(1), {
    as: 'Bytes',
  })
  const publicKey = SlhDsaSha2_128s.getPublicKey({ as: 'Bytes', privateKey })
  const signature = SlhDsaSha2_128s.sign({ as: 'Bytes', payload, privateKey })
  return { privateKey, publicKey, signature }
})()

const fast = { iterations: 200, time: 2_000 }
const slow = { iterations: 5, time: 0 }

function cases(
  name: string,
  run: () => void,
  install: () => Promise<void>,
  uninstall: () => void,
  options: { iterations: number; time: number },
) {
  describe(name, () => {
    bench('noble', run, { ...options, setup: uninstall })
    bench('wasm', run, {
      ...options,
      setup: install,
      teardown: uninstall,
    })
  })
}

cases(
  'MlDsa87.getPublicKey',
  () => MlDsa87.getPublicKey({ privateKey: mlDsa.privateKey }),
  WasmMlDsa87.install,
  WasmMlDsa87.uninstall,
  fast,
)
cases(
  'MlDsa87.sign',
  () => MlDsa87.sign({ payload, privateKey: mlDsa.privateKey }),
  WasmMlDsa87.install,
  WasmMlDsa87.uninstall,
  fast,
)
cases(
  'MlDsa87.verify',
  () =>
    MlDsa87.verify({
      payload,
      publicKey: mlDsa.publicKey,
      signature: mlDsa.signature,
    }),
  WasmMlDsa87.install,
  WasmMlDsa87.uninstall,
  fast,
)
cases(
  'SlhDsaSha2_128s.fromSeed (keygen)',
  () => SlhDsaSha2_128s.fromPrf(new Uint8Array(32).fill(2)),
  WasmSlhDsa.install,
  WasmSlhDsa.uninstall,
  slow,
)
cases(
  'SlhDsaSha2_128s.sign',
  () => SlhDsaSha2_128s.sign({ payload, privateKey: slhDsa.privateKey }),
  WasmSlhDsa.install,
  WasmSlhDsa.uninstall,
  slow,
)
cases(
  'SlhDsaSha2_128s.verify',
  () =>
    SlhDsaSha2_128s.verify({
      payload,
      publicKey: slhDsa.publicKey,
      signature: slhDsa.signature,
    }),
  WasmSlhDsa.install,
  WasmSlhDsa.uninstall,
  fast,
)
