---
"ox": patch
---

Fixed `AbiError.encode` returning only the selector, and `AbiConstructor.encode` returning only the bytecode, when the arguments of an error or constructor with inputs were missing. Both now throw.
