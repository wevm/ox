import type * as Bytes from '../Bytes.js'
import * as Errors from '../Errors.js'

/**
 * The WebAssembly leanSPHINCS module of `leanSphincs.wasm.ts`, instantiated
 * once, with the three primitives `LeanSphincs.wasm` runs on.
 *
 * The private key crosses into the module's memory as `SK.seed`; every
 * function zeroes the region it used before returning.
 */

type Exports = {
  heap_base(): number
  leansphincs_get_public_key(seed: number, publicKey: number): void
  leansphincs_sign(seed: number, payload: number, signature: number): number
  leansphincs_verify(
    publicKey: number,
    payload: number,
    signature: number,
  ): number
  memory: WebAssembly.Memory
  zero(pointer: number, length: number): void
}

/** The primitives, over bytes whose lengths the caller has checked. */
export type Primitives = {
  getPublicKey(seed: Bytes.Bytes): Bytes.Bytes
  sign(payload: Bytes.Bytes, seed: Bytes.Bytes): Bytes.Bytes
  verify(
    signature: Bytes.Bytes,
    payload: Bytes.Bytes,
    publicKey: Bytes.Bytes,
  ): boolean
}

const signatureSize = 7740
const pageSize = 65_536

let loading: Promise<Primitives> | undefined

/**
 * Compiles the module once; a failed attempt is retried on the next call.
 *
 * @internal
 */
export function load(): Promise<Primitives> {
  loading ??= instantiate().catch((error) => {
    loading = undefined
    throw error
  })
  return loading
}

async function instantiate(): Promise<Primitives> {
  // Loaded on demand, so the 29 kB of base64 stays out of bundles that never
  // call `LeanSphincs.wasm`.
  const { wasmBase64 } = await import('./leanSphincs.wasm.js')
  const { instance } = await WebAssembly.instantiate(decode(wasmBase64), {})
  const exports = instance.exports as unknown as Exports
  const base = exports.heap_base()

  function memory(size: number): Uint8Array {
    const required = base + size
    const available = exports.memory.buffer.byteLength
    if (available < required)
      exports.memory.grow(Math.ceil((required - available) / pageSize))
    return new Uint8Array(exports.memory.buffer)
  }

  return {
    getPublicKey(seed) {
      const view = memory(64)
      view.set(seed, base)
      try {
        exports.leansphincs_get_public_key(base, base + 32)
        return view.slice(base + 32, base + 64)
      } finally {
        exports.zero(base, 64)
      }
    },
    sign(payload, seed) {
      const view = memory(64 + signatureSize)
      view.set(seed, base)
      view.set(payload, base + 32)
      try {
        // EIP-8504 puts the chance of this below `exp(-2^18)`.
        if (exports.leansphincs_sign(base, base + 32, base + 64) !== 1)
          throw new Errors.BaseError(
            'No admissible WOTS+C encoding in 2^32 counters.',
          )
        return view.slice(base + 64, base + 64 + signatureSize)
      } finally {
        exports.zero(base, 64 + signatureSize)
      }
    },
    verify(signature, payload, publicKey) {
      const view = memory(64 + signatureSize)
      view.set(publicKey, base)
      view.set(payload, base + 32)
      view.set(signature, base + 64)
      try {
        return exports.leansphincs_verify(base, base + 32, base + 64) === 1
      } finally {
        exports.zero(base, 64 + signatureSize)
      }
    },
  }
}

function decode(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined')
    return new Uint8Array(Buffer.from(base64, 'base64'))
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}
