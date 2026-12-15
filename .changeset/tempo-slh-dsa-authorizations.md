---
"ox": patch
---

Allowed direct SLH-DSA-SHAKE-128s (`0x06`) signers in Tempo `AuthorizationTempo` entries (TIP-1190), so `AuthorizationTempo.from`, `toTuple`, `fromTuple`, `toRpc`, `fromRpc`, and transactions carrying such an authorization no longer throw `SignatureEnvelope.InvalidApprovalError`.
