---
"ox": patch
---

Fixed `Hex.slice` and `Bytes.slice` with `strict: true` skipping the end offset check when `start` is omitted, so an `end` past the value's size now throws `SliceOffsetOutOfBoundsError` instead of returning the value.
