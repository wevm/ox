---
"ox": patch
---

Fixed `TransactionReceipt.toRpc` dropping `blobGasPrice` and `blobGasUsed` when they are zero.
