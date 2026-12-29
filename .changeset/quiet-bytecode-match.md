---
"ox": patch
---

Fixed `AbiConstructor.decode` to match `bytecode` regardless of hex letter casing and to throw `AbiConstructor.BytecodeMismatchError` when `data` does not start with `bytecode`, instead of decoding the bytecode as constructor arguments.
