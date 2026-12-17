---
"ox": patch
---

Fixed `Siwe.createMessage` to throw for a `chainId` that is negative or not a safe integer, `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, both to keep an empty `statement` and `requestId`, added a `chainId` option to `Siwe.validateMessage`, fixed `Siwe.validateMessage` skipping the `address`, `domain`, `nonce` and `scheme` checks when the expected value was an empty string, fixed `Siwe.createMessage` writing an `issuedAt`, `expirationTime` or `notBefore` outside the years `0000` to `9999` as a date-time that `Siwe.parseMessage` cannot read, and fixed `Siwe.createMessage` accepting a `requestId` with `U+2028` or `U+2029`, which `Siwe.parseMessage` cannot read back.
