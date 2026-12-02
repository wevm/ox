---
'ox': patch
---

Fixed `AbiParameters.decode` rejecting its own encoding of zero-width array elements or tuple components (such as `uint256[0][]` or `(string[0], uint256[0])`) that end at the end of the data.
