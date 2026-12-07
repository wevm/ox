---
"ox": minor
---

Added `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` modules (backed by `@noble/post-quantum`) and TIP-1190 SLH-DSA-SHAKE-128s (`0x06`) support across `ox/tempo` and `ox/zod/tempo` (signature envelopes, `configV0` owners, `KeyAuthorization` `slhDsa128` keys sent as `slhDsa128s` over RPC, `slhDsa128` account simulations, and all TIP-1190 signing roles).
