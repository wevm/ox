---
'ox': patch
---

Added an `ox/node` entrypoint with `node:crypto` implementations of `SlhDsaSha2_128s`, `SlhDsaShake128s`, and `SlhDsaShake256s` that `install()` routes hedged signing, pure verification, and random key generation through on Node.js 24.8 and later.
