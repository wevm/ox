---
'ox': patch
---

Added TIP-1190 SLH-DSA-SHAKE-128s (`0x06`) support across `ox/tempo` and `ox/zod/tempo` (signature envelopes that sign each role's 32-byte digest with pure-mode FIPS 205, `configV0` owners, `KeyAuthorization` `slhDsa128` keys sent as `slhDsa128s` over RPC, and `slhDsa128` account simulations).
