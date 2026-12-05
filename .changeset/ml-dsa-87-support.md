---
"ox": minor
---

Added `MlDsa87` (FIPS 204 ML-DSA-87) and TIP-1193 ML-DSA-87 support to `ox/tempo`: the `0x0a` (`mlDsa87`) signature envelope, `SignatureEnvelope.deriveMlDsa87Address`, `SignatureEnvelope.deriveMlDsa87OwnerId`, `SignatureEnvelope.getMlDsa87SignPayload` (pure ML-DSA-87 over `SHA-512(X)` with the TIP-1190 role contexts), `configV0` owner approvals, Keychain V2 access keys (`SignatureType::MlDsa87 = 5`), and `AccountConfig.mlDsa87SignatureBytes`.
