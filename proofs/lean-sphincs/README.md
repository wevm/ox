# leanSPHINCS oracle

`LeanSphincs` (`src/core/LeanSphincs.ts`, `wasm/src/leansphincs.c`) implements
`formal/Scheme/Spec.lean` of
[ethereum/lean-sphincs](https://github.com/ethereum/lean-sphincs) at
`34833cf9c75a5b9c8ee385e7a776ac05d3387583`. That repository's theorems are
stated about `Spec.scheme`, the definitions in that file:

| Theorem (`formal/Statements/`) | Property |
| --- | --- |
| `correctness` | A signature verifies, except with probability `q² / 2^436`. |
| `unforgeabilityStandardUsers`, `unforgeabilityAutomatedUsers` | 159 bits of single-user SUF-CMA security for up to 130,687 and 33,981,680 signing requests. |
| `fixedCostsStandardUsers`, `fixedCostsAutomatedUsers` | Key generation and verification costs in calls of Keccak-f[1600]. |

The Spec is executable: run over Keccak-f[1600], it computes keys and
signatures. This package compiles it into `oracle`, a program that answers
`keygen`, `sign` and `verify` requests, one per line. It depends on Mathlib and
VCVio through lean-sphincs, which `proofs/lean` does not allow, so it is a
package of its own.

`vectors.ts` runs the oracle and writes `test/vectors/lean-sphincs/spec.json`:

- the keys of 4 seeds, 2 of the standard profile (one is the known answer of
  `formal/Tests/Spec.lean`) and 2 with smaller kept trees (`b = 4`, `b = 7`),
  and 6 signatures, all computed by the Spec;
- an automated key and signature computed by leansphincs-rs, since the Spec
  takes hours for an automated key, and the Spec's verdict on the signature;
- the Spec's verdict on a signature with one bit flipped in each region, on
  another payload and public key, and at the wrong lengths.

`src/core/_test/LeanSphincs.lean.vectors.test.ts` checks the TypeScript, the
C in `ox/wasm` and the `ox/node` binding against every vector.

`fuzz.ts` fuzzes all three against the oracle: `keygen` of random seeds with
up to `2^3` kept leaves, and `verify` of signatures, payloads and public keys
with random edits.

## leansphincs-rs

`rust/` wraps [leansphincs-rs](https://github.com/symbolicsoft/leansphincs-rs),
an independent implementation of the same Spec, as a second oracle with the
same requests for the two profiles. leansphincs-rs `4668945` still has the
parameters before ethereum/lean-sphincs#90 (`N = 18`, FORS 16×10), so
`rust/leansphincs-rs` vendors it with that change's parameters: `N`, `K`, `V`,
`T`, the hypertree, the message length, `FRAME`, the digest's index bits, the
key-derivation padding and the automated profile. It matches the known answers
of `formal/Tests/Spec.lean`. Depend on leansphincs-rs again once it moves to
these parameters. It
signs in milliseconds, so it covers what the Lean oracle is too slow for:
`src/node/_test/LeanSphincs.fuzz.ts`, a property test in the CI fuzz job, builds it with `cargo` and checks that every
engine signs random payloads under random seeds and verifies edited signatures
exactly as it does. leansphincs-rs and `ox/wasm` also compute the same
automated key and signature for the vectors' seed.

```sh
source ~/.elan/env
cd proofs/lean-sphincs
lake exe cache get   # Mathlib's prebuilt files
lake build oracle    # VCVio and lean-sphincs build from source: about an hour
cd ../.. && node --import tsx proofs/lean-sphincs/vectors.ts   # about 30 minutes
node wasm/native/leansphincs/build.ts && node --import tsx proofs/lean-sphincs/fuzz.ts 5000
```

The Spec takes about a minute per standard key and five minutes per
signature, most of it in the randomizer search.

**Not covered:** no theorem links the TypeScript or the C to the Spec; the
vectors and fuzzing do. The oracle trusts the Lean compiler and the Spec's own
Keccak-f[1600], which `formal/Tests` checks against known answers.
