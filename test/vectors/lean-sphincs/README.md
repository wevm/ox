# leanSPHINCS vectors

EthLib's leanSPHINCS test vectors, vendored verbatim from
`tests/cryptography/sphincs/` of ethereum/EthLib at
`c4474ed422d83b6b735ef802ee43960abe1b788f`, the commit EIP-8504 pins:
4 `key_gen`, 5 `sign` and 26 `verify` cases, with their `format.md` files.
`sha256sum -c SHA256SUMS` checks them against EthLib's own hashes.

The `key_gen_known_answer` and `sign_known_answer` cases are the known answer
of an independent implementation, leanVM's `lean_sphincs` crate; EthLib's code
produced the others.

`src/core/_test/LeanSphincs.lean.vectors.test.ts` checks `LeanSphincs`
against every case, beside the vectors `lake exe vectors` computes with the
vendored EthLib specification in `proofs/lean` on ox's `main` branch
(`test/vectors/lean/lean-sphincs.json`).

- Source: https://github.com/ethereum/EthLib/tree/c4474ed422d83b6b735ef802ee43960abe1b788f/tests/cryptography/sphincs
- License: CC0-1.0
