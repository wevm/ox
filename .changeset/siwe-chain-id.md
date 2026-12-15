---
"ox": patch
---

Fixed `Siwe.createMessage` to throw for a `chainId` that is not a safe integer and `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, added a `chainId` option to `Siwe.validateMessage`, and fixed `Siwe.createMessage` accepting a `requestId` with `U+2028` or `U+2029`, which `Siwe.parseMessage` cannot read back.
