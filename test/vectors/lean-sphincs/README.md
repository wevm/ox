# leanSPHINCS EVM vectors

`evm.json` holds the 90 signatures that sphincs.art's Solidity verifiers are
tested against, one per line: for each of the 20 verifiers (`SignerP24` …
`CompactU32`), a signature from the Python reference (`python`), one from the
Rust crate (`rust`, signer verifiers only), and three the tests expect to be
rejected (`python_off_sum`, `python_root_bit0`, `python_root_bit127`).

`lake exe vectors` (in `proofs/lean`) evaluates the Lean model's verifier on
each of them and writes its verdicts to `test/vectors/lean/lean-sphincs.json`;
`src/core/_test/LeanSphincs.lean.vectors.test.ts` checks `LeanSphincs.verify`
against both.

- Source: https://github.com/TomWambsgans/sphincs.art/tree/8fdce4c5c1dabbf9f4ce5e267f1f3bdd3655658c/evm/test
- License: MIT OR Apache-2.0
- Extracted with `node test/vectors/lean-sphincs/extract.ts <sphincs.art checkout>`
- Vendored SHA-256: `0486117d9f3e0cc62688b46ef7f1759fe2990fd854bf756d028bd7d5f67d8606`
