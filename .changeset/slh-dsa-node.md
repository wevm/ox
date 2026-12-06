---
"ox": patch
---

Added `node:crypto` implementations of the `SlhDsaSha2_128s` and `SlhDsaShake256s` engine slots to `ox/node`, which always sign with fresh randomness and verify pure SLH-DSA in OpenSSL on Node.js 24.8 and later.
