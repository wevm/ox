---
showOutline: 1
description: Generate keys, sign, and verify with post-quantum ML-DSA-44, ML-DSA-65, and ML-DSA-87.
---

# Work with ML-DSA

## Overview

ML-DSA (FIPS 204, the standardized Dilithium) is a lattice-based signature scheme that stays secure against quantum attackers. Ox has a module for each of its three parameter sets. They share one API, and differ in security level and size:

| Module                    | NIST category | Public key  | Signature   |
| ------------------------- | ------------- | ----------- | ----------- |
| [`MlDsa44`](/api/MlDsa44) | 2             | 1,312 bytes | 2,420 bytes |
| [`MlDsa65`](/api/MlDsa65) | 3             | 1,952 bytes | 3,309 bytes |
| [`MlDsa87`](/api/MlDsa87) | 5             | 2,592 bytes | 4,627 bytes |

Every private key is a compact 32-byte seed. The examples below use `MlDsa87`; swap in `MlDsa44` or `MlDsa65` for smaller keys and signatures.

## Set Up a Faster Implementation

ML-DSA runs on [`@noble/post-quantum`](https://github.com/paulmillr/noble-post-quantum) by default. Each module in `ox/wasm`, built from [mldsa-native](https://github.com/pq-code-package/mldsa-native), is more than 10× faster and runs everywhere WebAssembly does. Install it once during startup: every later call to that module, including calls other libraries make through `ox`, then runs on it, with no change to the calling code.

```ts twoslash
// @noErrors
import { MlDsa87 } from 'ox/wasm'

await MlDsa87.install()
```

:::info
**This replaces the implementation, not the API.** Deterministic signatures are byte-identical across implementations. Random private keys and the entropy for hedged signing still come from the host. `uninstall()` restores the default.
:::

## Generate Keys, Sign, and Verify

[`MlDsa87.createKeyPair`](/api/MlDsa87/createKeyPair) generates the seed and expands its public key; [`MlDsa87.sign`](/api/MlDsa87/sign) and [`MlDsa87.verify`](/api/MlDsa87/verify) mirror the ECDSA signer APIs.

```ts twoslash
import { MlDsa87 } from 'ox'

const { privateKey, publicKey } = MlDsa87.createKeyPair()

const signature = MlDsa87.sign({ payload: '0xdeadbeef', privateKey }) // [!code hl]

const verified = MlDsa87.verify({
  payload: '0xdeadbeef',
  publicKey,
  signature,
})
// @log: true
```

The 32-byte seed is the canonical interchange form of an ML-DSA private key. Back up the seed, and [`MlDsa87.getPublicKey`](/api/MlDsa87/getPublicKey) deterministically re-derives the public key.

## Derive Keys

[`MlDsa87.fromSeed`](/api/MlDsa87/fromSeed), [`MlDsa87.fromMnemonic`](/api/MlDsa87/fromMnemonic), and [`MlDsa87.fromPrf`](/api/MlDsa87/fromPrf) derive a private key from at least 32 bytes of key material, a BIP-39 mnemonic, or a WebAuthn PRF output. Each parameter set uses its own derivation domain, so one root seed gives an unrelated key for each set. The derivations match Ox 1.x byte for byte.

```ts twoslash
import { MlDsa87 } from 'ox'

const privateKey = MlDsa87.fromMnemonic(
  'test test test test test test test test test test test junk',
)
```

## Domain-Separate with a Context String

FIPS 204 supports a context string (up to 255 bytes) so signatures from one protocol cannot be replayed in another. Pass the same `context` to both `sign` and `verify`.

```ts twoslash
import { Hex, MlDsa87 } from 'ox'

const { privateKey, publicKey } = MlDsa87.createKeyPair()

const context = Hex.fromString('my-app:login:v1')

const signature = MlDsa87.sign({
  context, // [!code hl]
  payload: '0xdeadbeef',
  privateKey,
})

const verified = MlDsa87.verify({
  context, // [!code hl]
  payload: '0xdeadbeef',
  publicKey,
  signature,
})
// @log: true
```

Verification with a different (or missing) context returns `false`.

## Best Practices

### Enable Hedged Signing on Hardware

Signing is deterministic by default. Pass `extraEntropy: true` to `sign` for the hedged FIPS 204 variant, which protects against fault attacks and randomness-reuse pitfalls at the cost of reproducibility.

### Pick a Parameter Set

`MlDsa44` is the smallest and fastest, and suits most applications. Choose `MlDsa65` or `MlDsa87` when a protocol or policy requires NIST category 3 or 5. A private key belongs to one parameter set.

### Budget for Signature Size

At 2,420 to 4,627 bytes per signature and 1,312 to 2,592 bytes per public key, ML-DSA payloads are two orders of magnitude larger than ECDSA. Plan storage and calldata costs accordingly before committing to onchain verification.

See also [Work with SLH-DSA](/guides/slh-dsa) for hash-based post-quantum signatures.
