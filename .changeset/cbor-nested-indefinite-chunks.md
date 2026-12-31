---
"ox": patch
---

Fixed `Cbor.decode` to throw `Cbor.InvalidIndefiniteLengthChunkError` when a chunk of an indefinite-length byte or text string is itself an indefinite-length string, as chunks must have definite lengths (RFC 8949, Section 3.2.3).
