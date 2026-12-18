---
"ox": patch
---

Fixed `Bloom.validate` to return `false` for non-hex or odd-length values, so `Bloom.contains` and `Bloom.prepare` throw `Bloom.InvalidBloomError` for them instead of `Hex.InvalidHexValueError` or `Hex.InvalidLengthError`.
