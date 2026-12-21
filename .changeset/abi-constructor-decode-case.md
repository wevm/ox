---
"ox": patch
---

Fixed `AbiConstructor.decode` to match deployment bytecode regardless of hexadecimal letter casing, and to throw `AbiParameters.ZeroDataError` instead of returning `undefined` when an ABI's constructor has inputs but `data` carries no arguments.
