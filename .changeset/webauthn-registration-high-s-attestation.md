---
"ox": patch
---

Fixed `Registration.verify` in `ox/webauthn` rejecting a valid packed self attestation whose signature has a high `s`.
