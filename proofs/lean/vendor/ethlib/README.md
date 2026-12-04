# EthLib's leanSPHINCS, vendored

EIP-8504 specifies leanSPHINCS as the `Cryptography/Sphincs` module of
[ethereum/EthLib](https://github.com/ethereum/EthLib) at
`c4474ed422d83b6b735ef802ee43960abe1b788f`. That module is Lean and needs no
Mathlib, so these files are EthLib's own, copied unchanged from that commit
(CC0-1.0, `LICENSE`), at their original paths and module names:

- the specification, `EthLib.Cryptography.Sphincs` and the modules it imports
  (`Base.Bytes`, `Base.BigEndian`, `Hash.Keccak`, `HashSig`, `Merkle.Tree`,
  `Wots`);
- the proofs about it that need no Mathlib: `Proofs/Sphincs/` `Address`,
  `Constants`, `Correctness`, `Digest`, `Errors`, `Fors`, `Ots`, `Sign`, `Tree`
  and `Verify`, with the proof modules they import.

One file is changed: `Proofs/Wots.lean` keeps its first part, the lemmas about
hash chains and the counter search that `Correctness` needs, and drops its
random-oracle section and the two VCVio imports it needed. Nothing else in the
closure uses that section.

Not vendored: the security proofs (`Proofs/Sphincs/Security`,
`CodewordSearch`, `CodeSize`), which need Mathlib and VCVio, and the C exports.

`lake build` builds these files as the `EthLib` library, `Audit.lean` checks
their theorems with the project's, and `OxProofs/LeanSphincs/Vectors.lean`
runs `keyGen`, `sign` and `verify` to write `test/vectors/lean/lean-sphincs.json`.

To check the copy, from this directory:

```sh
git -C /path/to/EthLib checkout c4474ed422d83b6b735ef802ee43960abe1b788f
for f in $(find EthLib -name '*.lean'); do cmp -s "$f" "/path/to/EthLib/$f" || echo "$f"; done
```

which lists only `EthLib/Cryptography/Proofs/Wots.lean`.
