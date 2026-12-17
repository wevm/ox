---
'ox': patch
---

Fixed `TypedData.assert`, `TypedData.validate`, `TypedData.getSignPayload` and `TypedData.hashStruct` accepting a non-string value for a `string` field. It was hashed as the text it converts to, so `5` signed as `"5"`, `{}` as `"[object Object]"` and `null` as `"null"`. It now throws `TypedData.InvalidStringError`, and `validate` returns `false`. A missing member is still hashed as `""`.
