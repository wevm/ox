---
"ox": patch
---

Fixed `serialize` and `assert` of the legacy, EIP-2930, EIP-1559, EIP-4844, and EIP-7702 envelopes to throw `Hex.IntegerOutOfRangeError` for a `value` above 2^256 - 1, which `deserialize` rejects.
