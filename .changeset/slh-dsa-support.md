---
"ox": minor
---

Added `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` modules (backed by `@noble/post-quantum`) and TIP-1190 SLH-DSA support across `ox/tempo` (the SLH-DSA-SHAKE-128s `0x06` signature envelope, `KeyAuthorization` `slhDsa128` keys, and all TIP-1190 signing roles).
