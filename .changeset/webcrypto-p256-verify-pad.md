---
'ox': patch
---

Fixed `WebCryptoP256.verify` to left-pad `r` and `s` shorter than 32 bytes, as `P256.verify` does.
