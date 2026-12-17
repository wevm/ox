---
"ox": patch
---

Fixed `SignatureErc8010.unwrap` rounding an authorization `chainId` above `Number.MAX_SAFE_INTEGER` instead of throwing `Hex.IntegerOutOfRangeError`.
