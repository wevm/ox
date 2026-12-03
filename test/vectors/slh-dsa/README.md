# SLH-DSA vectors

`acvp.json` is a subset of the NIST ACVP vectors for the twelve pure SLH-DSA
parameter sets of FIPS 205, read by `src/core/_test/SlhDsa.vectors.test.ts`.

- Source: the per-set files in
  [danrobinson/rust-pq `vectors/`](https://github.com/danrobinson/rust-pq/tree/ebe4aef4789e23ea22d8b6973c1e678a6778929d/vectors)
  at `ebe4aef4789e23ea22d8b6973c1e678a6778929d`. rust-pq extracted them from
  [usnistgov/ACVP-Server](https://github.com/usnistgov/ACVP-Server)
  (`gen-val/json-files/SLH-DSA-{keyGen,sigGen,sigVer}-FIPS205/internalProjection.json`),
  dropping the pre-hash groups.
- Regenerate: `node test/vectors/slh-dsa/extract.ts <rust-pq checkout>`.

The full corpus is about 40 MB and signing with the small (`s`) sets takes
seconds per signature, so the subset keeps, per set:

- **keyGen**: the first three cases (two for the `s` sets).
- **sigGen**: the shortest message of each of the four groups (deterministic or
  hedged, external or internal interface) for the `f` sets; one case for
  SHA2-128s and one for SHAKE-128s. The expected signature is replaced by its
  SHA-256.
- **sigVer**: for the four 128-bit sets, the shortest case of each of the seven
  outcomes (valid, modified message, modified `R`, `SIG_FORS` or `SIG_HT`, too
  short, too long), alternating the interface.

The rest of the corpus, and every set's signing, is covered by the differential
run against rust-pq (`scripts/differential/slhDsa.ts`).

Upstream SHA-256 of each source file:

```
8878aee732d5c428ac136f74956666649ae90a041f197e38bf72a41b7fc2df11  slh-dsa-sha2-128s.json
1aac6c65fe9ae34e8c784aeba421293d127ee847cdb2e2ea2f4fd1f9818b66e5  slh-dsa-sha2-128f.json
fd09210816bc9f162a44957947579071baea5edc25a32f772c498bfebd04754a  slh-dsa-sha2-192s.json
5f8084924e45b683fd153089fe6a856073877ab4a4f44086db22a568e01d8c1c  slh-dsa-sha2-192f.json
ac4b7ee6d9c43071b363e51aa94250c45e486e9e3de8c7bb4e02b606ce6da83d  slh-dsa-sha2-256s.json
3f9532139121df663c531deea7a47809da32fe98faed892114d851caa2e59bf2  slh-dsa-sha2-256f.json
eba91640daf129aa3361f73f46bbdb13a77ae6275c57db4fb5d616fc38b95f88  slh-dsa-shake-128s.json
5713dbcff3aa861c2ec0aaade41c8e60dedf16cf5adf4bab05d3e061fe0adaee  slh-dsa-shake-128f.json
8daf396cf846ffb2682073f1f4fba0e41589c504e076bfa60b209d208d7dc7cc  slh-dsa-shake-192s.json
4d2dcb4280cce9b73108f4e6009e35cbf97d8fa22c16d54ade20e231017d6ada  slh-dsa-shake-192f.json
eb2227c895140ccf0a87588ad4b3cb00a554f19bfc5b1cbdc0a36cd72c870fbe  slh-dsa-shake-256s.json
1fefd35890a0548b97454000e9ab568c322832efc2bf74d1d1623f3e93339fd4  slh-dsa-shake-256f.json
```
