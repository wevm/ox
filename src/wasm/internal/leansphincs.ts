import {
  instantiate,
  memoize,
  type Module as WasmModule,
} from './instantiate.js'
import { wasmBase64 } from './leansphincs.wasm.js'

export type Exports = {
  leansphincs_get_public_key(seed: number, publicKey: number): void
  leansphincs_sign(seed: number, payload: number, signature: number): number
  leansphincs_verify(
    publicKey: number,
    payload: number,
    signature: number,
  ): number
  zero(pointer: number, length: number): void
}

/** Instantiated leanSPHINCS module. */
export type Module = WasmModule<Exports>

/** Instantiates the leanSPHINCS module once. */
export const load = memoize(() => instantiate<Exports>(wasmBase64))
