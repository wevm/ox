---
"ox": patch
---

Fixed `TypedData.assert`, `TypedData.validate`, and the `TypedData` hashing functions to strip array suffixes from a type in time linear in the length of the type.
