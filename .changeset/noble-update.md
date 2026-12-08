---
"ox": patch
---

Updated `@noble/ciphers`, `@noble/curves` and `@noble/hashes` to 2.5.0 and `@noble/post-quantum` to 0.8.0, and raised the minimum `typescript` peer version to 5.7, which those releases require. `MlDsa44.verify`, `MlDsa65.verify` and `MlDsa87.verify` keep returning `false` for wrong-length signatures, which `@noble/post-quantum` 0.8 now throws on. The WebAuthn PRF input types (`PrfExtension`, `PrfValues`) no longer accept explicit `undefined` on optional properties, so they stay assignable to the DOM's `CredentialCreationOptions` and `CredentialRequestOptions` under `exactOptionalPropertyTypes`.
