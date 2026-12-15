---
"ox": patch
---

Fixed `Siwe.createMessage` to throw for a `chainId` that is not a safe integer and `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, and added a `chainId` option to `Siwe.validateMessage`.
