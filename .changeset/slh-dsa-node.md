---
'ox': patch
---

Added an `ox/node` entrypoint with `node:crypto` implementations of `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` that `install()` routes signing (always with fresh randomness), pure verification, and random key generation through on Node.js 24.8 and later.
