---
"ox": patch
---

Fixed `TxEnvelopeTempo.serialize` encoding `validAfter: 0` as the byte `0x00`, which Tempo rejects with `leading zero`.
