---
'ox': minor
---

**Breaking:** Updated EIP-8141 frame transactions and EIP-8250 keyed nonces to the current specifications: `TxEnvelopeEip8141` replaces `maxFeePerGas` and `maxFeePerBlobGas` with a total `maxFee` budget (encoded as `fees = [maxFee, maxPriorityFeePerGas]`, and as `maxFee` in RPC, `TransactionRequest`, `Transaction`, and the `ox/zod` schemas), `getSignPayload` commits to the byte length of canonical-payload signatures instead of eliding them, the expiry verifier moved to `0x81413f0cF12e9b6a49B1D0439E081c577D57FfFf`, `nonceKeys: []` selects the legacy nonce (zero is an ordinary key), non-empty keys accept a single-use sequence of `2^64 - 1`, and intrinsic gas prices keyed nonce access and canonical-payload signature bytes as the specifications do.

```diff
 TxEnvelopeEip8141.from({
   chainId,
   frames,
-  maxFeePerGas: Value.fromGwei('10'),
+  maxFee: Value.fromEther('0.01'),
   maxPriorityFeePerGas: Value.fromGwei('1'),
-  nonceKeys: [0n],
+  nonceKeys: [],
   sender,
 })
```
