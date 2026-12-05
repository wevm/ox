---
'ox': patch
---

Fixed `Registration.create` (and `WebAuthnP256.createCredential`) failing when `getPublicKey()` returns `null` or a key the platform cannot import, as seen in Safari on iOS, by reading the public key from the attestation object's authenticator data, and stopped wrapping `Registration.CreateFailedError` in itself.
