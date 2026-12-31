---
"ox": patch
---

Added `blockTimestamp` to `TransactionReceipt`, which `TransactionReceipt.fromRpc` converts to a `bigint` and `TransactionReceipt.toRpc` converts back.
