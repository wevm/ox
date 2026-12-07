---
'ox': patch
---

Added `createSigner` to the SLH-DSA modules: a signer holds one private key, or the seed `fromSeed` derives it from, for repeated signing. With `FastSlhDsa` from `ox/node` installed, a signer checks the key against `PK.root` and builds its multi-threaded signer once instead of on every signature, and a signer from a seed skips the separate check because key generation computes `PK.root` itself.
