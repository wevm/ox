---
"ox": patch
---

Fixed `TypedData.assert`, `TypedData.validate`, `TypedData.getSignPayload`, and `TypedData.hashStruct` to throw `TypedData.InvalidStringError` for a non-string value in a `string` field instead of hashing the text it converts to.
