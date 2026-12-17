# WASM

C sources for the WASM artifacts the 0.x line ships, other than the TIP-1022
miner, which has its own `scripts/build-mine-wasm.ts`.

| target   | artifact                           | consumed by                                                                  |
| -------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `slhdsa` | `src/wasm/internal/slhdsa.wasm.ts` | `src/wasm/SlhDsa*.ts` (`ox/wasm` `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, `SlhDsaShake256s`)       |
| `leansphincs` | `src/wasm/internal/leansphincs.wasm.ts` | `src/wasm/LeanSphincs.ts` (`ox/wasm` `LeanSphincs`) |
| `mldsa44` | `src/wasm/internal/mldsa44.wasm.ts` | `src/wasm/MlDsa44.ts` (`ox/wasm` `MlDsa44`) |
| `mldsa65` | `src/wasm/internal/mldsa65.wasm.ts` | `src/wasm/MlDsa65.ts` (`ox/wasm` `MlDsa65`) |
| `mldsa87` | `src/wasm/internal/mldsa87.wasm.ts` | `src/wasm/MlDsa87.ts` (`ox/wasm` `MlDsa87`) |

The 0.x line has no pinned WASM toolchain. `slhdsa`, `leansphincs`, and the
`mldsa*` targets are built on `main` with its reproducible toolchain, and these
sources are copied from there byte for byte. To rebuild, copy the target's
sources (`wasm/src/slhdsa.c`, `wasm/shim/slhdsa`, and `wasm/vendor/slhdsa-c`;
`wasm/src/leansphincs.c` and `wasm/src/keccak_f1600.h`; or
`wasm/src/mldsa<set>.c`, `wasm/shim/mldsa`, and `wasm/vendor/mldsa-native`)
into a `main` checkout, run `pnpm wasm:build --target=<target>`, and copy the generated
module back. The module body below its header comment must be unchanged.

`native/leansphincs/build.ts` compiles the same `leansphincs.c` into the
Node-API binding that `ox/node` `LeanSphincs` loads.

`vendor/slhdsa-c/README.ox.md` and `vendor/mldsa-native/README.ox.md` document
the vendored upstream commits and checksums.
