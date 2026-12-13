---
"ox": patch
---

Fixed `Siwe.parseMessage` and `Siwe.createMessage` to keep an empty `statement` and an empty `requestId`, which EIP-4361 allows and which are different messages from omitting those fields.
