---
"ox": patch
---

Updated the experimental `LeanSphincs` to the parameters of ethereum/lean-sphincs#90 (20-byte hashes, FORS 17×10, a top tree of height 20), so public keys and payloads are now 40 bytes, signatures are 6,772 bytes, the signature limits are 130,687 and 33,981,680, and keys and signatures from earlier versions no longer verify.
