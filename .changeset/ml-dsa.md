---
"ox": patch
---

Added `MlDsa44`, `MlDsa65`, and `MlDsa87` (FIPS 204 ML-DSA) with `createKeyPair`, `fromMnemonic`, `fromPrf`, `fromSeed`, `getPublicKey`, `randomPrivateKey`, `sign`, and `verify`, plus WASM implementations of each in `ox/wasm` backed by mldsa-native, all giving the same keys and signatures as Ox 1.x.
