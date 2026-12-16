---
"ox": patch
---

Fixed `AbiError.encode`, `AbiError.getSelector` and `AbiItem.getSignatureHash` returning the `Panic(uint8)` selector (`0x25fba4f5`) for `AbiError.solidityPanic` instead of Solidity's `Panic(uint256)` selector (`0x4e487b71`).
