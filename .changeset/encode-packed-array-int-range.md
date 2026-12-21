---
"ox": patch
---

Fixed `AbiParameters.encodePacked` to throw `Hex.IntegerOutOfRangeError` for integer array elements outside their declared width.
