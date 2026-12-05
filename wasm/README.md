# WASM

C sources for the WASM artifacts the 0.x line ships, other than the TIP-1022
miner, which has its own `scripts/build-mine-wasm.ts`.

| target   | artifact                           | consumed by                                                                  |
| -------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `slhdsa` | `src/wasm/internal/slhdsa.wasm.ts` | `src/wasm/SlhDsa*.ts` (`ox/wasm` `SlhDsaSha2_128s`, `SlhDsaShake256s`)       |
| `mldsa87` | `src/wasm/internal/mldsa87.wasm.ts` | `src/wasm/MlDsa87.ts` (`ox/wasm` `MlDsa87`)                                      |

The 0.x line has no pinned WASM toolchain. `slhdsa` is built on `main` with
its reproducible toolchain, and these sources are copied from there byte for
byte. To rebuild, copy `wasm/src/slhdsa.c`, `wasm/shim/slhdsa`, and
`wasm/vendor/slhdsa-c` into a `main` checkout, run
`pnpm wasm:build --target=slhdsa`, and copy the generated module back. The
module body below its header comment must be unchanged.

`vendor/slhdsa-c/README.ox.md` documents the vendored upstream commit and
checksums.

`mldsa87` uses the same vendored mldsa-native as `main`'s `mldsa44` target, so
`wasm/vendor/mldsa-native`, `wasm/shim/mldsa` and `wasm/src/ox_rt.c` match
`main` byte for byte. `main` has no `mldsa87` target yet. To rebuild, copy
`wasm/src/mldsa87.c` into a `main` checkout, add this entry to `wasm/targets.ts`
next to `mldsa44`, and run `pnpm wasm:build --target=mldsa87`:

```ts
{
  defines: {
    MLD_CONFIG_CORE_API_ONLY: 1,
    MLD_CONFIG_NAMESPACE_PREFIX: 'mld87',
    MLD_CONFIG_NO_SUPERCOP: 1,
    MLD_CONFIG_PARAMETER_SET: 87,
  },
  includes: ['wasm/shim/mldsa', 'wasm/vendor/mldsa-native/mldsa'],
  initialMemory: 524_288,
  maxBytes: 49_152,
  maxMemory: 4_294_967_296,
  name: 'mldsa87',
  out: 'src/wasm/internal/mldsa87.wasm.ts',
  sources: [
    'wasm/src/mldsa87.c',
    'wasm/vendor/mldsa-native/mldsa/mldsa_native.c',
    'wasm/src/ox_rt.c',
  ],
  // ML-DSA-87 signing peaks at MLD_TOTAL_ALLOC_87_SIGN (108,224) bytes of
  // stack inside mldsa-native, plus the wrapper's expanded key pair.
  stackSize: 262_144,
},
```

The base64 body of `src/wasm/internal/mldsa87.wasm.ts` must match the rebuilt
module's.
