/**
 * ML-DSA-87 primitives a WASM implementation can stand in for. Inputs are
 * already validated and sized by `MlDsa87`.
 *
 * @internal
 */
export type Primitives = {
  getPublicKey(privateKey: Uint8Array): Uint8Array
  sign(
    payload: Uint8Array,
    privateKey: Uint8Array,
    options: {
      context?: Uint8Array | undefined
      extraEntropy: boolean | Uint8Array
    },
  ): Uint8Array
  verify(
    signature: Uint8Array,
    payload: Uint8Array,
    publicKey: Uint8Array,
    options: { context?: Uint8Array | undefined },
  ): boolean
}

/**
 * Primitives installed in place of the `@noble/post-quantum` defaults, such as
 * the WASM implementation from `ox/wasm`. Each primitive is resolved at call
 * time, so an install applies to every later call.
 *
 * @internal
 */
export const overrides: {
  MlDsa87?: Partial<Primitives> | undefined
} = {}
