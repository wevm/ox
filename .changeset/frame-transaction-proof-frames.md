---
'ox': minor
---

**Breaking:** Updated EIP-8141 frame transactions to `bogota-devnet-3` (ethereum/EIPs PR 12714): the `FrameSignature` module and the `signatures` fields of `TxEnvelopeEip8141`, `Transaction`, and `TransactionRequest` were replaced by the `FrameProof` module and `proofs` fields, which encode as leading proof frames; `getSignPayload` elides each proof to its claim and length, `hash` binds the signature hash to the proofs' witness hash, and the `ox/zod` schemas follow, with signed envelope schemas rejecting zero protocol-verifier proofs.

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
