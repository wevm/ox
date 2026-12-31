---
"ox": patch
---

Fixed `Bytes.toString` and `Hex.toString` returning `"\u0000"` instead of an empty string for an all-zero value when `size` is set.
