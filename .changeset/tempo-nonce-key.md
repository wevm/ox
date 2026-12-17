---
"ox": patch
---

Added `NonceKey` (in `ox/tempo`) with `from`, `assert` and `validate`. `NonceKey.from` derives a deterministic 192-bit nonce key from a seed, so it never uses the subblock prefix (`0x5b`) that Tempo reserves. `TransactionRequest.toRpc` now throws `NonceKey.ReservedPrefixError` for a nonce key with that prefix.
