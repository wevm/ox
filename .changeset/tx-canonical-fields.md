---
"ox": patch
---

Fixed the `deserialize` functions of the legacy, EIP-2930, EIP-1559, EIP-4844, and EIP-7702 envelopes to reject a list where a byte string belongs, a malformed access list or authorization entry, an integer with a leading zero byte, and a `nonce` or `value` wider than its type, and their `serialize` functions to reject a `value` above 2^256 - 1.
