---
"ox": patch
---

Fixed `AbiItem.getSignature`, `AbiItem.getSignatureHash` and `AbiItem.getSelector` (and so `AbiFunction.getSelector`, `AbiEvent.getSelector` and `AbiError.getSelector`) keeping the `uint` and `int` aliases instead of expanding them to `uint256` and `int256`, so `AbiItem.getSelector('function transfer(address to, uint amount)')` returned `0x6cb927d8` instead of `0xa9059cbb`.
