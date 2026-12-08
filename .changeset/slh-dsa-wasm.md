---
'ox': patch
---

Added an `ox/wasm` entrypoint with WASM `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` implementations, backed by slhdsa-c, that `install()` routes every later SLH-DSA key generation, signature, and verification through.

Payloads over 1 MiB run on Ox's default implementation, since WASM memory never shrinks once grown.
