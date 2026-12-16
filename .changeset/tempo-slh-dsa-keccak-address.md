---
"ox": patch
---

Changed `SignatureEnvelope.deriveSlhDsa128Address` to the [TIP-1190](https://tips.sh/1190) derivation the Tempo node now uses, `last20(keccak256(0x06 || keccak256("slh-dsa-shake-128s:address:v1") || pk))`, so every SLH-DSA-SHAKE-128s (`0x06`) address changes.
