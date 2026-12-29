---
"ox": patch
---

Fixed `AbiParameters.encodePacked` silently encoding a fixed-size array whose length does not match its type instead of throwing `AbiParameters.ArrayLengthMismatchError`.
