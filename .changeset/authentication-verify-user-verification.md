---
'ox': patch
---

Added a `userVerification` option to `Authentication.verify` (default `'required'`). `metadata.userVerificationRequired` no longer decides whether the UV flag is checked.

```diff
Authentication.verify({
  challenge,
  metadata,
  publicKey,
  signature,
+ userVerification: 'preferred', // to accept assertions without user verification
})
```
