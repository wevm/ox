---
'ox': patch
---

Fixed `TxEnvelopeEip4844.deserialize` and `TxEnvelopeEip7702.deserialize` to throw `TransactionEnvelope.MissingToError` when `to` is empty, since blob and set-code transactions cannot create a contract.
