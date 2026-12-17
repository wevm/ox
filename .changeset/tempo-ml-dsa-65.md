---
"ox": patch
---

Added [TIP-1193](https://tips.sh/1193) ML-DSA-65 (`0x0a`) signatures to `ox/tempo` and `ox/zod/tempo`, accepted wherever SLH-DSA-SHAKE-128s signatures are: as standalone senders, configurable account owner approvals, Keychain V2 access keys (`SignatureType = 5`), key authorization roots, and authorization list entries, with `SignatureEnvelope.deriveMlDsa65Address` for their Tempo addresses.
