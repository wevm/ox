# slhdsa-c

This directory contains the portable-C subset of slhdsa-c needed by Ox's
SLH-DSA WASM implementation.

- Repository: https://github.com/pq-code-package/slhdsa-c
- Commit: `dbfe42e6b0268ba31d568166550ee5bffa3be67d` (upstream has no tags yet)
- License: Apache-2.0 OR ISC OR MIT, in `LICENSE`

`README.md` is the upstream readme; this file documents the vendoring.

Ox compiles `slh_dsa.c`, `slh_sha2.c`, `slh_shake.c`, and the bundled SHA-2 and
SHA-3 sources, and calls only the deterministic-input API: `slh_keygen_internal`,
`slh_sign`, `slh_sign_internal`, `slh_verify`, and `slh_verify_internal`.
Randomness crosses the WASM boundary explicitly, so `slh_keygen`'s RBG callback
is never referenced. `slh_prehash.c` is omitted: it selects the prehash by name
(`strcmp`, `stdio.h`), so `wasm/src/slhdsa.c` formats the FIPS 205 Algorithm 23
message itself. The `test/`, `proofs/`, `integration/`, `nix/`, and build files
are omitted. Unused parameter sets are dropped by `--gc-sections`.

Upstream still marks the library as work in progress. Ox checks it byte for byte
against `@noble/post-quantum` in `src/wasm/_test/SlhDsa*.test.ts`.

## Checksums

```text
f5f353e7c2308465c5e82021a06acfba74d3d5e70d13e4af8226e9051a25ce2c  LICENSE
81aad34021ccd51b479637c316a5a4701bfeffe18c73f08bef2f8f12d294aeb3  README.md
4f90b426dc23e18b36ac8f4b9ef43cecb66c82d70ece15b43f16577b2fde536d  cbmc.h
bf40bd38691272a7751639a65b1bf1dd086e710f8d74db725035590ed1243111  plat_local.h
5549450700247929989511f388b7e494f27fd091c5c6d7d06e8b872f7865cc9f  sha2_256.c
32ea1034e09e4879ad3326ff7ac810feb17756867e380508e8fc499984098e96  sha2_512.c
4315f4891acfdcadfdc220770fd3a8a080aec94f6346eec9d8badbea1bb3a6ba  sha2_api.h
27c366ba3fe34c48f415071a2af68bc91b18384c35b8bd4efdc87428c91ae519  sha3_api.c
fe8a8749e8aababb121cb317f6fb3643bde1c4b69b62d35d07e3443f3d957ae8  sha3_api.h
119ece300472413bc0efd120b1fde181113dd44b3ebdd6073959ec6626c714cc  sha3_f1600.c
75a5ed6b5636e013471190efa88ccdd3d39fb2e12fe51e8ba22a4d158980a98c  slh_adrs.h
306430bf2475600c5b82dcf663f9df0bef612bdf444cd70517aabac7cf32d7d4  slh_dsa.c
cce0d50708185920271faa88309c1cb9480a71096cf6f5169298d6e493d8f421  slh_dsa.h
d848f41c5f5ac2b911d077209da0f9fb313ffcc8865c55b43dd09cdfce009ac7  slh_param.h
1c541614e6eb3ce2699c5f8f6a1d32cc798561fcf5c0492b39ec9373c7f13041  slh_sha2.c
a212b05e9c01dc4404c5af170b19c8b19d1bbcf3f77e661fb43dd816ad351339  slh_shake.c
7cf5a5dd7ebc76dd3f576606c6936486945feb59750483fc3b2aacd2b901d210  slh_sys.h
0c87ae009a76c07f3c0c066b2d255e5f6cb18e6f38f7df3d805e395d37ef96b0  slh_var.h
```

## Updating

Check out the intended upstream commit, then replace the files above with their
matching upstream paths. Update the commit and checksums above, run
`pnpm wasm:build --target=slhdsa`, and inspect the source and artifact diffs
before running `pnpm wasm:check` and the `src/wasm/_test/SlhDsa*` suites.
