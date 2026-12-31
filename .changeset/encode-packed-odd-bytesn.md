---
"ox": patch
---

Changed `AbiParameters.encodePacked` to left-pad an odd-length `bytesN` value with a zero nibble before checking its width, so `0xabc` encodes as `bytes2` `0x0abc` instead of throwing `AbiParameters.BytesSizeMismatchError`.
