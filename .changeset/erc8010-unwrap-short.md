---
'ox': patch
---

Fixed `SignatureErc8010.unwrap` throwing a native `SyntaxError` instead of `SignatureErc8010.InvalidWrappedSignatureError` for a wrapped signature shorter than its length word and magic bytes.
