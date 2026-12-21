---
"ox": patch
---

Fixed `promise.withTimeout` classifying a caller-aborted `AbortError` as `Promise.TimeoutError`.
