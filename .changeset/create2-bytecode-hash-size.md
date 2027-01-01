---
"ox": patch
---

Fixed `ContractAddress.fromCreate2` accepting a `bytecodeHash` that is not 32 bytes, which derived an address no CREATE2 deployment can have. It now throws.
