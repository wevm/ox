# ethereum/tests TransactionTests

`transaction-tests.json` holds the `TransactionTests` fixtures of
[ethereum/tests](https://github.com/ethereum/tests), reduced to what Ox can
check: for every test, its file, name, `txbytes`, and the expected result per
fork (`hash` and `sender` for a valid transaction, `exception` otherwise).
`src/core/_test/TxEnvelope.vectors.test.ts` checks Ox against the latest fork in
the fixtures (Prague).

- Source: https://github.com/ethereum/tests/tree/v17.2/TransactionTests
- Tag: `v17.2` (commit `c67e485ff8b5be9abc8ad15345ec21aa22e290d9`), the latest
  release when vendored
- License: MIT (Copyright 2014-2025 Ethereum Foundation), see
  https://github.com/ethereum/tests/blob/v17.2/LICENSE
- Dropped: `ttData/String10MbData.json` and
  `ttData/String10MbDataNotEnoughGAS.json`, whose 10 MB `txbytes` are 41 MB of
  the 42 MB upstream directory (listed in the file's `dropped` field). All
  forks are kept; every other test is kept.

Refresh with:

```sh
node test/vectors/transaction-tests/refresh.ts [tag]
```

which clones the tag sparsely into a temporary directory and rewrites
`transaction-tests.json`.

## What the test checks

A valid fixture must deserialize, re-serialize byte for byte, hash to the
expected hash, and recover the expected sender with
`Secp256k1.recoverAddress` and `TransactionEnvelope.getSignPayload`.

An invalid fixture must be rejected by `TransactionEnvelope.deserialize`, or
fail sender recovery, except for two groups that are not encoding rules:

- State-transition rules: intrinsic gas, gas limit and gas-price overflow,
  init-code size, the EIP-2681 nonce limit, and the chain ID (the fixtures run
  on chain 1, so an EIP-155 `v` for any other chain is invalid there).
- EIP-2's low-`s` rule (two fixtures): a transaction validity rule that
  `deserialize` and `Secp256k1.recoverAddress` do not apply.
