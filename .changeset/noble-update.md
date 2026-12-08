---
"ox": patch
---

Updated `@noble/ciphers`, `@noble/curves` and `@noble/hashes` to 2.5.0 and `@noble/post-quantum` to 0.8.0. `MlDsa44.verify`, `MlDsa65.verify` and `MlDsa87.verify` keep returning `false` for wrong-length signatures, which `@noble/post-quantum` 0.8 now throws on.
