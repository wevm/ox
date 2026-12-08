---
"ox": patch
---

Added WASM `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` engines to `ox/wasm`, backed by slhdsa-c, which `Engine.install` from `ox/wasm` now installs. Payloads over 1 MiB run on Ox's default implementation, since WASM memory never shrinks once grown.
