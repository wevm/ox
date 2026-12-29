---
"ox": patch
---

Fixed `AbiItem.getSignature` (and `AbiItem.getSelector`, `AbiFunction.getSelector`, `AbiEvent.getSelector`) treating tabs, line breaks, and other whitespace as part of the signature, which produced wrong selectors.
