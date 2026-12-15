---
"ox": patch
---

Allowed direct SLH-DSA-SHAKE-128s (`0x06`, `slhDsa128`) signatures in `AuthorizationTempo` and its `ox/zod/tempo` schemas, so Tempo `authorizationList` entries signed by a [TIP-1190](https://tips.sh/1190) key now sign, serialize, convert to and from RPC, and verify.
