---
"ox": patch
---

Fixed `UserOperation.hash` for EntryPoint v0.9 to exclude a paymaster signature that is still encoded at the end of `paymasterData`, as returned by `UserOperation.fromPacked`.
