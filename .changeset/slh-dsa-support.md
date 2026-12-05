---
"ox": minor
---

Added `SlhDsaSha2_128s`, `SlhDsaShake128s`, and `SlhDsaShake256s` modules (backed by `@noble/post-quantum`) and full TIP-1190 SLH-DSA support across `ox/tempo` and `ox/zod/tempo` (SLH-DSA-SHAKE-128s `0x06` and SLH-DSA-SHAKE-256s `0x07` signature envelopes, `configV1` configurable accounts, `KeyAuthorization` `slhDsa128` keys, and all TIP-1190 signing roles).
