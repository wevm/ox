---
showOutline: 1
description: Generate keys, sign, and verify with hash-based post-quantum SLH-DSA.
---

# Work with SLH-DSA

## Overview

SLH-DSA (FIPS 205, the standardized SPHINCS+) is a post-quantum signature scheme whose security rests only on its hash function. Ox ships the four "small" parameter sets, which trade slow signing for short signatures:

| Module                                    | Hash  | Security | Private key | Public key | Signature    |
| ----------------------------------------- | ----- | -------- | ----------- | ---------- | ------------ |
| [`SlhDsaSha2_128s`](/api/SlhDsaSha2_128s) | SHA-2 | 128-bit  | 64 bytes    | 32 bytes   | 7,856 bytes  |
| [`SlhDsaShake128s`](/api/SlhDsaShake128s) | SHAKE | 128-bit  | 64 bytes    | 32 bytes   | 7,856 bytes  |
| [`SlhDsaSha2_256s`](/api/SlhDsaSha2_256s) | SHA-2 | 256-bit  | 128 bytes   | 64 bytes   | 29,792 bytes |
| [`SlhDsaShake256s`](/api/SlhDsaShake256s) | SHAKE | 256-bit  | 128 bytes   | 64 bytes   | 29,792 bytes |

All four modules share one API. Signing takes seconds in JavaScript, so production signers should install a [faster implementation](#speed-up-signing).

## Generate Keys, Sign, and Verify

[`SlhDsaShake128s.createKeyPair`](/api/SlhDsaShake128s/createKeyPair) generates a key pair; [`SlhDsaShake128s.sign`](/api/SlhDsaShake128s/sign) and [`SlhDsaShake128s.verify`](/api/SlhDsaShake128s/verify) mirror the ECDSA signer APIs.

```ts twoslash
import { SlhDsaShake128s } from 'ox'

const { privateKey, publicKey } = SlhDsaShake128s.createKeyPair()

const signature = SlhDsaShake128s.sign({ payload: '0xdeadbeef', privateKey })

const verified = SlhDsaShake128s.verify({
  payload: '0xdeadbeef',
  publicKey,
  signature,
})
// @log: true
```

The private key is `SK.seed || SK.prf || PK.seed || PK.root`, so it embeds the public key, and [`SlhDsaShake128s.getPublicKey`](/api/SlhDsaShake128s/getPublicKey) reads it back without any hashing.

## Derive Keys from a Seed

[`SlhDsaShake128s.fromSeed`](/api/SlhDsaShake128s/fromSeed) deterministically derives a private key from at least 32 bytes of key material, and [`SlhDsaShake128s.fromMnemonic`](/api/SlhDsaShake128s/fromMnemonic) derives one from a BIP-39 phrase. Each parameter set uses its own derivation domain, so one seed gives unrelated keys across sets.

```ts twoslash
import { SlhDsaShake128s } from 'ox'

const privateKey = SlhDsaShake128s.fromSeed(
  '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
)
```

## Domain-Separate with a Context String

FIPS 205 supports a context string (up to 255 bytes) so signatures from one protocol cannot be replayed in another. Pass the same `context` to both `sign` and `verify`.

```ts twoslash
import { Hex, SlhDsaShake128s } from 'ox'

const { privateKey, publicKey } = SlhDsaShake128s.createKeyPair()

const context = Hex.fromString('my-app:login:v1')

const signature = SlhDsaShake128s.sign({
  context,
  payload: '0xdeadbeef',
  privateKey,
})

const verified = SlhDsaShake128s.verify({
  context,
  payload: '0xdeadbeef',
  publicKey,
  signature,
})
// @log: true
```

## Sign Large Payloads with HashSLH-DSA

Pass `prehash` to sign a digest of the payload instead of the payload itself (HashSLH-DSA). `true` picks the parameter set's default hash; `'sha256'`, `'sha512'`, `'shake128'`, and `'shake256'` pick one explicitly. Verify with the same `prehash`.

```ts twoslash
import { SlhDsaShake128s } from 'ox'

const { privateKey, publicKey } = SlhDsaShake128s.createKeyPair()

const signature = SlhDsaShake128s.sign({
  payload: '0xdeadbeef',
  prehash: 'shake256',
  privateKey,
})

const verified = SlhDsaShake128s.verify({
  payload: '0xdeadbeef',
  prehash: 'shake256',
  publicKey,
  signature,
})
// @log: true
```

## Sign Repeatedly with One Key

[`SlhDsaShake128s.createSigner`](/api/SlhDsaShake128s/createSigner) holds one key for repeated signing. Implementations that keep per-key state, such as fastslhdsa, check the key and build that state once per signer instead of on every signature. Call `close` to wipe the key.

```ts twoslash
import { SlhDsaShake128s } from 'ox'

const signer = SlhDsaShake128s.createSigner({
  seed: '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
})

const first = signer.sign({ payload: '0xdeadbeef' })
const second = signer.sign({ payload: '0xcafebabe' })

signer.close()
```

## Speed Up Signing

The default JavaScript implementation is slow to sign: seconds per signature for the 128s sets and more for the 256s sets. Each module in `ox/wasm` and `ox/node` has an `install()` that routes every later call, including calls other libraries make through `ox`, through a faster implementation, and an `uninstall()` that restores the default.

`ox/wasm` runs everywhere WebAssembly does and gives the same signatures as the default:

```ts twoslash
// @noErrors
import { SlhDsaShake128s } from 'ox/wasm'

await SlhDsaShake128s.install()
```

In Node.js, `FastSlhDsa` from `ox/node` uses the native [fastslhdsa](https://github.com/gakonst/fastslhdsa) addon, the fastest option, for all four modules, and can sign on several threads. It is an optional peer dependency that builds with Zig 0.17.1:

```bash
pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"
```

```ts twoslash
// @noErrors
import { FastSlhDsa } from 'ox/node'

await FastSlhDsa.install({ threads: 'auto' })
```

Without fastslhdsa, each module in `ox/node` installs OpenSSL through `node:crypto` on Node.js 24.8 or later. OpenSSL draws its own randomness, so it always signs hedged, even when `extraEntropy` is `false`.

## Best Practices

### Choose a Parameter Set

The SHA-2 and SHAKE variants of a security level have the same sizes; pick the hash your verifiers already implement. Use the 128s sets unless a protocol requires 256-bit security, which costs roughly four times the signature size.

### Choose Deterministic or Hedged Signing

Signing is deterministic by default, so the same key and payload give the same signature. Pass `extraEntropy: true` for the hedged FIPS 205 variant, which mixes in fresh randomness and protects against fault attacks at the cost of reproducibility.

### Budget for Signature Size

At 7,856 or 29,792 bytes per signature, SLH-DSA payloads are far larger than ECDSA signatures. Plan storage and calldata costs before committing to onchain verification.
