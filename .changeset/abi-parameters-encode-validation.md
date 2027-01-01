---
"ox": patch
---

Fixed `AbiParameters.encode` accepting a non-string value for a `string` parameter, which it encoded as its string form (or as an empty string for `undefined`), and accepting a positional tuple value with the wrong number of components, which it truncated or failed on with an unrelated error. Both now throw.
