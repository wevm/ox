---
description: Build, sign, and send EIP-8141 frame transactions with Ox.
---

# Frame Transactions (EIP-8141)

## Overview

Use [`TxEnvelopeEip8141`](/api/TxEnvelopeEip8141) to build a transaction containing
multiple [`Frame`](/api/Frame) calls. Each frame has its own execution mode, target,
calldata, value, and gas budgets. Signatures travel as [`FrameProof`](/api/FrameProof)
proofs, encoded as leading proof frames, rather than an outer ECDSA signature.

:::warning
[EIP-8141](https://eips.ethereum.org/EIPS/eip-8141) is a draft. Sending these
transactions requires a network and execution client with compatible frame transaction
support.
:::

## Build, Sign & Send

Add a proof that claims the sender signed the transaction, then a
verification frame that approves execution and payment, followed by a sender frame
that transfers value. Omitting a frame's `to` selects the transaction sender.

The example assumes a chain ID, sender nonce, and configured RPC transport. Choose
fees and per-frame budgets for your network; the values below illustrate the flow
on a development network.

```ts twoslash
import {
  Address,
  FrameProof,
  Hex,
  RpcTransport,
  Secp256k1,
  TxEnvelopeEip8141,
  Value,
} from 'ox'

declare const chainId: number
declare const nonce: bigint
declare const privateKey: Hex.Hex
declare const recipient: Address.Address
declare const rpc: RpcTransport.Http

const sender = Address.fromPublicKey(Secp256k1.getPublicKey({ privateKey }))

const proof = FrameProof.from({ key: sender, verifier: 'secp256k1' })
const envelope = TxEnvelopeEip8141.from({
  chainId,
  frames: [
    {
      executionGas: 50_000n,
      flags: 'approveExecutionAndPayment',
      mode: 'verify',
    },
    {
      executionGas: 50_000n,
      mode: 'sender',
      to: recipient,
      value: Value.fromEther('0.001'),
    },
  ],
  maxFee: Value.fromEther('0.01'),
  maxPriorityFeePerGas: Value.fromGwei('1'),
  nonce,
  proofs: [proof],
  sender,
})

const { r, s, yParity } = Secp256k1.sign({
  payload: TxEnvelopeEip8141.getSignPayload(envelope),
  privateKey,
})
const signed = TxEnvelopeEip8141.from({
  ...envelope,
  proofs: [
    {
      ...proof,
      proof: Hex.concat(
        Hex.fromNumber(yParity, { size: 1 }),
        Hex.fromNumber(r, { size: 32 }),
        Hex.fromNumber(s, { size: 32 }),
      ),
    },
  ],
})

const hash = await rpc.request({
  method: 'eth_sendRawTransaction',
  params: [TxEnvelopeEip8141.serialize(signed)],
})
```

### Choose Frame Modes and Budgets

`Frame.from` accepts named modes or their numeric equivalents:

| Mode      | Value | Purpose                                     |
| --------- | ----- | ------------------------------------------- |
| `default` | `0`   | Execute a call as the protocol entry point. |
| `verify`  | `1`   | Validate the transaction.                   |
| `sender`  | `2`   | Execute a call as the transaction sender.   |

Use `executionGas` for execution and `stateGas` for state creation. Both default to
zero; provide budgets appropriate for each call. A transfer to an existing account
avoids new-account state costs. Contract calls that create storage or accounts can need
`stateGas` as well.

Additional sender frames can carry contract calldata in `data`. Calls do not become
an atomic batch merely by sharing a transaction. Use `flags: 'atomicBatch'` on each
frame that joins the following frame to the batch, leaving the final frame unflagged.
Verification frames cannot be part of an atomic batch.

### Sign with Proofs

A proof asserts the claim `(verifier, key, message)` and carries the witness the
verifier checks. The key and message are each 32 to 64 bytes. The envelope's `proofs`
are encoded as proof frames (mode `3`) ahead of its `frames`, each with the data
`k || m || key || message || proof`, and `VERIFY` code checks their claims. On-chain
frame indices, such as those of frame receipts, count the proof frames first. An account without code approves
when the transaction proves a `secp256k1` claim for its address over the signature hash.

`FrameProof.from` targets a protocol verifier by name: `'secp256k1'` (key: signer
address, proof: `v || r || s` over the 32-byte signature hash) or `'leanSphincs'` (key: the
40-byte public key, proof: the 6772-byte signature of the 40-byte signature hash).
It defaults `executionGas` to the verifier's cost and `proof` to a zero placeholder of
the right length. Pass an address to use a contract verifier instead, or omit
`verifier` to have the sender's own code verify the claim.

Omitting `message` claims the signature hash returned by `getSignPayload`: the 32-byte
hash, or the 40-byte hash with `wide`, which leanSPHINCS claims by default. Sign the
40-byte hash with `getSignPayload(envelope, { wide: true })`. Both hashes replace each
proof with its byte length, so sign with the placeholder and attach the proof
afterwards. Changing frames, fees, nonce, a claim, or a proof's length requires
signing again. The 32-byte signature hash is also the transaction hash, so
`TxEnvelopeEip8141.hash` is known before any proof exists.

`maxFee` is the total budget, in wei, for the transaction's execution, state, and blob
gas. `maxPriorityFeePerGas` sets the tip per gas within that budget.

## Select Nonce Domains

On networks supporting [EIP-8250](https://eips.ethereum.org/EIPS/eip-8250), supply
`nonceKeys` to select nonce domains. `nonce` is the single sequence shared by every
selected domain. Each domain must have that sequence before execution.

```ts twoslash
import { TxEnvelopeEip8141 } from 'ox'

const envelope = TxEnvelopeEip8141.from({
  chainId: 1,
  sender: '0x1111111111111111111111111111111111111111',
  frames: [{ mode: 'sender', executionGas: 50_000n }],
  nonceKeys: [1n, 2n],
  nonce: 0n,
})
```

Keys must be at most 16 strictly increasing uint256 values. `[]` selects the sender's
legacy account nonce. Sequences must be nonnegative 64-bit integers. A sequence of
`2n ** 64n - 1n` marks non-empty keys single-use and is invalid for `[]`. Ox validates
these constraints locally; the execution client checks each domain's current sequence
and account authorization.

Envelopes always encode `nonce_keys`, which EIP-8141 reserves and EIP-8250 fills.
Omitting `nonceKeys` is the same as `[]`, the legacy nonce domain. Non-empty keys need
EIP-8250, which hegota-devnet-1 does not activate. Both keys and sequence affect
transaction and signing hashes.

RPC uses `nonceKeys` and `nonce`. RLP encodes the keys followed by the sequence at
the old nonce position. An incomplete request can omit `nonce` for client filling;
an envelope defaults it to zero. First use of nonzero domains also requires state
gas for nonce storage; supply budgets appropriate for the network.

## Convert RPC Data

[`TxEnvelopeEip8141.toRpc`](/api/TxEnvelopeEip8141/toRpc) converts `sender` to
`from` and frame `to` to `target`. Frame gas fields remain `executionGas` and
`stateGas`. RPC frame modes, flags, and gas and fee quantities are hex strings.

```ts twoslash
import { TxEnvelopeEip8141 } from 'ox'

declare const envelope: TxEnvelopeEip8141.TxEnvelopeEip8141

const request = TxEnvelopeEip8141.toRpc(envelope)
const restored = TxEnvelopeEip8141.fromRpc(request)
const serialized = TxEnvelopeEip8141.serialize(restored)
```

## Inspect Frame Receipts

Convert the transaction receipt with
`TransactionReceipt.fromRpc` to read the payer
and individual frame results. Each frame receipt exposes `executionGasUsed`,
`stateGasUsed`, total `gasUsed`, `logs`, and a `status` of `'success'`, `'reverted'`,
or `'skipped'`.

```ts twoslash
import { Hex, RpcTransport, TransactionReceipt } from 'ox'

declare const hash: Hex.Hex
declare const rpc: RpcTransport.Http

const receipt = TransactionReceipt.fromRpc(
  await rpc.request({
    method: 'eth_getTransactionReceipt',
    params: [hash],
  }),
)

const payer = receipt?.payer
const frames = receipt?.frameReceipts
```

Use [`FrameReceipt.fromRpc`](/api/FrameReceipt/fromRpc) when converting an
individual frame receipt separately.

## See Also

- [Transaction Envelopes](/guides/transaction-envelopes)
- [JSON-RPC](/guides/json-rpc)
