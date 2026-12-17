---
'ox': patch
---

**Breaking:** Updated EIP-8141 frame transactions to `hegota-devnet-1` (ethereum/EIPs `e20631d0` with #12932 and #12966): the `FrameSignature` module and the `signatures` fields of `TxEnvelopeEip8141`, `Transaction`, and `TransactionRequest` were replaced by the `FrameProof` module and `proofs` fields, which encode as leading `PROOF` frames (mode `3`) with the data `k || m || key || message || proof`; `getSignPayload` returns the first 32 bytes of the SHAKE256 signature hash, or all 40 with `wide`, with each proof elided to its claim and length; `hash` binds the 32-byte signature hash to the proofs' witness hash; the intrinsic cost starts at 9,000 gas; the payload always encodes `nonce_keys`; and the `ox/zod` schemas follow. `leanSphincs` proofs take the 40-byte `LeanSphincs` public key as the key and its 6772-byte signature of the 40-byte signature hash as the proof, and the verifier costs 23,600 execution gas.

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
