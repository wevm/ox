---
'ox': patch
---

**Breaking:** Updated EIP-8141 frame transactions to `hegota-devnet-1` (ethereum/EIPs `19ca3abf`): the `FrameSignature` module and the `signatures` fields of `TxEnvelopeEip8141`, `Transaction`, and `TransactionRequest` were replaced by the `FrameProof` module and `proofs` fields, which encode as leading `PROOF` frames (mode `3`) with the data `k || m || key || message || proof`; `getSignPayload` returns the first 32 bytes of the SHAKE256 signature hash, or all 40 with `wide`, with each proof frame's data elided to its claim and `uint32be(len(proof))` and its `0x40` flag set; `hash` returns the 32-byte signature hash, which is the transaction hash; the intrinsic cost starts at 12,000 gas; the calldata floor prices protocol verifier proof bytes at 48 gas; fee caps must be below 2^128 and the total gas at most 4,294,967,295; the payload always encodes `nonce_keys`; and the `ox/zod` schemas follow. `leanSphincs` proofs take the 40-byte `LeanSphincs` public key as the key and its 6772-byte signature of the 40-byte signature hash as the proof, and the verifier costs 23,600 execution gas. A proof without a `verifier` encodes a null target, which the sender's code verifies.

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
