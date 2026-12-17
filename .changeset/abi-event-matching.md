---
"ox": patch
---

Fixed `AbiEvent.decode` to try each overload sharing the log's selector (such as the ERC-20 and ERC-721 `Transfer`), `AbiEvent.assertArgs` to match `tuple` and array arguments and uppercase indexed `string` and `bytes` topics, selector lookups in `AbiItem.fromAbi`, `AbiError.fromAbi`, and `AbiEvent.decode` to match uppercase hex, and `AbiItem.getSignature` and the `getSelector` functions to drop the `tuple` keyword.
