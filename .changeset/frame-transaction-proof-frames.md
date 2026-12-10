---
'ox': patch
---

**Breaking:** Updated EIP-8141 frame transactions to `hegota-devnet-0` (ethereum/EIPs `d44d2fd4`): the `FrameSignature` module and the `signatures` fields of `TxEnvelopeEip8141`, `Transaction`, and `TransactionRequest` were replaced by the `FrameProof` module and `proofs` fields, which encode as leading `PROOF` frames (mode `3`) with no flags; `getSignPayload` elides each proof to its claim and length, `hash` binds the signature hash to the proofs' witness hash, the payload always encodes `nonce_keys`, and the `ox/zod` schemas follow.

```diff
+const proof = FrameProof.from({ key: sender, verifier: 'secp256k1' })
 TxEnvelopeEip8141.from({
   chainId,
   frames: [verify, transfer],
+  proofs: [proof],
   sender,
-  signatures: [{ scheme: 'secp256k1' }],
 })
```
