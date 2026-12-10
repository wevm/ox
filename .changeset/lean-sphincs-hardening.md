---
"ox": patch
---

Hardened the experimental `LeanSphincs` engines, which now wipe secret WOTS chain values from the stack, read each seed, payload and signing-key profile once even when another thread writes them, reject non-integer heights in the `ox/node` binding, and keep no shared dispatch state across worker threads.
