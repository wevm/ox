---
"ox": patch
---

Fixed `Siwe.createMessage` to throw for a `chainId` that is negative or not a safe integer, `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, both to keep an empty `statement` and `requestId`, and added a `chainId` option to `Siwe.validateMessage`.
