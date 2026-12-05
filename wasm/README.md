# WASM

C sources for the WASM artifacts the 0.x line ships, other than the TIP-1022
miner, which has its own `scripts/build-mine-wasm.ts`.

| target   | artifact                           | consumed by                                                                  |
| -------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `slhdsa` | `src/wasm/internal/slhdsa.wasm.ts` | `src/wasm/SlhDsa*.ts` (`ox/wasm` `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaShake256s`)       |
| `mldsa87` | `src/wasm/internal/mldsa87.wasm.ts` | `src/wasm/MlDsa87.ts` (`ox/wasm` `MlDsa87`) |

The 0.x line has no pinned WASM toolchain. `slhdsa` is built on `main` with
its reproducible toolchain, and these sources are copied from there byte for
byte. To rebuild, copy `wasm/src/slhdsa.c`, `wasm/shim/slhdsa`, and
`wasm/vendor/slhdsa-c` into a `main` checkout, run
`pnpm wasm:build --target=slhdsa`, and copy the generated module back. The
module body below its header comment must be unchanged.

`vendor/slhdsa-c/README.ox.md` documents the vendored upstream commit and
checksums.
