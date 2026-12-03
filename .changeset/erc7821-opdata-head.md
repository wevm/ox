---
'ox': patch
---

Fixed `Execute.decodeData` and `Execute.decodeBatchOfBatchesData` to read `opData` only when the first head word is at least `0x40`, as `ERC7821.sol` does.
