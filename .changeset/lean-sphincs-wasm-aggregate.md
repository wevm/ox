---
"ox": patch
---

Removed the experimental `LeanSphincs` slot from `Engine.install` and `Engine.engine` in `ox/wasm`, since it alone needs WASM SIMD, so install it with `LeanSphincs.engine()` instead.
