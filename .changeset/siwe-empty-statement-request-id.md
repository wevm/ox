---
"ox": patch
---

Fixed `Siwe.parseMessage` and `Siwe.createMessage` to keep an empty `statement` and an empty `requestId`, which EIP-4361 allows, so `createMessage` now renders `statement: ''` and `requestId: ''` instead of dropping them.
