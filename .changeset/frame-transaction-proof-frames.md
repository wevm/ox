---
'ox': minor
---

**Breaking:** Updated EIP-8141 frame transactions to `bogota-devnet-3` (ethereum/EIPs PR 12714): `TxEnvelopeEip8141` drops the `signatures` list and the `FrameSignature` module in favor of leading `proof` frames (`Frame.modes.proof`, `Frame.flags.commitProof`, `Frame.verifiers`, `Frame.fromProof`, `Frame.toProof`), `getSignPayload` elides each proof to its claim and length, and `hash` binds the signature hash to the proofs' witness hash. The `ox/zod` frame and envelope schemas follow, and signed envelope schemas reject zero protocol-verifier proofs.

```diff
 TxEnvelopeEip8141.from({
   chainId,
-  frames: [verify, transfer],
+  frames: [Frame.fromProof({ key: sender, verifier: 'secp256k1' }), verify, transfer],
   sender,
-  signatures: [{ scheme: 'secp256k1' }],
 })
```
