---
'ox': minor
---

**Breaking:** Aligned EIP-8141 frame transactions with bogota-devnet-2: `Frame.modes.assert` (`3`) adds the EIP-7906 `ASSERT` mode, which must form a trailing suffix and cannot join or follow an atomic batch, and `TxEnvelopeEip8141` always uses the EIP-8250 encoding, so omitted `nonceKeys` encode and decode as `[]` and the seven-field encoding is rejected.

```diff
 const envelope = TxEnvelopeEip8141.from({ chainId, frames, sender })
-TxEnvelopeEip8141.serialize(envelope) // [chainId, nonce, sender, …]
+TxEnvelopeEip8141.serialize(envelope) // [chainId, [], nonce, sender, …]
```
