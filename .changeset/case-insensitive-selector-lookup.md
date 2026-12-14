---
"ox": patch
---

Fixed `AbiItem.fromAbi`, `AbiFunction.fromAbi`, `AbiError.fromAbi`, `AbiEvent.fromAbi`, `AbiFunction.decodeData`, `AbiEvent.decode`, `AbiEvent.decodeLog`, and `AbiEvent.extractLogs` to match selectors and selector topics with uppercase hex.
