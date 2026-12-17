---
"ox": patch
---

Fixed `AbiEvent.decode` and `AbiEvent.decodeLog` to try each event sharing the log's selector (such as the ERC-20 and ERC-721 `Transfer`), `AbiEvent.extractLogs` and `AbiEvent.assertArgs` to match `tuple` and array arguments and uppercase indexed `string` and `bytes` topics, and `AbiItem.getSignature` and the `getSelector` functions to drop the `tuple` keyword.
