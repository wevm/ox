---
'ox': patch
---

Fixed `AccessList.fromTupleList` and `AccessList.toTupleList` accepting 32-byte storage keys that are odd-length, contain non-hex characters, or lack the `0x` prefix.
