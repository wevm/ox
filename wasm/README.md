# WASM

C sources for the WASM artifacts the 0.x line ships, other than the TIP-1022
miner, which has its own `scripts/build-mine-wasm.ts`.

| target   | artifact                           | consumed by                                                                  |
| -------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `slhdsa` | `src/wasm/internal/slhdsa.wasm.ts` | `src/wasm/SlhDsa*.ts` (`ox/wasm` `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, `SlhDsaShake256s`)       |
| `leansphincs` | `src/wasm/internal/leansphincs.wasm.ts` | `src/wasm/LeanSphincs.ts` (`ox/wasm` `LeanSphincs`) |

The 0.x line has no pinned WASM toolchain. `slhdsa` and `leansphincs` are
built on `main` with its reproducible toolchain, and these sources are copied
from there byte for byte. To rebuild, copy the target's sources
(`wasm/src/slhdsa.c`, `wasm/shim/slhdsa`, and `wasm/vendor/slhdsa-c`, or
`wasm/src/leansphincs.c` and `wasm/src/keccak_f1600.h`) into a `main`
checkout, run `pnpm wasm:build --target=<target>`, and copy the generated
module back. The module body below its header comment must be unchanged.

`native/leansphincs/build.ts` compiles the same `leansphincs.c` into the
Node-API binding that `ox/node` `LeanSphincs` loads.

`vendor/slhdsa-c/README.ox.md` documents the vendored upstream commit and
checksums.
