# ox

## 1.10.8

### Patch Changes

- [#861](https://github.com/wevm/ox/pull/861) [`2d509d9`](https://github.com/wevm/ox/commit/2d509d9ef5e6dcdb9d3e1d63ed2150a2af80f483) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiConstructor.decode` to match deployment bytecode regardless of hexadecimal letter casing, and to throw `AbiParameters.ZeroDataError` instead of returning `undefined` when an ABI's constructor has inputs but `data` carries no arguments.

- [#875](https://github.com/wevm/ox/pull/875) [`895d8fd`](https://github.com/wevm/ox/commit/895d8fd990c0cdf5b7bc2e1aaffd053259d2a858) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` accepting a non-string value for a `string` parameter, which it encoded as its string form (or as an empty string for `undefined`), and accepting a positional tuple value with the wrong number of components, which it truncated or failed on with an unrelated error. Both now throw.

- [#892](https://github.com/wevm/ox/pull/892) [`88d2a39`](https://github.com/wevm/ox/commit/88d2a39e0545cc5476d9e569231fc1f4032c96ff) Thanks [@jxom](https://github.com/jxom)! - Added `Block.serializeHeader`, which RLP-encodes a block header so that its keccak256 hash is the block hash.

- [#879](https://github.com/wevm/ox/pull/879) [`2e06d28`](https://github.com/wevm/ox/commit/2e06d28d8da72bc68ee1abc1a02c47ec4dfc51f7) Thanks [@jxom](https://github.com/jxom)! - Fixed `ContractAddress.fromCreate2` accepting a `bytecodeHash` that is not 32 bytes, which derived an address no CREATE2 deployment can have. It now throws.

- [#877](https://github.com/wevm/ox/pull/877) [`0ce2ed2`](https://github.com/wevm/ox/commit/0ce2ed21ab6311c213f54e05ff37dc6ba127dfba) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiError.encode` returning only the selector, and `AbiConstructor.encode` returning only the bytecode, when the arguments of an error or constructor with inputs were missing. Both now throw.

- [#889](https://github.com/wevm/ox/pull/889) [`62beebd`](https://github.com/wevm/ox/commit/62beebd947d4883abcf3f2577fe8f8d315216542) Thanks [@jxom](https://github.com/jxom)! - Changed `AbiParameters.encodePacked` to left-pad an odd-length `bytesN` value with a zero nibble before checking its width, so `0xabc` encodes as `bytes2` `0x0abc` instead of throwing `AbiParameters.BytesSizeMismatchError`.

- [#884](https://github.com/wevm/ox/pull/884) [`d6c35b3`](https://github.com/wevm/ox/commit/d6c35b327026356af1a6925524dfce2722b066b5) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.extractLogs` with `strict: false` assigning the wrong values when an indexed input without a topic came after non-indexed inputs. It read such inputs from the start of the data instead of at their position in the ABI.

- [#885](https://github.com/wevm/ox/pull/885) [`f0e8d3a`](https://github.com/wevm/ox/commit/f0e8d3a9ae30311088156784e6d595f058cdb1ff) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` picking a shorter tuple overload when a wider tuple argument, as an array or an object, also fit it.

- [#887](https://github.com/wevm/ox/pull/887) [`d35a732`](https://github.com/wevm/ox/commit/d35a732cce1f1b59c27fcb7f809f64900084beb5) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.fromAbi`, `AbiEvent.fromAbi`, and `AbiError.fromAbi` throwing `AbiItem.NotFoundError` when an item of another type with the same name came first in the ABI, such as an event and a function both named `Foo`.

- [#890](https://github.com/wevm/ox/pull/890) [`1a30124`](https://github.com/wevm/ox/commit/1a30124ff31e0dece0f298dd03a622ec4942ce06) Thanks [@jxom](https://github.com/jxom)! - Added array replacers to `Json.stringify`, which keep only the listed object keys, in the object's own key order.

- [#881](https://github.com/wevm/ox/pull/881) [`b1ac163`](https://github.com/wevm/ox/commit/b1ac163d8b5d8c6a26bcb3cc5cb70d0933073ad1) Thanks [@jxom](https://github.com/jxom)! - Fixed `Json.stringify` calling the replacer without the holder object as `this`, which `JSON.stringify` passes and the replacer type declares.

- [#857](https://github.com/wevm/ox/pull/857) [`bee8b21`](https://github.com/wevm/ox/commit/bee8b21bf2662a5068b2fb9eca00fef7fbeba813) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.getSignature` (and `AbiItem.getSelector`, `AbiFunction.getSelector`, `AbiEvent.getSelector`) treating tabs, line breaks, and other whitespace as part of the signature, which produced wrong selectors.

- [#891](https://github.com/wevm/ox/pull/891) [`1bba4ff`](https://github.com/wevm/ox/commit/1bba4ff12846cc1d65bb653c07ecdc9a0efa46a7) Thanks [@jxom](https://github.com/jxom)! - Added `blockTimestamp` to `TransactionReceipt`, which `TransactionReceipt.fromRpc` converts to a `bigint` and `TransactionReceipt.toRpc` converts back.

- [#867](https://github.com/wevm/ox/pull/867) [`67f62c8`](https://github.com/wevm/ox/commit/67f62c8ce8c1c4fbe1fb337964f949f49bde7ea4) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` and `Siwe.createMessage` to keep an empty `statement` and an empty `requestId`, which EIP-4361 allows, so `createMessage` now renders `statement: ''` and `requestId: ''` instead of dropping them.

- [#868](https://github.com/wevm/ox/pull/868) [`93a5470`](https://github.com/wevm/ox/commit/93a54700bfb81304237ba12bcbf5c247930cdc09) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` and `Siwe.createMessage` so an EIP-4361 domain can include RFC 3986 userinfo.

- [#855](https://github.com/wevm/ox/pull/855) [`1b535a0`](https://github.com/wevm/ox/commit/1b535a083f21351e553d14dddbb81f07b754082b) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.slice` and `Bytes.slice` with `strict: true` skipping the end offset check when `start` is omitted, so an `end` past the value's size now throws `SliceOffsetOutOfBoundsError` instead of returning the value.

## 1.10.7

### Patch Changes

- [#843](https://github.com/wevm/ox/pull/843) [`6536db8`](https://github.com/wevm/ox/commit/6536db80b17fcf9699e5b4c9a0261d2f74c0da59) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc8010.unwrap` rounding an authorization `chainId` above `Number.MAX_SAFE_INTEGER` instead of throwing `Hex.IntegerOutOfRangeError`.

- [#849](https://github.com/wevm/ox/pull/849) [`25979dc`](https://github.com/wevm/ox/commit/25979dc341b9abcbddd827a50b487278fd95fab6) Thanks [@jxom](https://github.com/jxom)! - Added [TIP-1193](https://tips.sh/1193) ML-DSA-65 (`0x0a`) signatures to `ox/tempo` and `ox/zod/tempo`, accepted wherever SLH-DSA-SHAKE-128s signatures are: as standalone senders, configurable account owner approvals, Keychain V2 access keys (`SignatureType = 5`), key authorization roots, and authorization list entries, with `SignatureEnvelope.deriveMlDsa65Address` for their Tempo addresses.

## 1.10.6

### Patch Changes

- [#827](https://github.com/wevm/ox/pull/827) [`0a2972c`](https://github.com/wevm/ox/commit/0a2972c152004599eb53c0f9db599712a74330d7) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode` and `AbiEvent.decodeLog` to try each event sharing the log's selector (such as the ERC-20 and ERC-721 `Transfer`), `AbiEvent.extractLogs` and `AbiEvent.assertArgs` to match `tuple` and array arguments and uppercase indexed `string` and `bytes` topics, and `AbiItem.getSignature` and the `getSelector` functions to drop the `tuple` keyword.

- [#823](https://github.com/wevm/ox/pull/823) [`6624c87`](https://github.com/wevm/ox/commit/6624c8755f819229e04f54bbf5e2f3ea765fc90f) Thanks [@jxom](https://github.com/jxom)! - Updated the experimental `LeanSphincs` to the parameters of ethereum/lean-sphincs#90 (20-byte hashes, FORS 17×10, a top tree of height 20), so public keys and payloads are now 40 bytes, signatures are 6,772 bytes, the signature limits are 130,687 and 33,981,680, and keys and signatures from earlier versions no longer verify.

- [#828](https://github.com/wevm/ox/pull/828) [`75ca3c4`](https://github.com/wevm/ox/commit/75ca3c46f97175a369e1da8db42999ad3d29989d) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw for a `chainId` that is not a safe integer and `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, added a `chainId` option to `Siwe.validateMessage`, fixed `Siwe.validateMessage` skipping the `address`, `domain`, `nonce` and `scheme` checks when the expected value was an empty string, fixed `Siwe.createMessage` writing an `issuedAt`, `expirationTime` or `notBefore` outside the years `0000` to `9999` as a date-time that `Siwe.parseMessage` cannot read, and fixed `Siwe.createMessage` accepting a `requestId` with `U+2028` or `U+2029`, which `Siwe.parseMessage` cannot read back.

- [#826](https://github.com/wevm/ox/pull/826) [`4c89c9b`](https://github.com/wevm/ox/commit/4c89c9b5d53c95c78a9a2b7cbb44c13c1fbb86ed) Thanks [@jxom](https://github.com/jxom)! - Fixed `serialize` and `assert` of the legacy, EIP-2930, EIP-1559, EIP-4844, and EIP-7702 envelopes to throw `Hex.IntegerOutOfRangeError` for a `value` above 2^256 - 1, which `deserialize` rejects.

## 1.10.5

### Patch Changes

- [#811](https://github.com/wevm/ox/pull/811) [`4f5d70e`](https://github.com/wevm/ox/commit/4f5d70ed5cbf1017eb55b7d9729c06a0dc025868) Thanks [@brendanjryan](https://github.com/brendanjryan)! - Added `SignatureEnvelope.isLowS` and `SignatureEnvelope.toLowS` for Tempo signatures.

- [#825](https://github.com/wevm/ox/pull/825) [`b76cea5`](https://github.com/wevm/ox/commit/b76cea5069ec0a8b185ab2b59f08e241e1c8a490) Thanks [@jxom](https://github.com/jxom)! - Allowed direct SLH-DSA-SHAKE-128s (`0x06`, `slhDsa128`) signatures in `AuthorizationTempo` and its `ox/zod/tempo` schemas, so Tempo `authorizationList` entries signed by a [TIP-1190](https://tips.sh/1190) key now sign, serialize, convert to and from RPC, and verify.

- [#838](https://github.com/wevm/ox/pull/838) [`4188878`](https://github.com/wevm/ox/commit/4188878a26af90590bebd51620c1445ab27ebceb) Thanks [@jxom](https://github.com/jxom)! - Changed `SignatureEnvelope.deriveSlhDsa128Address` to the [TIP-1190](https://tips.sh/1190) derivation the Tempo node now uses, `last20(keccak256(0x06 || keccak256("slh-dsa-shake-128s:address:v1") || pk))`, so every SLH-DSA-SHAKE-128s (`0x06`) address changes.

## 1.10.4

### Patch Changes

- [#804](https://github.com/wevm/ox/pull/804) [`676284c`](https://github.com/wevm/ox/commit/676284cabb9364ed770176dd7d670792527e1604) Thanks [@jxom](https://github.com/jxom)! - Hardened the experimental `LeanSphincs` engines, which now wipe secret WOTS chain values from the stack, read each seed, payload and signing-key profile once even when another thread writes them, reject non-integer heights in the `ox/node` binding, and keep no shared dispatch state across worker threads.

- [#804](https://github.com/wevm/ox/pull/804) [`676284c`](https://github.com/wevm/ox/commit/676284cabb9364ed770176dd7d670792527e1604) Thanks [@jxom](https://github.com/jxom)! - Removed the experimental `LeanSphincs` slot from `Engine.install` and `Engine.engine` in `ox/wasm`, since it alone needs WASM SIMD, so install it with `LeanSphincs.engine()` instead.

- [#800](https://github.com/wevm/ox/pull/800) [`3022494`](https://github.com/wevm/ox/commit/30224941f40bafe41f74069eb35b5cceaa5fe60c) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.validateMessage` to return `false` when the message `uri` or a resource is not an RFC 3986 URI, or when `issuedAt` is not a valid date.

- [#800](https://github.com/wevm/ox/pull/800) [`3022494`](https://github.com/wevm/ox/commit/30224941f40bafe41f74069eb35b5cceaa5fe60c) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert`, `TypedData.validate`, and the `TypedData` hashing functions to strip array suffixes from a type in time linear in the length of the type.

## 1.10.3

### Patch Changes

- [#797](https://github.com/wevm/ox/pull/797) [`4edcdfa`](https://github.com/wevm/ox/commit/4edcdfa7c431bcc26de9ac480de6d432e4b5cd53) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Aligned EIP-8141 frame transactions with bogota-devnet-2: `Frame.modes.assert` (`3`) adds the EIP-7906 `ASSERT` mode, which must form a trailing suffix and cannot join or follow an atomic batch, and `TxEnvelopeEip8141` always uses the EIP-8250 encoding, so omitted `nonceKeys` encode and decode as `[]` and the seven-field encoding is rejected.

  ```diff
   const envelope = TxEnvelopeEip8141.from({ chainId, frames, sender })
  -TxEnvelopeEip8141.serialize(envelope) // [chainId, nonce, sender, …]
  +TxEnvelopeEip8141.serialize(envelope) // [chainId, [], nonce, sender, …]
  ```

- [#759](https://github.com/wevm/ox/pull/759) [`b018c11`](https://github.com/wevm/ox/commit/b018c112db84a1f0c15a10e770adb55abda59f50) Thanks [@jxom](https://github.com/jxom)! - Added experimental `LeanSphincs`, the leanSPHINCS post-quantum signature scheme of ethereum/lean-sphincs, with a WASM SIMD engine in `ox/wasm` and a native engine in `ox/node`, checked against its Lean specification and not yet for production use.

## 1.10.2

### Patch Changes

- [#775](https://github.com/wevm/ox/pull/775) [`f1f2d6d`](https://github.com/wevm/ox/commit/f1f2d6db8b0519df1ab78240f2e25f440d7af941) Thanks [@jxom](https://github.com/jxom)! - Added TIP-1190 SLH-DSA-SHAKE-128s (`0x06`) support across `ox/tempo` and `ox/zod/tempo` (signature envelopes that sign each role's 32-byte digest with pure-mode FIPS 205, `configV0` owners, `KeyAuthorization` `slhDsa128` keys sent as `slhDsa128s` over RPC, and `slhDsa128` account simulations).

## 1.10.1

### Patch Changes

- [#786](https://github.com/wevm/ox/pull/786) [`9a3b33b`](https://github.com/wevm/ox/commit/9a3b33b81fae94db734e6ec52f2023880b17f2ad) Thanks [@jxom](https://github.com/jxom)! - Added `MlDsa65` and `MlDsa87` modules for the ML-DSA-65 and ML-DSA-87 parameter sets of FIPS 204, backed by `@noble/post-quantum`.

- [#786](https://github.com/wevm/ox/pull/786) [`9a3b33b`](https://github.com/wevm/ox/commit/9a3b33b81fae94db734e6ec52f2023880b17f2ad) Thanks [@jxom](https://github.com/jxom)! - Added WASM `MlDsa65` and `MlDsa87` engines to `ox/wasm`, backed by mldsa-native, which `Engine.install` from `ox/wasm` now installs.

- [#791](https://github.com/wevm/ox/pull/791) [`e024383`](https://github.com/wevm/ox/commit/e0243834ed244f773b24c594796d1c70e4517258) Thanks [@jxom](https://github.com/jxom)! - Updated `@noble/ciphers`, `@noble/curves` and `@noble/hashes` to 2.5.0 and `@noble/post-quantum` to 0.8.0, and raised the minimum `typescript` peer version to 5.7, which those releases require. `MlDsa44.verify`, `MlDsa65.verify` and `MlDsa87.verify` keep returning `false` for wrong-length signatures, which `@noble/post-quantum` 0.8 now throws on. The WebAuthn PRF input types (`PrfExtension`, `PrfValues`) no longer accept explicit `undefined` on optional properties, so they stay assignable to the DOM's `CredentialCreationOptions` and `CredentialRequestOptions` under `exactOptionalPropertyTypes`.

- [#781](https://github.com/wevm/ox/pull/781) [`d7cc71a`](https://github.com/wevm/ox/commit/d7cc71a75ddff5cc4f5b8e0904ecfacca716bc6d) Thanks [@jxom](https://github.com/jxom)! - Added `FastSlhDsa` to `ox/node`, whose `engine()` and `install()` back all four SLH-DSA slots with the optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) peer dependency, with a `threads` option (a count or `'auto'`) for multi-threaded signing.

- [#781](https://github.com/wevm/ox/pull/781) [`d7cc71a`](https://github.com/wevm/ox/commit/d7cc71a75ddff5cc4f5b8e0904ecfacca716bc6d) Thanks [@jxom](https://github.com/jxom)! - Added `node:crypto` implementations of the `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` engine slots to `ox/node`, which always sign with fresh randomness and verify pure SLH-DSA in OpenSSL, and which `Engine.install` from `ox/node` installs on Node.js 24.8 and later.

- [#781](https://github.com/wevm/ox/pull/781) [`d7cc71a`](https://github.com/wevm/ox/commit/d7cc71a75ddff5cc4f5b8e0904ecfacca716bc6d) Thanks [@jxom](https://github.com/jxom)! - Added `createSigner` to the SLH-DSA modules: a signer holds one private key, or the seed `fromSeed` derives it from, for repeated signing. With `FastSlhDsa` from `ox/node` installed, a signer checks the key against `PK.root` and builds its multi-threaded signer once instead of on every signature, and a signer from a seed skips the separate check because key generation computes `PK.root` itself.

- [#781](https://github.com/wevm/ox/pull/781) [`d7cc71a`](https://github.com/wevm/ox/commit/d7cc71a75ddff5cc4f5b8e0904ecfacca716bc6d) Thanks [@jxom](https://github.com/jxom)! - Added `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` modules, backed by `@noble/post-quantum`.

- [#781](https://github.com/wevm/ox/pull/781) [`d7cc71a`](https://github.com/wevm/ox/commit/d7cc71a75ddff5cc4f5b8e0904ecfacca716bc6d) Thanks [@jxom](https://github.com/jxom)! - Added WASM `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` engines to `ox/wasm`, backed by slhdsa-c, which `Engine.install` from `ox/wasm` now installs. Payloads over 1 MiB run on Ox's default implementation, since WASM memory never shrinks once grown.

## 1.10.0

### Minor Changes

- [#756](https://github.com/wevm/ox/pull/756) [`0a959b9`](https://github.com/wevm/ox/commit/0a959b9fe6ede66a06208431bba552ab1ad23b2f) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Updated EIP-8141 frame transactions and EIP-8250 keyed nonces to the current specifications: `TxEnvelopeEip8141` replaces `maxFeePerGas` and `maxFeePerBlobGas` with a total `maxFee` budget (encoded as `fees = [maxFee, maxPriorityFeePerGas]`, and as `maxFee` in RPC, `TransactionRequest`, `Transaction`, and the `ox/zod` schemas), `getSignPayload` commits to the byte length of canonical-payload signatures instead of eliding them, the expiry verifier moved to `0x81413f0cF12e9b6a49B1D0439E081c577D57FfFf`, `nonceKeys: []` selects the legacy nonce (zero is an ordinary key), non-empty keys accept a single-use sequence of `2^64 - 1`, and intrinsic gas prices keyed nonce access and canonical-payload signature bytes as the specifications do.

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

### Patch Changes

- [#768](https://github.com/wevm/ox/pull/768) [`a1c202f`](https://github.com/wevm/ox/commit/a1c202f9caef4ce277586bd25724bc5989820a0a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Registration.create` (and `WebAuthnP256.createCredential`) failing when `getPublicKey()` returns `null` or an SPKI layout other than the fixed P-256 one, as seen in Safari on iOS, by reading the public key from the attestation object's authenticator data, and stopped wrapping `Registration.CreateFailedError` in itself.

## 1.9.3

### Patch Changes

- [#749](https://github.com/wevm/ox/pull/749) [`734fbef`](https://github.com/wevm/ox/commit/734fbef6b2f63b1da8ed85e79283c795d8ffa9ef) Thanks [@tcoratger](https://github.com/tcoratger)! - Fixed `TxEnvelopeEip4844.deserialize` and `TxEnvelopeEip7702.deserialize` to throw `TransactionEnvelope.MissingToError` when `to` is empty, since blob and set-code transactions cannot create a contract.

## 1.9.2

### Patch Changes

- [#737](https://github.com/wevm/ox/pull/737) [`92004e3`](https://github.com/wevm/ox/commit/92004e36e02251542099c0dd59ad65d4105eb486) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` rejecting its own encoding of zero-width array elements or tuple components (such as `uint256[0][]` or `(string[0], uint256[0])`) that end at the end of the data.

- [#742](https://github.com/wevm/ox/pull/742) [`0910d5d`](https://github.com/wevm/ox/commit/0910d5d71508dccf26f6500638cc13838497b495) Thanks [@jxom](https://github.com/jxom)! - Added a `userVerification` option to `Authentication.verify` (default `'required'`). `metadata.userVerificationRequired` no longer decides whether the UV flag is checked.

  ```diff
  Authentication.verify({
    challenge,
    metadata,
    publicKey,
    signature,
  + userVerification: 'preferred', // to accept assertions without user verification
  })
  ```

- [#743](https://github.com/wevm/ox/pull/743) [`323933b`](https://github.com/wevm/ox/commit/323933be3a149f491ba3b5f7f9dd9211e78d3c5d) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute.decodeData` and `Execute.decodeBatchOfBatchesData` to read `opData` only when the first head word is at least `0x40`, as `ERC7821.sol` does.

- [#737](https://github.com/wevm/ox/pull/737) [`92004e3`](https://github.com/wevm/ox/commit/92004e36e02251542099c0dd59ad65d4105eb486) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc8010.unwrap` throwing a native `SyntaxError` instead of `SignatureErc8010.InvalidWrappedSignatureError` for a wrapped signature shorter than its length word and magic bytes.

- [#737](https://github.com/wevm/ox/pull/737) [`92004e3`](https://github.com/wevm/ox/commit/92004e36e02251542099c0dd59ad65d4105eb486) Thanks [@jxom](https://github.com/jxom)! - `RpcTransport.fromHttp` rejected a JSON-RPC response whose `id` did not match the request `id` (except `id: null` on an error response) with `RpcTransport.ResponseIdMismatchError`, instead of resolving with another request's result.

- [#737](https://github.com/wevm/ox/pull/737) [`92004e3`](https://github.com/wevm/ox/commit/92004e36e02251542099c0dd59ad65d4105eb486) Thanks [@jxom](https://github.com/jxom)! - `TxEnvelope*.deserialize` rejected integer fields with a leading zero byte, `uint256` fields longer than 32 bytes (`uint64` for the EIP-7702 and authorization `nonce`), integer fields given as RLP lists, and access-list entries that are not `[address, storageKeys]` pairs, as the execution specs do, instead of decoding them to a transaction whose serialization and hash differ from the input.

- [#741](https://github.com/wevm/ox/pull/741) [`a7cf2ab`](https://github.com/wevm/ox/commit/a7cf2ab07a3fa12ad303502ddb3c6169a0636b9a) Thanks [@jxom](https://github.com/jxom)! - Fixed `WebCryptoP256.verify` to left-pad `r` and `s` shorter than 32 bytes, as `P256.verify` does.

## 1.9.1

### Patch Changes

- [#729](https://github.com/wevm/ox/pull/729) [`97fa384`](https://github.com/wevm/ox/commit/97fa384d9e4d25449fa07b399c678eb5fea5523d) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to throw `AbiParameters.DataSizeTooSmallError` when a static parameter head after a dynamic parameter is missing, instead of reading an earlier word as its value.

- [#729](https://github.com/wevm/ox/pull/729) [`97fa384`](https://github.com/wevm/ox/commit/97fa384d9e4d25449fa07b399c678eb5fea5523d) Thanks [@jxom](https://github.com/jxom)! - Added `blockAccessListHash` (EIP-7928) and `slotNumber` (EIP-7843) to `Block.Block`, `Block.fromRpc`, `Block.toRpc`, and the zod `Block` schemas.

- [#729](https://github.com/wevm/ox/pull/729) [`97fa384`](https://github.com/wevm/ox/commit/97fa384d9e4d25449fa07b399c678eb5fea5523d) Thanks [@jxom](https://github.com/jxom)! - Added `baseFeePerBlobGas` and `blobGasUsedRatio` to `Fee.FeeHistory`, `Fee.fromHistoryRpc`, `Fee.toHistoryRpc`, and the zod `FeeHistory` schema.

- [#729](https://github.com/wevm/ox/pull/729) [`97fa384`](https://github.com/wevm/ox/commit/97fa384d9e4d25449fa07b399c678eb5fea5523d) Thanks [@jxom](https://github.com/jxom)! - Fixed `PersonalMessage.encode` to throw `Hex.InvalidLengthError` for odd-length hex instead of returning a misaligned message.

- [#729](https://github.com/wevm/ox/pull/729) [`97fa384`](https://github.com/wevm/ox/commit/97fa384d9e4d25449fa07b399c678eb5fea5523d) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toString`, `Bytes.toString`, and `AbiParameters.decode` to keep a leading U+FEFF in decoded strings instead of dropping it as a byte order mark.

## 1.9.0

### Minor Changes

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `AbiEvent.extractLogs` type-checking performance: with several event names the event type is selected by name without computing the overload arguments of every event, and without an event name it is the ABI's events, which also types an overloaded event's arguments as the union of its overloads instead of `unknown` (5 to 10× fewer instantiations per call).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Fixed `Rlp.from`, `Rlp.fromHex` and `Rlp.fromBytes` accepting malformed hex leaves: a leaf with a non-hex digit, without a lowercase `0x` prefix (including `0X…`, which `Hex.validate` and `Bytes.fromHex` already rejected), or empty now throws `Hex.InvalidHexValueError` for every output, as `Rlp.encodeTo` does, instead of producing invalid hex, encoding a bad single-byte leaf as `0x00`, or encoding a prefix-less leaf as empty.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Made `AbiParameters` and `Cbor` tree-shakeable by replacing their runtime namespaces with plain functions, so importing one of their errors or utilities no longer bundles packed encoding or the whole CBOR codec (`AbiParameters.encodePacked.encode`, an undocumented helper, is no longer exported).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved type-checking of `TypedData.encodeType`, `hashStruct`, `hashType`, `encodeData`, `encodeField` and `findTypeDependencies` by about 700x (11,700 to 17 instantiations for a call): their `types` parameter is a plain record of `{ name, type }` lists instead of abitype's `TypedData`.

### Patch Changes

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `AbiParameters.decode` performance on data of up to 64 bytes: it copies words instead of viewing them, which V8 would first move to an `ArrayBuffer` of their own (one `uint256` 547 → 328 ns, one `address` 629 → 456 ns).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `AbiParameters.encode` and `AbiFunction.encodeData` build their output as a string of hex digits instead of writing a byte buffer and hex-encoding it, skipped the integer-type regex and bound arithmetic for `uint256` and `int256`, lowercased addresses with the native `toLowerCase`, and had `AbiFunction.encodeData`, `AbiItem.getSelector`, `AbiItem.getSignature` and `AbiItem.getSignatureHash` take their arguments without a rest array and closure, so `AbiParameters.encode` runs about 4x faster, `AbiFunction.encodeData` about 4x faster with 4x less memory, and `AbiItem.getSelector` about 7x faster with 12x less memory, with the output and errors unchanged.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of ABI encoding calls with inline values, such as `AbiParameters.encodePacked` (about 120×), `AbiFunction.encodeResult` (about 50×), and `AbiParameters.encode`, `AbiFunction.encodeData`, `AbiError.encode`, `AbiConstructor.encode` and `AbiEvent.encode` (about 5×).

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Declared `AbiError.solidityError` and `AbiError.solidityPanic` as literals, so decoding or encoding an error no longer bundles the human-readable ABI parser.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `AbiItem.fromAbi`, `AbiFunction.fromAbi`, `AbiEvent.fromAbi` and `AbiError.fromAbi` (about 2.2×): `fromAbi.Options` declares `prepare` in each of its branches instead of intersecting it with them.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `AbiFunction.encodeData` calls: a function without inputs is recognized without resolving its parameter types (72 → 43 for a call without arguments).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `AbiItem.fromAbi` (and the `fromAbi` of `AbiFunction`, `AbiEvent`, `AbiError`) find a uniquely named item without collecting matches into an array, which cuts the memory a lookup allocates by about 4x.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Removed the top-level side effects of `Errors.BaseError` (its static initialization block), so bundles no longer keep `BaseError` and a module's unused error classes whenever they import anything from that module. `Errors.BaseError.defaultStaticOptions` is now a getter.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.fromNumber` write non-negative values up to 2^53, and negative signed values of up to 6 bytes, without BigInt arithmetic (about 3-4x faster for non-negative values and 3x faster for negative ones), and larger values 32 bits per BigInt operation (about 3.5x faster for 200-bit values); the output and errors are unchanged.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bytes.fromNumber` taking quadratic time for values or sizes above 64 bytes.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Cbor.decode` throwing a `RangeError` for a truncated 32-bit or 64-bit float instead of `Cursor.PositionOutOfBoundsError`.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `Signature` and `Signature.toRpc`'s input, of the `as`-dependent return types (`Hash`, `Secp256k1`, `P256`, `Ed25519`, `Bls`, `Rlp` and others), and of `Rlp.fromHex` and `Rlp.fromBytes` options, without changing the resolved types.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Gave `dist` its own `package.json` (`type` and `sideEffects` only), so Node no longer parses ox's whole `exports` map for every module it loads, which makes importing ox in Node about twice as fast (`ox` 260 → 125 ms, `ox/Hex` 11 → 6.5 ms).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Ens.normalize` return names already in ENSIP-15 normal form (lowercase ASCII labels) without running the normalizer, which is about 60x faster for them; other names are normalized as before.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Wrote the ABI parameters behind `SignatureErc6492.wrap`/`unwrap`, `Execute` batch-of-batches encoding and decoding, and `Calls.encode`/`decode`/`getAbiParameters` out as JSON, so using them no longer bundles the human-readable ABI parser.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `SignatureErc6492.validate` performance: it checks the magic suffix directly instead of catching the error `assert` throws, so an invalid signature returns `false` about 100× faster and the function no longer bundles the error classes.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute` in `ox/erc7821` importing the root `ox` barrel, which made importing `ox/erc7821` load every ox module.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Wrote `SignatureErc8010.suffixParameters` out as JSON ABI parameters instead of parsing a human-readable signature at import, so importing anything from `ox/erc8010` no longer runs or bundles the ABI parser.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `Hex.padLeft`, `Hex.padRight` and sized hex encoding (`Hex.fromBytes`, `Hex.fromString`, `Hex.fromNumber` with `size`) performance: padding up to 32 bytes slices a literal of zeros instead of building one (`padRight` 55 → 11 ns, `padLeft` 65 → 28 ns).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.isEqual` and `Hex.isEqual` compare bytes themselves instead of importing `@noble/curves`' utilities, so `ox/Bytes` and `ox/Hex` load faster; the result and errors are unchanged.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.deserialize` throwing a `TypeError` or `SyntaxError` for RLP that is not shaped like a key authorization; it now throws `KeyAuthorization.InvalidSerializedError`.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - `Keystore.pbkdf2Async` derives keys with WebCrypto's native PBKDF2 where it is available, which is about 10x faster than noble's, and falls back to noble otherwise.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Wrote the `Solidity` integer bounds, `AccountConfig.zeroSalt`, and the internal `PersonalMessage` and `Siwe` constants out as literals, so bundlers drop `ox/Solidity`, `ox/Siwe`, `ox/PersonalMessage` and `ox/tempo/AccountConfig` when they are unused.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Marked module-level constants in `Secp256k1`, `P256`, `Ed25519`, `AesGcm`, `MlDsa44`, `WebAuthn`, `Siwe`, `node/Ed25519`, `node/X25519`, `webauthn/Registration`, `trusted-setups/Paths` and `tempo/AccountConfig` as pure, so bundlers drop them when they are unused.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - `Secp256k1`, `P256`, `Ed25519` and `Bls` generate random private keys the way noble does without bundling the curve, so `randomPrivateKey` no longer pulls a whole curve into the bundle.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `Secp256k1.randomPrivateKey`, `P256.randomPrivateKey` and `Bls.randomPrivateKey` performance: the random seed is reduced to a key directly instead of through noble's `mapHashToField`, which measures the curve order bit by bit twice per call (about 10 → 1.7 µs, bundle 4.5 → 2.1 kB). The keys are the same function of the random bytes.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Rlp.toHex` decode every input from its hex form, so it no longer bundles the byte cursor (3.8 kB → 2.1 kB gzipped) and decodes byte input about 1.7x faster; the output and errors are unchanged.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Signature.fromDerHex`, `Signature.fromDerBytes`, `Signature.toDerHex` and `Signature.toDerBytes` encode and decode DER without bundling the secp256k1 curve, with the same range checks and errors.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Signature.from`, `Signature.extract` and `Signature.assert` validate 32-byte `r` and `s` with one regex test instead of parsing them as BigInts, `Signature.extract` and `Signature.fromRpc` skip per-call allocations, and `Hex.padLeft`/`Hex.padRight` return a value that already has the size as is, which cuts memory per call by about 7x for `Signature.from`, 5x for `Signature.extract` and 4x for `Signature.fromRpc`.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Precomputed the constant hashes in `Channel` and wrote its and `ReceivePolicyReceipt`'s ABI items out as JSON, so importing either module no longer hashes or parses ABI at load, and their constants no longer bundle the ABI parser.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.deserialize` throwing a `TypeError` or `SyntaxError` for a field with the wrong RLP shape, such as an authorization with missing fields or a list where a call's value goes; it now throws `TransactionEnvelope.InvalidSerializedError` with the original error as its cause.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved type-checking of `Transaction.toRpc` (core and tempo) for settled transactions by about 5x with an overload that skips inferring `pending`.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved `Bytes.toString`, `Hex.toString` and `Base64.toString` performance on values of up to 64 bytes: they decode from a reused buffer instead of letting `TextDecoder` first move each short array to an `ArrayBuffer` of its own (`Base64.toString` 326 → 151 ns, `Hex.toString` 329 → 134 ns).

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.fromString` and `Hex.fromString` encode strings of up to 64 characters in JavaScript instead of calling `TextEncoder`, which is about 3-4x faster for short strings. The output is unchanged, including U+FFFD for lone surrogates. `Address.checksum` no longer bundles a UTF-8 encoder.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authentication.verify` throwing a `SyntaxError` for malformed `clientDataJSON` instead of returning `false`, and `Registration.verify` throwing it instead of a `Registration.VerifyError`.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Improved tree-shaking of `ox/zod` modules with rolldown: an unused schema whose definition nests zod calls inside an object or array literal is now dropped instead of kept with its module.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `z.RpcSchema` codec calls on a namespace such as `z.RpcSchema.Eth` by about 45×.

- [#720](https://github.com/wevm/ox/pull/720) [`e4fc3ef`](https://github.com/wevm/ox/commit/e4fc3efff57ea87ea26ea997c221a3edcf2150a6) Thanks [@jxom](https://github.com/jxom)! - Made `z.RpcSchema` tree-shakeable, so importing its codecs, `from` or errors no longer bundles every `eth_` and `wallet_` schema.

- [#727](https://github.com/wevm/ox/pull/727) [`13ae075`](https://github.com/wevm/ox/commit/13ae075772f4787d2ad26855e31fff128fe8f1d4) Thanks [@jxom](https://github.com/jxom)! - Marked `ox/zod` schema builders as side-effect-free, so bundlers drop unused `ox/zod` modules.

## 1.8.21

### Patch Changes

- [#716](https://github.com/wevm/ox/pull/716) [`dca97e0`](https://github.com/wevm/ox/commit/dca97e03ac193973f79b7c7f40e37b05ed13915a) Thanks [@brendanjryan](https://github.com/brendanjryan)! - Fixed `Secp256k1.verify` to reject signatures with a high `s` value when verifying against an `address`, matching the `publicKey` path and fixing `SignatureEnvelope.verify` in `ox/tempo`.

## 1.8.20

### Patch Changes

- [#710](https://github.com/wevm/ox/pull/710) [`93ba964`](https://github.com/wevm/ox/commit/93ba964e3f8cdcf9c2762db6f9bf0a92d677ff85) Thanks [@jxom](https://github.com/jxom)! - Fixed the internal ENS module importing the root `ox` barrel, which made `Ens` pull in every ox module for CommonJS consumers.

## 1.8.19

### Patch Changes

- [#693](https://github.com/wevm/ox/pull/693) [`d7b57e1`](https://github.com/wevm/ox/commit/d7b57e1f42aa3eef8c519abe5c80e575754bc01b) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `Authorization.toRpc` (and so `TransactionRequest.toRpc`, `Transaction.toRpc` and the `eip7702Auth` of `UserOperation.toRpc`) to encode `r` and `s` as `uint256` quantities without leading zeros, which geth-based nodes require.

- [#690](https://github.com/wevm/ox/pull/690) [`3f1730c`](https://github.com/wevm/ox/commit/3f1730c4bb3319f28e605cbddf5b45e1af47c6c9) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `BinaryStateTree.merkelize` hashing a 32-byte zero value as an empty leaf, which did not match EIP-7864.

- [#704](https://github.com/wevm/ox/pull/704) [`9c3280b`](https://github.com/wevm/ox/commit/9c3280b37f55caa53764f2a9d7a7976eb3cafbfb) Thanks [@jxom](https://github.com/jxom)! - Fixed `BlockOverrides.toRpc` and the zod `BlockOverrides` schemas to encode `prevRandao` as a 32-byte hash.

- [#703](https://github.com/wevm/ox/pull/703) [`b31cd5d`](https://github.com/wevm/ox/commit/b31cd5d974756c608a2bd1413bcfa3292c5a795d) Thanks [@jxom](https://github.com/jxom)! - Added `requestsHash` (EIP-7685) to `Block.Block`, `Block.toRpc` and the `Block` zod schemas, so post-Prague blocks no longer lose it on a round trip.

- [#712](https://github.com/wevm/ox/pull/712) [`a1641a2`](https://github.com/wevm/ox/commit/a1641a27086017074de855f042b0325ea4d5348e) Thanks [@HereForTheTechNFT](https://github.com/HereForTheTechNFT)! - Fixed `Siwe.validateMessage` to assume the `https` scheme when the message omits `scheme`, per EIP-4361.

- [#705](https://github.com/wevm/ox/pull/705) [`061ebb0`](https://github.com/wevm/ox/commit/061ebb0b9ad8ef12df3aab3fa55fdc3ad5a92e9a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` and `Siwe.parseMessage` to accept an IP literal `domain` with an optional port, such as `[::1]:3000`.

- [#695](https://github.com/wevm/ox/pull/695) [`ccbb1af`](https://github.com/wevm/ox/commit/ccbb1af8374a8648b8950e0869de38c8c0de4959) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `Siwe.isUri` to validate the authority of URIs that have a path, so `Siwe.createMessage` rejects a `uri` or resource such as `uri://[::300.0.0.0]/p` the same way it already rejected `uri://[::300.0.0.0]`.

- [#705](https://github.com/wevm/ox/pull/705) [`061ebb0`](https://github.com/wevm/ox/commit/061ebb0b9ad8ef12df3aab3fa55fdc3ad5a92e9a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` and `Siwe.parseMessage` accepting a comma in `scheme`.

- [#705](https://github.com/wevm/ox/pull/705) [`061ebb0`](https://github.com/wevm/ox/commit/061ebb0b9ad8ef12df3aab3fa55fdc3ad5a92e9a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw `InvalidMessageFieldError` when `statement` contains a carriage return, `U+2028` or `U+2029`.

- [#691](https://github.com/wevm/ox/pull/691) [`6b94083`](https://github.com/wevm/ox/commit/6b94083959ca0f72f7eb36c5ab003b6619abfdc7) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `Transaction.toRpc` to encode a legacy transaction's `v` without the one-byte limit, so EIP-155 transactions whose `v` is above 255 (chain IDs from 110) no longer throw `Hex.IntegerOutOfRangeError`.

- [#694](https://github.com/wevm/ox/pull/694) [`f0aaee7`](https://github.com/wevm/ox/commit/f0aaee7c7d78858f5381ee440e6377e872de8525) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed the `ox/zod` `Authorization.Signed` schemas (and so `Transaction.Eip7702`) to accept RPC `r` and `s` values below `2**248`, which nodes send without leading zeros, decoding them to 32-byte hex like `Authorization.fromRpc` and encoding them back to quantities.

- [#701](https://github.com/wevm/ox/pull/701) [`4c70533`](https://github.com/wevm/ox/commit/4c70533519a6e4bc77f66967314ee5994ca8a531) Thanks [@Iamsohungrynow](https://github.com/Iamsohungrynow)! - Fixed the zod `Signature.Legacy` schema to accept EIP-155 `v` values above 255.

## 1.8.18

### Patch Changes

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` and `AbiEvent.decode` to throw `AbiParameters.BytesSizeMismatchError` for `bytesN` values whose padding bytes are not zero.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Tightened the `AbiParameters.decode` read size limit from 32 bytes per byte of data to two, keeping the allowance of 32 bytes per allowed repeated read (256 KiB by default), so that offsets pointing many times at one region can add at most that fixed allowance to the decoded value rather than up to 32 times the data size.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` and the ABI encoders built on it to throw `Hex.InvalidHexValueError` for `bytes` values containing non-hex characters instead of copying those characters into the output.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode`, `AbiEvent.decodeLog` and `AbiEvent.extractLogs` to reject indexed value topics longer than 32 bytes (`Hex.SizeOverflowError`), `address` topics with non-hex characters when decoded with `checksumAddress: false` (`Address.InvalidAddressError`, as with checksumming), and `bytesN` topics with non-hex characters (`Hex.InvalidHexValueError`).

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Cached `AbiItem.getSignatureHash` and the selectors derived from it per ABI item object, which speeds up `AbiEvent.decodeLog` and encoding with plain ABI items, so an item mutated after it was first hashed keeps its first hash until `Caches.clear` runs.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Added `Cbor.DepthLimitExceededError`, which `Cbor.decode` throws for values nested more than 1024 levels deep instead of overflowing the stack.

- [#675](https://github.com/wevm/ox/pull/675) [`9d8389c`](https://github.com/wevm/ox/commit/9d8389c45477a46dcdae8876af57e87793fb34cc) Thanks [@pucedoteth](https://github.com/pucedoteth)! - Fixed the `Cbor.NumberTooLargeError` message to state the integer range `Cbor.encode` supports (`-4294967296` to `4294967295`) instead of `Number.MAX_SAFE_INTEGER`.

- [#683](https://github.com/wevm/ox/pull/683) [`7421689`](https://github.com/wevm/ox/commit/7421689c995589451e222042d6752d4cabbf7463) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encodePacked` to throw `Hex.InvalidLengthError` for `bytes` hex values with an odd number of digits instead of returning misaligned data.

- [#697](https://github.com/wevm/ox/pull/697) [`be605c1`](https://github.com/wevm/ox/commit/be605c10229dfb21c47ea254d09a6f07fa5f81bc) Thanks [@adraffy](https://github.com/adraffy)! - Switched `Ens.normalize` from `@adraffy/ens-normalize` to `@adraffy/ens-normalize.ts`. Output and error messages are unchanged. The new package is smaller, and normalizing names with emoji no longer fails on Hermes (React Native).

- [#683](https://github.com/wevm/ox/pull/683) [`7421689`](https://github.com/wevm/ox/commit/7421689c995589451e222042d6752d4cabbf7463) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc6492.universalSignatureValidatorBytecode` to return `false` when `ecrecover` yields the zero address, so a malformed signature no longer verifies for the zero address.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Changed `Hex.concat` to drop the first two characters of every value, as it already did when given two values, instead of removing the first `0x` found anywhere in each value.

- [#686](https://github.com/wevm/ox/pull/686) [`93361ec`](https://github.com/wevm/ox/commit/93361ec5a90899332a7091d600fedfc9324ef829) Thanks [@jxom](https://github.com/jxom)! - Improved performance and memory use of `Blobs.from`, `Blobs.to`, `AbiParameters.decode`, `Bytes.toBigInt`, `TypedData` hashing (type hashes are now cached), `Base58` encoding and decoding, `Hex.validate` and `Bytes.validate` (which no longer throw and catch internally), and concurrent `VirtualMaster.mineSaltAsync` worker pool setup.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.HttpError` to show a string request body as is instead of JSON-encoding it a second time.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction.fromRpc`, `TransactionReceipt.fromRpc` (including its frame receipts and the `ox/tempo` variant) and `FrameReceipt.fromRpc` to map only known types and statuses, so that values such as `constructor`, `toString` or `__proto__` no longer resolve to `Object.prototype` members.

- [#689](https://github.com/wevm/ox/pull/689) [`03aeea3`](https://github.com/wevm/ox/commit/03aeea347bdf132ee44fc073e92064e4c0cd6410) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` to reject with `Promise.TimeoutError` when the timeout elapses even if a custom `fetchFn` ignores the abort signal.

- [#681](https://github.com/wevm/ox/pull/681) [`9602044`](https://github.com/wevm/ox/commit/960204486690afb751328c46d3d73ff3da1d01e0) Thanks [@bdchatham](https://github.com/bdchatham)! - Fixed `ZoneId.fromChainId` for zones of Tempo chains other than mainnet and Moderato, whose chain IDs carry the source chain ID in the high 32 bits and the zone ID in the low 32 bits.

## 1.8.17

### Patch Changes

- [#676](https://github.com/wevm/ox/pull/676) [`53558ba`](https://github.com/wevm/ox/commit/53558bab4e133923891b795baf6430e390bae3c5) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.deserialize` and `SignatureEnvelope.fromRpc` in `ox/tempo` to split WebAuthn data into `authenticatorData` and `clientDataJSON` in time linear in its size instead of quadratic.

## 1.8.16

### Patch Changes

- [#611](https://github.com/wevm/ox/pull/611) [`27bac43`](https://github.com/wevm/ox/commit/27bac436c8950132869adb7d28949f0f92056ac0) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to limit the total number of bytes read to 32 times the size of the data plus the repeated-read allowance, and to throw when dynamic values with overlapping data exceed it.

- [#613](https://github.com/wevm/ox/pull/613) [`af4199b`](https://github.com/wevm/ox/commit/af4199bf201b5814ff7e996b80fa70c9d39a67d3) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.decodeData` and `AbiError.decode` to throw `SelectorMismatchError` when the selector in `data` does not match the item or one of its overloads.

- [#615](https://github.com/wevm/ox/pull/615) [`a45444a`](https://github.com/wevm/ox/commit/a45444abed43d6a6ed37607ba0a21c3c5b681563) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to throw when the 32-byte slot of a fixed-size `bytesN` value is cut short, as it does for other static types.

- [#617](https://github.com/wevm/ox/pull/617) [`8f4da51`](https://github.com/wevm/ox/commit/8f4da514d1caea31ba644e53f1afa2e1e890921e) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` to reject `bytes` and `bytesN` values with an odd number of hex digits, and `TypedData.assert` to reject such `bytesN` values, instead of encoding them with a trailing zero nibble.

- [#619](https://github.com/wevm/ox/pull/619) [`2f8ee9c`](https://github.com/wevm/ox/commit/2f8ee9c2509c92e9a932867098e56aaa105c4255) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode` to resolve overloaded events by the selector in `topics[0]` instead of always decoding with the overload picked by name.

- [#621](https://github.com/wevm/ox/pull/621) [`32f10f7`](https://github.com/wevm/ox/commit/32f10f7b7d43e9e7a8a6498d9cf28cbad352dfd9) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.extractLogs` to return keyed `args` for events with both named and unnamed inputs, matching `AbiEvent.decode`, and fixed `AbiEvent.assertArgs` and the `args` filter to reject positional arguments compared against keyed arguments.

- [#623](https://github.com/wevm/ox/pull/623) [`9b5aefe`](https://github.com/wevm/ox/commit/9b5aefe544423dca7f7d499978e8ca74768a6399) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode`, `AbiEvent.decodeLog` and `AbiEvent.extractLogs` to reject indexed `address`, `bool`, `intN` and `uintN` topics that are not canonical 32-byte ABI words, as `AbiParameters.decode` does.

- [#624](https://github.com/wevm/ox/pull/624) [`9e7197b`](https://github.com/wevm/ox/commit/9e7197ba57172bc48117a112da33c298ab0d3f4a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Address.fromPublicKey` to throw `PublicKey.InvalidError` for a compressed public key instead of deriving an address from the `x` coordinate alone.

- [#626](https://github.com/wevm/ox/pull/626) [`8fd15ed`](https://github.com/wevm/ox/commit/8fd15ede9e9b54aecd8808f798133af187fa5985) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromTuple` and `Authorization.fromRpc` to throw `Hex.IntegerOutOfRangeError` for a chain ID that is not a safe integer instead of returning a rounded or `NaN` chain ID.

- [#628](https://github.com/wevm/ox/pull/628) [`ac62b90`](https://github.com/wevm/ox/commit/ac62b9057d98ea5cc5318d5f295196fb0418d9d3) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromTuple` to throw `Authorization.InvalidError` unless the tuple has three or six elements, and `TxEnvelopeEip7702.deserialize` to require six-element authorization tuples.

- [#630](https://github.com/wevm/ox/pull/630) [`d472e23`](https://github.com/wevm/ox/commit/d472e2396f93ff1a95b8fde2aef9d1df4a5f54a0) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.hash` for EntryPoint 0.7 in `ox/erc4337` to hash the same `initCode` as `UserOperation.toPacked`, so a `factory` without `factoryData` is included in the hash.

- [#632](https://github.com/wevm/ox/pull/632) [`3627f73`](https://github.com/wevm/ox/commit/3627f73d148d5f809e072cd22072b23eadf39600) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute.decodeData` and `Execute.decodeBatchOfBatchesData` in `ox/erc7821` to decode only calldata in their own execution modes and throw `Execute.UnsupportedModeError` for any other mode.

- [#634](https://github.com/wevm/ox/pull/634) [`24fb8d1`](https://github.com/wevm/ox/commit/24fb8d1ca0200b8b4f186b6b6ae3cbf696031f22) Thanks [@jxom](https://github.com/jxom)! - Fixed `Keystore.encrypt` and `Keystore.decrypt` to throw `Keystore.InvalidKeySizeError` when the key is shorter than 32 bytes.

- [#636](https://github.com/wevm/ox/pull/636) [`89c70df`](https://github.com/wevm/ox/commit/89c70df5b544c28f55536abe261d2cad5cb5d6a6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Secp256k1.verify` to hash the payload with sha256 when `hash: true` is used with `address`, matching the `publicKey` form.

- [#638](https://github.com/wevm/ox/pull/638) [`19c3335`](https://github.com/wevm/ox/commit/19c333540d6ec76f704862563abfbd369626f3b2) Thanks [@jxom](https://github.com/jxom)! - Fixed `Signature.assert` to reject a `yParity` that is not exactly `0` or `1`, and `Signature.toTuple` to throw on an invalid or missing `yParity` instead of encoding it by truthiness.

- [#640](https://github.com/wevm/ox/pull/640) [`7a1a915`](https://github.com/wevm/ox/commit/7a1a915be2c7d22e44941cafe3e089b4eeb9a02d) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` to return an empty object when a message has text that is not part of the EIP-4361 prefix or suffix, such as `Expiration Time` and `Not Before` lines that are out of order, and to parse in linear time.

- [#642](https://github.com/wevm/ox/pull/642) [`f620088`](https://github.com/wevm/ox/commit/f6200887964cc01e3ec7ba0ae5b6f19a707b340e) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw `InvalidMessageFieldError` when `requestId` contains a line feed or carriage return.

- [#644](https://github.com/wevm/ox/pull/644) [`f3a6299`](https://github.com/wevm/ox/commit/f3a62994f15e814e5b7127f7e2659d50f626d58c) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.assert`, `TxEnvelopeTempo.serialize`, and Tempo `TransactionRequest.fromRpc` to throw for a fee payer signature whose `yParity` is not `0` or `1`, instead of encoding it as `1`.

- [#646](https://github.com/wevm/ox/pull/646) [`1081276`](https://github.com/wevm/ox/commit/10812761111649a803b0c86115b4abe819d3ccc5) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.from`, `toTuple`, and `toRpc` (and the `ox/zod/tempo` `Scope` schema) to reject a scope with `recipients` and no `selector`.

- [#648](https://github.com/wevm/ox/pull/648) [`3417895`](https://github.com/wevm/ox/commit/34178955d12f0982c05f3c0b4a6c1a1963d574d6) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.assert`, `deserialize`, `fromRpc`, and `toRpc` to reject a keychain signature whose inner signature is itself a keychain signature.

- [#650](https://github.com/wevm/ox/pull/650) [`2b48062`](https://github.com/wevm/ox/commit/2b480627b0bf968dce77e6d6b2dcdeab530ba968) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.assert` and `SignatureEnvelope.validate` to reject an envelope with an unsupported `type`.

- [#652](https://github.com/wevm/ox/pull/652) [`a15cab8`](https://github.com/wevm/ox/commit/a15cab84eea1aa2c8c447e4fb3fc1e9c24d616ec) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.assert` to throw `InvalidValidityBoundError` when `validBefore` or `validAfter` is not a non-negative safe integer number, instead of serializing a bigint or hex bound as unset.

- [#654](https://github.com/wevm/ox/pull/654) [`40f9fac`](https://github.com/wevm/ox/commit/40f9fac83fb74bc06a31cff256f6eda379b8e2ba) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.deserialize` and `SignatureEnvelope.fromRpc` to reject WebAuthn signatures larger than the 2048-byte protocol maximum.

- [#656](https://github.com/wevm/ox/pull/656) [`f14c9be`](https://github.com/wevm/ox/commit/f14c9be8448a7f3c206149b20484d3db66ac9f5c) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.assert`, `TxEnvelopeEip2930.assert`, `TxEnvelopeEip1559.assert` and `TxEnvelopeTempo.assert` to throw `InvalidChainIdError` for a `chainId` that is not a positive safe integer.

- [#658](https://github.com/wevm/ox/pull/658) [`b06a125`](https://github.com/wevm/ox/commit/b06a1250f9365dc1ea5396f47071deb362986d61) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.deserialize` to validate unsigned transactions and to reject nested lists, a `v` above the safe integer range, and `gasPrice`, `r` or `s` values longer than 32 bytes.

- [#660](https://github.com/wevm/ox/pull/660) [`f6d2f2b`](https://github.com/wevm/ox/commit/f6d2f2b65d27d93afa2c25925122f2e192d236bc) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.hash` (with `presign`) and `TxEnvelopeLegacy.getSignPayload` to derive the chain ID from an EIP-155 `v` when the envelope has no `chainId`.

- [#662](https://github.com/wevm/ox/pull/662) [`bf4a8da`](https://github.com/wevm/ox/commit/bf4a8dade6b4df54aa5db43c53538264c47fe7bc) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.serialize` to throw when an envelope's `v` does not match its `chainId`, and to throw `Signature.InvalidVError` when `v` is not a valid parity for the given `chainId`.

- [#664](https://github.com/wevm/ox/pull/664) [`b1cb7ba`](https://github.com/wevm/ox/commit/b1cb7ba6eada4b99dbb76660a6e3f0f3620e86a0) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.extractEip712DomainTypes` to include every domain field that is present, so a string `chainId` is hashed instead of left out of the derived domain.

- [#666](https://github.com/wevm/ox/pull/666) [`07e1148`](https://github.com/wevm/ox/commit/07e114898e619ef185649caa5a21e3494efaadeb) Thanks [@jxom](https://github.com/jxom)! - Fixed `Value.from` and `Value.format` to trim trailing zeros in time linear in the length of the fraction.

- [#668](https://github.com/wevm/ox/pull/668) [`fa5a1f1`](https://github.com/wevm/ox/commit/fa5a1f1ec48f706c83400439daa7b71e2710abfc) Thanks [@jxom](https://github.com/jxom)! - Fixed `Registration.verify` in `ox/webauthn` to derive `deviceType` from the backup eligibility (BE) flag and to always return `backedUp` from the backup state (BS) flag.

- [#670](https://github.com/wevm/ox/pull/670) [`90af78b`](https://github.com/wevm/ox/commit/90af78b6b9611ab7fe758516f6786b734ee3c22f) Thanks [@jxom](https://github.com/jxom)! - Fixed `ox/zod/tempo` `SignatureEnvelope` to derive `yParity` from `v` values above `Number.MAX_SAFE_INTEGER` exactly and to reject a secp256k1 RPC signature that has neither `yParity` nor a supported `v`.

## 1.8.15

### Patch Changes

- [#606](https://github.com/wevm/ox/pull/606) [`4804c39`](https://github.com/wevm/ox/commit/4804c39a9b68a86d44d3a81d7819f8943aac3402) Thanks [@jxom](https://github.com/jxom)! - Added `SignaturePreAuthorized` to `ox/tempo` for [TIP-1165](https://tips.sh/1165) pre-authorized access key signatures: `wrap`, `unwrap`, `from`, `assert` and `validate`.

## 1.8.14

### Patch Changes

- [#602](https://github.com/wevm/ox/pull/602) [`15ef7a4`](https://github.com/wevm/ox/commit/15ef7a4c57b2bbbbb1839fc508e05c5f3cf9dfc9) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiError.decode` to resolve overloaded errors by the selector in `data` instead of always decoding with the first matching overload.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` and `AbiEvent.extractLogs` not matching integer arguments given as a `number` against values decoded as `bigint`, or as a `bigint` against small integers decoded as `number`.

- [#588](https://github.com/wevm/ox/pull/588) [`816729d`](https://github.com/wevm/ox/commit/816729d944f5fc21f79059ba0aa5c782da0fecb5) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.encode` accepting out-of-range values for indexed `intN`/`uintN` (N < 256) and wrong-sized `bytesN` (N < 32) arguments instead of throwing.

- [#576](https://github.com/wevm/ox/pull/576) [`a6af44f`](https://github.com/wevm/ox/commit/a6af44f7e4dee8dee618e09554db06d56cb31c31) Thanks [@jxom](https://github.com/jxom)! - Added `userAddress` to `AccountOperation` transaction operations, so a configurable account acting as an access key (TIP-1111) can collect owner approvals and serialize a keychain V2 envelope for its parent.

- [#564](https://github.com/wevm/ox/pull/564) [`b03705a`](https://github.com/wevm/ox/commit/b03705a605362b36df1503644626b55fab7b0aea) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decodeLog` and `AbiEvent.extractLogs` to decode anonymous event logs when every event in the ABI is anonymous or, for `extractLogs`, when `eventName` names the event, throwing `AbiEvent.AnonymousEventAmbiguityError` from `decodeLog` when several anonymous events fit.

- [#580](https://github.com/wevm/ox/pull/580) [`b0994e1`](https://github.com/wevm/ox/commit/b0994e11efa93ed500b15adda6fd3846842fc82c) Thanks [@jxom](https://github.com/jxom)! - Fixed `Base32.toBytes` and `Base32.toHex` accepting non-canonical input (non-zero trailing bits or an impossible length) by throwing `Base32.InvalidPaddingError`.

- [#573](https://github.com/wevm/ox/pull/573) [`5ba70c0`](https://github.com/wevm/ox/commit/5ba70c09cc137ec3e0995019f51278c7b58e6600) Thanks [@RaphaelFakhri](https://github.com/RaphaelFakhri)! - Fixed `Cbor.decode` to decode a `__proto__` map key as an own property instead of replacing the prototype of the decoded object.

- [#503](https://github.com/wevm/ox/pull/503) [`97a4cce`](https://github.com/wevm/ox/commit/97a4ccea65002c048185cfaf3c54de88a7b3d02b) Thanks [@ara-stock](https://github.com/ara-stock)! - Fixed `CompactSize.toBytes` and `CompactSize.toHex` silently truncating values larger than `2^64 - 1` instead of throwing.

- [#591](https://github.com/wevm/ox/pull/591) [`401173c`](https://github.com/wevm/ox/commit/401173cd1f0d0359581251ac92169b2fbd239662) Thanks [@jxom](https://github.com/jxom)! - Fixed `Attribution.fromData` to return `undefined` when a codes or CBOR length field claims more bytes than precede it.

- [#584](https://github.com/wevm/ox/pull/584) [`7f37495`](https://github.com/wevm/ox/commit/7f37495e326be9f75f82736d7b425263a6b96997) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toBigInt` and `Hex.toNumber` throwing on odd-length hex with `signed: true`, and `Hex.fromNumber` returning `0x0` for a negative number with `signed: true` and no `size`.

- [#596](https://github.com/wevm/ox/pull/596) [`80d74c1`](https://github.com/wevm/ox/commit/80d74c1e1a62cf50347e3a82a66a9f2b27550bb2) Thanks [@jxom](https://github.com/jxom)! - Fixed `Rlp.toBytes` and `Rlp.toHex` to reject non-canonical encodings (a single byte below `0x80` with a length prefix, or a long-form or zero-padded length) with `Rlp.NonCanonicalError`.

- [#569](https://github.com/wevm/ox/pull/569) [`7a564af`](https://github.com/wevm/ox/commit/7a564af1ca4038d8b0a1ff9e1fd6637f63a6752b) Thanks [@gakonst](https://github.com/gakonst)! - Improved validation performance in `Hex.assert`, `Value`, `TypedData`, `Siwe.isUri`, ABI overload resolution, and the `ox/zod` hex, address, quantity, and Solidity type schemas by reusing module-level regular expressions instead of recreating them on every call.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bytes.fromHex` and `Hex.toBytes` shifting the bytes of odd-length hex values when `size` was specified.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` sending both the default and the caller's `Content-Type` when `fetchOptions.headers` set it, instead of the caller's value alone.

- [#570](https://github.com/wevm/ox/pull/570) [`8a9f850`](https://github.com/wevm/ox/commit/8a9f850a5fba1f5d8a3c193f948c1b23f8817d60) Thanks [@gakonst](https://github.com/gakonst)! - Improved `AbiItem.getSignatureHash` and `AbiItem.getSelector` performance, along with the selector lookups in `AbiItem.fromAbi`, `AbiFunction.decodeData`, `AbiEvent.decodeLog` and `AbiEvent.extractLogs`, by caching signature hashes by normalized signature in a bounded cache that `Caches.clear` and engine changes reset.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.validateMessage` accepting a message with a nonce shorter than 8 alphanumeric characters or a version other than `1`, which EIP-4361 does not allow.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` throwing `AbiItem.AmbiguityError` for `string` and `bytes` overloads when the argument is a plain string; only hex strings and `Uint8Array` values now match `bytes`.

- [#582](https://github.com/wevm/ox/pull/582) [`8d042de`](https://github.com/wevm/ox/commit/8d042deb725dd043996d94c82708b006d92ae5e6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Tick.fromPrice` accepting negative prices between -1 and 0 as their positive counterparts instead of throwing `Tick.PriceOutOfBoundsError`.

- [#600](https://github.com/wevm/ox/pull/600) [`8228e04`](https://github.com/wevm/ox/commit/8228e04b6156d507ea0226f22de7a723bcf343bd) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert` and `TypedData.validate` (and so `TypedData.getSignPayload` and `TypedData.serialize`) rejecting struct names that contain `:`, such as `HyperliquidTransaction:SendAsset`.

- [#593](https://github.com/wevm/ox/pull/593) [`c370946`](https://github.com/wevm/ox/commit/c370946b7b7b9783cd7a65e347c929a1d36663d9) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.toPacked` and `UserOperation.toInitCode` to keep the padded EIP-7702 `0x7702` initCode marker expected by EntryPoint 0.8 and 0.9, using the delegate address only with the new `forHash` option.

- [#598](https://github.com/wevm/ox/pull/598) [`b2771c8`](https://github.com/wevm/ox/commit/b2771c8340ff47f82deac9bd4b74bf1a6c9fada1) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.decodeData` returning `undefined` when a function name has a zero-input overload and the calldata targets another overload, by keeping the other overloads on items `fromAbi` resolves without `args`.

## 1.8.13

### Patch Changes

- [#560](https://github.com/wevm/ox/pull/560) [`ca4d7b7`](https://github.com/wevm/ox/commit/ca4d7b7bc39d8636f9449af54cef0b491e02f93b) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` resolving indistinguishable overloads, such as `bytes32` and `bytes`, `uint256` and `int256`, or `uint256[]` and `uint256[2]`, to the last match. It now throws `AbiItem.AmbiguityError`, and a selector selects the overload. An overload matches only an integer in its range or fixed bytes of its size.

- [#558](https://github.com/wevm/ox/pull/558) [`e7600e0`](https://github.com/wevm/ox/commit/e7600e07178f51762f3741c70572228623a36459) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` accepting `intN`/`uintN` words outside the declared type's range and `address` words with non-zero padding; it now throws `Hex.IntegerOutOfRangeError` or `Address.InvalidAddressError`, matching Solidity's `abi.decode`.

- [#539](https://github.com/wevm/ox/pull/539) [`24b4a3d`](https://github.com/wevm/ox/commit/24b4a3d111074749bede87e7b2a18915c280492c) Thanks [@jxom](https://github.com/jxom)! - Typed the `eth_fillTransaction` result `tx` as a `OneOf` union so common fields like `gas` are readable as optional across all envelope types.

- [#554](https://github.com/wevm/ox/pull/554) [`14ae9ac`](https://github.com/wevm/ox/commit/14ae9acc9d6a8793c5b48ce92ce2a3243e99d0b6) Thanks [@jxom](https://github.com/jxom)! - Deprecated `KeyAuthorization` `isAdmin` and updated `account` docs for TIP-1137, which removes admin access keys at T14 while keeping their wire encoding decodable.

- [#560](https://github.com/wevm/ox/pull/560) [`ca4d7b7`](https://github.com/wevm/ox/commit/ca4d7b7bc39d8636f9449af54cef0b491e02f93b) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeEip1559.assert`, `TxEnvelopeEip4844.assert`, `TxEnvelopeEip7702.assert`, and `TxEnvelopeTempo.assert` accepting a `maxPriorityFeePerGas` above a zero `maxFeePerGas`. Their `deserialize` functions now read an empty `maxFeePerGas` as zero when a tip is set, so such a transaction throws `TransactionEnvelope.TipAboveFeeCapError`. Zero fees now show in the error messages.

- [#560](https://github.com/wevm/ox/pull/560) [`ca4d7b7`](https://github.com/wevm/ox/commit/ca4d7b7bc39d8636f9449af54cef0b491e02f93b) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert` and `TypedData.validate` accepting invalid struct names, such as `uint7`, `bytes32` or `Foo.Bar`, and invalid field types, such as `uint`, `uint7`, `bytes0` or an undefined struct, including in structs referenced only as array elements. They now throw `TypedData.InvalidStructTypeError` and the new `TypedData.InvalidTypeError`. `TypedData.encodeType` now includes struct names that contain `$`.

## 1.8.12

### Patch Changes

- [#534](https://github.com/wevm/ox/pull/534) [`93bc744`](https://github.com/wevm/ox/commit/93bc7446fa77bf3955c3cea2c56125e06bf733dd) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Derived configurable account addresses from the initial config hash instead of a recovery factory (tempoxyz/tempo#8595), so `AccountConfig.getAddress` no longer takes a `factory` option.

## 1.8.11

### Patch Changes

- [#530](https://github.com/wevm/ox/pull/530) [`e8f3251`](https://github.com/wevm/ox/commit/e8f32512bba6a0fa11b2b1d6647ec27df6f23f9e) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromRpc`, `Authorization.fromTuple`, `Authorization.toTuple`, and the zod `Authorization` schemas rejecting an EIP-7702 authorization `yParity` above 1, which made valid transactions fail to deserialize, serialize, or hash.

- [#530](https://github.com/wevm/ox/pull/530) [`e8f3251`](https://github.com/wevm/ox/commit/e8f32512bba6a0fa11b2b1d6647ec27df6f23f9e) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` rejecting domains with a punycode (internationalized) top-level domain, such as `example.xn--p1ai`, and accepting top-level domain labels longer than 63 characters.

## 1.8.10

### Patch Changes

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` and `AbiEvent.extractLogs` `args` filters not matching non-indexed `string` and `bytes` values, data-decoded indexed values in non-strict mode, or `bytes` values in a different hex case.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` overload resolution for arrays with a `0` in the element size (e.g. `uint160[]`) or the wrong fixed length, tuple objects with reordered keys, and ambiguous `address[]` overloads.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Added an `even` option to `Hex.assert` and `Hex.validate` that rejects hex values with an odd number of hexadecimal characters.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` throwing when `fetchOptions.signal` is set on runtimes without `AbortSignal.any`.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` not applying `timeout` to reading the response body.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `Signature.toHex` and `Signature.toBytes` producing a malformed signature when `r` or `s` is shorter than 32 bytes.

- [#526](https://github.com/wevm/ox/pull/526) [`71decbb`](https://github.com/wevm/ox/commit/71decbb7bd1d30156cbcc8d9842410c57c136c25) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.extractEip712DomainTypes` (and `TypedData.encode`, `TypedData.getSignPayload`, `TypedData.hashDomain`) dropping an empty `version` from the `EIP712Domain` type.

## 1.8.9

### Patch Changes

- [#518](https://github.com/wevm/ox/pull/518) [`010d6b5`](https://github.com/wevm/ox/commit/010d6b53d74c01b674d82de07887786a2f4b7b18) Thanks [@jxom](https://github.com/jxom)! - Added `AccountConfig.fromUpgrade` for deriving the version-one config an account installs when it migrates in place with `upgradeAccount` (TIP-1113).

- [#518](https://github.com/wevm/ox/pull/518) [`010d6b5`](https://github.com/wevm/ox/commit/010d6b53d74c01b674d82de07887786a2f4b7b18) Thanks [@jxom](https://github.com/jxom)! - Fixed `AccountSimulation.toRpc` passing through empty and 3-byte `keyData`, which the Tempo node rejects, by shimming them into a 2-byte length hint.

- [#518](https://github.com/wevm/ox/pull/518) [`010d6b5`](https://github.com/wevm/ox/commit/010d6b53d74c01b674d82de07887786a2f4b7b18) Thanks [@jxom](https://github.com/jxom)! - Renamed the Tempo configurable account hash domains from `tempo:multisig:*` to `tempo:configurable-account:*` to match Tempo main (tempoxyz/tempo#8502), which changes every `AccountConfig.getAddress`, `AccountConfig.getCommitment`, and `AccountConfig.getSignPayload` result.

- [#518](https://github.com/wevm/ox/pull/518) [`010d6b5`](https://github.com/wevm/ox/commit/010d6b53d74c01b674d82de07887786a2f4b7b18) Thanks [@jxom](https://github.com/jxom)! - Renamed the configurable account RPC key type from `multisig` to `configurableAccount` and `TransactionRequest.multisigSimulation` to `configurableAccountSimulation`, and added the optional `AccountSimulation` grant `signer`, to match the Tempo node.

  ```diff
  - { keyType: 'multisig', multisigSimulation: spec }
  + { keyType: 'configurableAccount', configurableAccountSimulation: spec }
  ```

- [#518](https://github.com/wevm/ox/pull/518) [`010d6b5`](https://github.com/wevm/ox/commit/010d6b53d74c01b674d82de07887786a2f4b7b18) Thanks [@jxom](https://github.com/jxom)! - Stopped requiring an `account` binding on configurable account key grants, so `KeyAuthorization` and its zod schemas accept every grant the Tempo node accepts, and deprecated `KeyAuthorization.MissingAccountError`, which is no longer thrown.

## 1.8.8

### Patch Changes

- [#516](https://github.com/wevm/ox/pull/516) [`36dce4a`](https://github.com/wevm/ox/commit/36dce4a2b18831e555ce98eafa4ad616a1e9bbe2) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.getSignature` (and `AbiFunction.getSelector`, `AbiEvent.getSelector`) dropping the first parameter when a space directly follows an opening parenthesis.

## 1.8.7

### Patch Changes

- [#508](https://github.com/wevm/ox/pull/508) [`42a84e6`](https://github.com/wevm/ox/commit/42a84e64caeb1cb55ed7e36f0135dbc504fcc346) Thanks [@jxom](https://github.com/jxom)! - Renamed the Tempo multisig account APIs to configurable accounts (TIP-1107), including the `account_` relay RPC namespace, raised `AccountConfig.maxThreshold` to `255` per TIP-1114, and added `AccountConfig.update` for deriving the next config after an owner update.

  ```diff
  - import { MultisigConfig, MultisigOperation, MultisigSimulation } from 'ox/tempo'
  + import { AccountConfig, AccountOperation, AccountSimulation } from 'ox/tempo'

  - const initialConfig = MultisigConfig.from({ owners, threshold: 2 })
  + const initialConfig = AccountConfig.from({ owners, threshold: 2 })

  - SignatureEnvelope.sortMultisigApprovals({ account, config, payload, signatures })
  + SignatureEnvelope.sortApprovals({ account, config, payload, signatures })

  - if (signature.type === 'multisig') signature satisfies SignatureEnvelope.Multisig
  + if (signature.type === 'configurable') signature satisfies SignatureEnvelope.Configurable

  - KeyAuthorization.from({ account, address, chainId, type: 'multisig' })
  + KeyAuthorization.from({ account, address, chainId, type: 'configurable' })

  - TransactionRequest.toRpc({ from, keyType: 'multisig', multisigSimulation })
  + TransactionRequest.toRpc({ accountSimulation, from, keyType: 'configurable' })

  - RpcSchema.from<RpcSchemaTempo.Multisig>() // multisig_getConfig, multisig_getOperation, ...
  + RpcSchema.from<RpcSchemaTempo.Account>() // account_getConfig, account_getOperation, ...
  ```

## 1.8.6

### Patch Changes

- [#497](https://github.com/wevm/ox/pull/497) [`ee2bce9`](https://github.com/wevm/ox/commit/ee2bce93a9a4d70923d3798b830ee49df1ebaf85) Thanks [@decofe](https://github.com/decofe)! - Added the TIP-1006 `burnAt` role (`BURN_AT_ROLE`) to `TokenRole`.

- [#506](https://github.com/wevm/ox/pull/506) [`ce81454`](https://github.com/wevm/ox/commit/ce814549fdea8b0fd091b36432c5a96616ba5d1a) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization` encoding to keep absent `limits` (unlimited) distinct from an empty `limits` list (deny-all), matching the Tempo node.

## 1.8.5

### Patch Changes

- [#493](https://github.com/wevm/ox/pull/493) [`7a7b37d`](https://github.com/wevm/ox/commit/7a7b37d6e9461964d41cdfa061fcfa13b952704c) Thanks [@jxom](https://github.com/jxom)! - Added optional `nonceKeys` to `eth_getTransactionCount` requests.

  ```ts
  const nonce = await provider.request({
    method: "eth_getTransactionCount",
    params: [address, "pending", ["0x1", "0x2"]],
  });
  ```

## 1.8.4

### Patch Changes

- [#489](https://github.com/wevm/ox/pull/489) [`277594a`](https://github.com/wevm/ox/commit/277594a1f489dd612bc25cfb73006c9050a61f7c) Thanks [@jxom](https://github.com/jxom)! - Added EIP-8250 keyed frame nonces with shared `nonce` sequences while preserving the original EIP-8141 encoding when `nonceKeys` is omitted.

  ```ts
  import { TxEnvelopeEip8141 } from "ox";

  const envelope = TxEnvelopeEip8141.from({
    chainId: 1,
    sender: "0x1111111111111111111111111111111111111111",
    frames: [{ mode: "sender", executionGas: 50_000n }],
    nonceKeys: [1n, 2n],
    nonce: 0n,
  });
  ```

## 1.8.3

### Patch Changes

- [#482](https://github.com/wevm/ox/pull/482) [`9d2ab90`](https://github.com/wevm/ox/commit/9d2ab900d397066d036ddedef655d1a9da26a014) Thanks [@jxom](https://github.com/jxom)! - Fixed empty protocol signature placeholders in frame signature validation, encoding, and transaction signing payloads.

## 1.8.2

### Patch Changes

- [`03eb47a`](https://github.com/wevm/ox/commit/03eb47a4c5d87b52215cbf345a95da854add9f26) Thanks [@jxom](https://github.com/jxom)! - Renamed `Frame.gas` to `Frame.executionGas`.

  ```ts
  import { Frame } from "ox";

  Frame.from({ executionGas: 50_000n, stateGas: 1_000n });
  ```

- [#480](https://github.com/wevm/ox/pull/480) [`1ae6d07`](https://github.com/wevm/ox/commit/1ae6d078ee65b56983b6a5b9c4e7210aa38d3e37) Thanks [@jxom](https://github.com/jxom)! - Aligned to the frame transaction spec.

- [#471](https://github.com/wevm/ox/pull/471) [`1270b42`](https://github.com/wevm/ox/commit/1270b4279a48acea5f2e397c19fa252342f30f90) Thanks [@jxom](https://github.com/jxom)! - Added hex signature support for secp256k1 and P256 frame signature entries.

  ```ts
  import { FrameSignature, Signature } from "ox";

  declare const signature: Signature.Signature;

  FrameSignature.from({
    scheme: "secp256k1",
    signature: Signature.toHex(signature),
  });
  ```

- [#477](https://github.com/wevm/ox/pull/477) [`10075a8`](https://github.com/wevm/ox/commit/10075a8971ffd73d2345f3a1bda97bb1df5b6cac) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` losing or truncating resources when `Resources:` appeared in another message field or resource.

## 1.8.1

### Patch Changes

- [#462](https://github.com/wevm/ox/pull/462) [`16c3378`](https://github.com/wevm/ox/commit/16c33788e1b82a66222ff437f4e1814bda092a47) Thanks [@jxom](https://github.com/jxom)! - Renamed the decoded frame destination from `target` to `to`.

  ```ts
  Frame.from({ to: recipient });
  ```

## 1.8.0

### Minor Changes

- [#457](https://github.com/wevm/ox/pull/457) [`bcda555`](https://github.com/wevm/ox/commit/bcda5558e8dd601425b3ddbf469a892c8bae3248) Thanks [@jxom](https://github.com/jxom)! - Added Frame Transactions

## 1.7.5

### Patch Changes

- [#434](https://github.com/wevm/ox/pull/434) [`633388e`](https://github.com/wevm/ox/commit/633388ecb79c2ee57b645b140fb7ef088d63dbc2) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Accepted SIWE URIs with an authority and empty path.

- [#436](https://github.com/wevm/ox/pull/436) [`3f894f8`](https://github.com/wevm/ox/commit/3f894f84b97f5b5f71f7fed3cdead159d6bc0afb) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `AbiEvent.decode` argument ordering for interleaved indexed event inputs.

- [#435](https://github.com/wevm/ox/pull/435) [`d953424`](https://github.com/wevm/ox/commit/d953424232802b35c9a72d8c7c106a6451e218f9) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed signature byte codecs to left-pad short scalars and reject invalid lengths and recovery values.

- [#449](https://github.com/wevm/ox/pull/449) [`60ad526`](https://github.com/wevm/ox/commit/60ad526c4b08b1b2d58463aecbe2dd4754cd3ee2) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig accounts to versioned configurations, factory-derived addresses, primitive approvals, and configurable-account delegation.

- [#438](https://github.com/wevm/ox/pull/438) [`ef20386`](https://github.com/wevm/ox/commit/ef203862dc792d2e460313e7af33b6a5016f3acb) Thanks [@gomesalexandre](https://github.com/gomesalexandre)! - Fixed `Blobs.to` truncating multi-blob payloads when a non-final blob contained a `0x80` byte.

- [#431](https://github.com/wevm/ox/pull/431) [`bb35f6e`](https://github.com/wevm/ox/commit/bb35f6e34b9bbf390536ef0d432d13e73f7ec585) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig account derivation to use the canonical CREATE2 recovery address.

## 1.7.4

### Patch Changes

- [#425](https://github.com/wevm/ox/pull/425) [`5e3c201`](https://github.com/wevm/ox/commit/5e3c20125dc4216f48d78928ed1ecd810f122289) Thanks [@jxom](https://github.com/jxom)! - Added `MultisigOperation.serializeKeyAuthorization` for attaching selected owner approvals to a key authorization.

  ```ts
  const authorization = MultisigOperation.serializeKeyAuthorization(
    keyAuthorization,
    {
      account,
      approvals: selection.selectedApprovals,
      config,
    },
  );
  ```

- [#428](https://github.com/wevm/ox/pull/428) [`a4e84db`](https://github.com/wevm/ox/commit/a4e84db03d10f8c3818dcd9610cd071f95e6c3d4) Thanks [@jxom](https://github.com/jxom)! - Aligned Tempo multisig simulation requests and RPC signatures with T12's encoded wire formats.

## 1.7.3

### Patch Changes

- [#423](https://github.com/wevm/ox/pull/423) [`9b407b5`](https://github.com/wevm/ox/commit/9b407b5a31a0858be53dd61d87adbcd1181534ef) Thanks [@jxom](https://github.com/jxom)! - Added `multisig_getConfig` to the Tempo RPC schemas.

- [#419](https://github.com/wevm/ox/pull/419) [`3ceaa25`](https://github.com/wevm/ox/commit/3ceaa25e92e24deee38020a84a7f9865d5f73a9a) Thanks [@jxom](https://github.com/jxom)! - Migrated multisig operations to configuration witnesses.

## 1.7.2

### Patch Changes

- [#407](https://github.com/wevm/ox/pull/407) [`e01d0bb`](https://github.com/wevm/ox/commit/e01d0bbff65bed755b9125a4461fa9feb6b214db) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig operations, configuration witnesses, RPC types, approval selection, transaction serialization, fee-payer envelope handling, and TIP-1061 validation.

  ```ts
  import { MultisigOperation } from "ox/tempo";

  const selection = await MultisigOperation.selectApprovals(options);
  const transaction = MultisigOperation.serializeTransaction(operation, {
    approvals: selection.selectedApprovals,
  });
  ```

## 1.7.1

### Patch Changes

- [#398](https://github.com/wevm/ox/pull/398) [`a63116b`](https://github.com/wevm/ox/commit/a63116ba88ecc8e2378e8770d21a6111574e4028) Thanks [@tmm](https://github.com/tmm)! - Rejected invalid RFC 3339 SIWE lifetime fields and invalid validation times.

## 1.7.0

### Minor Changes

- [#394](https://github.com/wevm/ox/pull/394) [`06021e1`](https://github.com/wevm/ox/commit/06021e18ade1d85163d8bfcc0ae6e848256da30d) Thanks [@jxom](https://github.com/jxom)! - Added seed and BIP-39 mnemonic key derivation for P256, Secp256k1, Ed25519, ML-DSA-44, and AES-GCM, with domain separation for non-HD derivations.

## 1.6.3

### Patch Changes

- [#389](https://github.com/wevm/ox/pull/389) [`8d66309`](https://github.com/wevm/ox/commit/8d66309cb43884f1eb40cd0bca6e9b78be269690) Thanks [@jxom](https://github.com/jxom)! - Updated native multisig signing for configuration versions, access-key authorization, current protocol limits, and the `initialConfig` naming.

  ```ts
  import { MultisigConfig } from "ox/tempo";

  const digest = MultisigConfig.getSignPayload({ initialConfig, payload });
  ```

## 1.6.2

### Patch Changes

- [#385](https://github.com/wevm/ox/pull/385) [`8100dbf`](https://github.com/wevm/ox/commit/8100dbf8d4835d27b241d0078616e8852b2a77f2) Thanks [@struong](https://github.com/struong)! - Fixed `WithdrawalSenderTag.from` to include the Zone withdrawal fallback nonce.

## 1.6.1

### Patch Changes

- [#365](https://github.com/wevm/ox/pull/365) [`c8bcc7e`](https://github.com/wevm/ox/commit/c8bcc7e7b85bf319f8acdbf386d303314cbabbff) Thanks [@RezaRahemtola](https://github.com/RezaRahemtola)! - Fixed `Json.stringify` throwing `TypeError` when a replacer returned a `bigint` unchanged.

## 1.6.0

### Minor Changes

- [#350](https://github.com/wevm/ox/pull/350) [`7cabe8b`](https://github.com/wevm/ox/commit/7cabe8bcda8d54c4b63cb39f601ed77e586bd47e) Thanks [@jxom](https://github.com/jxom)! - Added `MlDsa44` for ML-DSA-44 signatures and included its WASM provider with `Secp256k1` in `ox/wasm`'s aggregate engine.

## 1.5.0

### Minor Changes

- [#348](https://github.com/wevm/ox/pull/348) [`fcd16f0`](https://github.com/wevm/ox/commit/fcd16f0c0b76bcc69c14205428dfb56f65d931c2) Thanks [@struong](https://github.com/struong)! - Added `WithdrawalSenderTag` utilities for deriving Tempo Zone withdrawal sender tags.

## 1.4.0

### Minor Changes

- [#345](https://github.com/wevm/ox/pull/345) [`2e75896`](https://github.com/wevm/ox/commit/2e75896faafec75749c1a565f268e41a7e8663bc) Thanks [@jxom](https://github.com/jxom)! - Added `Prf.tag` to create credential-bound PRF configurations from stable UTF-8 tags.

## 1.3.1

### Patch Changes

- [#343](https://github.com/wevm/ox/pull/343) [`0068849`](https://github.com/wevm/ox/commit/0068849cc6ac3197ce9974b5f10fb02192a5a35c) Thanks [@jxom](https://github.com/jxom)! - Fixed the published package missing the `ox/_types/*` subpath: `postinstall` regenerates `exports` without it, and `zile publish:prepare` strips the `scripts` needed to re-apply it, so publishing now re-applies it directly before `changeset publish`.

## 1.3.0

### Minor Changes

- [#341](https://github.com/wevm/ox/pull/341) [`c672615`](https://github.com/wevm/ox/commit/c6726154b74e2ab77cfbe755e66bc6344684d970) Thanks [@jxom](https://github.com/jxom)! - Added WebAuthn PRF output and secp256k1, Ed25519, and AES-GCM key derivation, and deprecated `WebAuthnP256` in favor of `WebAuthn`.

  ```ts
  import { AesGcm, Ed25519, Secp256k1, WebAuthn } from "ox";

  const credential = await WebAuthn.createCredential({
    name: "Example",
    prf: true,
  });
  const secp256k1PrivateKey = Secp256k1.fromPrf(credential.prf);
  const ed25519PrivateKey = Ed25519.fromPrf(credential.prf);
  const encryptionKey = await AesGcm.fromPrf(credential.prf);
  ```

- [#336](https://github.com/wevm/ox/pull/336) [`e17518b`](https://github.com/wevm/ox/commit/e17518bf3398e5d6976137733475add42b44d8f7) Thanks [@jxom](https://github.com/jxom)! - Added incremental hash state factories with chunk updates, cloning, caller-owned output buffers, and destruction, plus `Rlp.encodeTo` for streaming encoded bytes.

  ```ts
  import { Hash, Rlp } from "ox";

  const hash = Hash.createKeccak256();
  Rlp.encodeTo(["0x01", "0x0203"], (chunk) => {
    hash.update(chunk);
  });
  const digest = hash.digest();
  ```

### Patch Changes

- [#342](https://github.com/wevm/ox/pull/342) [`d5197b9`](https://github.com/wevm/ox/commit/d5197b9f2688632e3b5e13cd88f0ce1ccbfeb387) Thanks [@jxom](https://github.com/jxom)! - Added an `ox/_types/*` subpath.

## 1.2.0

### Minor Changes

- [#335](https://github.com/wevm/ox/pull/335) [`0aaacc4`](https://github.com/wevm/ox/commit/0aaacc4ee7c1e711cc9da162fb50432ef736a0a3) Thanks [@jxom](https://github.com/jxom)! - Added first-party trusted setup data and an explicit disposable c-kzg WASM factory for EIP-4844 and EIP-7594 operations.

- [#333](https://github.com/wevm/ox/pull/333) [`a41c325`](https://github.com/wevm/ox/commit/a41c325bf33994c4a00caaf53ac186c8f6b87223) Thanks [@jxom](https://github.com/jxom)! - Added an opt-in `ox/wasm/Secp256k1` provider backed by libsecp256k1.

  ```ts
  import { Engine } from "ox";
  import { Secp256k1 } from "ox/wasm";

  await Engine.install({ Secp256k1: Secp256k1.engine() });
  ```

### Patch Changes

- [#331](https://github.com/wevm/ox/pull/331) [`ee873dc`](https://github.com/wevm/ox/commit/ee873dc7f6a4fe2dbf7092e8b6a687f456d452f4) Thanks [@jxom](https://github.com/jxom)! - Added `Hash.blake3` for BLAKE3 hashing through Ox's default or an installed engine implementation.

  ```ts
  import { Hash } from "ox";

  const digest = Hash.blake3("0xdeadbeef");
  ```

- [#334](https://github.com/wevm/ox/pull/334) [`1ef21a0`](https://github.com/wevm/ox/commit/1ef21a09675e4a1443a2098b0474ab2bb7cc34fa) Thanks [@jxom](https://github.com/jxom)! - Added opt-in synchronous scrypt to the WASM Keystore provider.

## 1.1.2

### Patch Changes

- [#326](https://github.com/wevm/ox/pull/326) [`030f319`](https://github.com/wevm/ox/commit/030f319d4fc5343a6d05200266da7d9fd6d022e4) Thanks [@jxom](https://github.com/jxom)! - Re-exported `Engine.InvalidSlotValueError` from the Node and WASM entrypoints.

## 1.1.1

### Patch Changes

- [#324](https://github.com/wevm/ox/pull/324) [`63545a2`](https://github.com/wevm/ox/commit/63545a2af498f899b4f163deb126256c763fa84e) Thanks [@jxom](https://github.com/jxom)! - Expanded Node and WASM engines, renamed provider factories to `engine`, and added atomic `Engine.install` for selecting and installing modules in parallel.

  ```diff
   import { Engine as CoreEngine } from 'ox'
   import { Engine, Hash } from 'ox/wasm'

  -await Engine.load()
  +await Engine.install()
  +Hash.sha256('0xdeadbeef')

  -const wasm = await Engine.create()
  +const wasm = await Engine.engine()

  -CoreEngine.set(await Hash.create())
  +await CoreEngine.install({ Hash: Hash.engine() })
  ```

## 1.1.0

### Minor Changes

- [#321](https://github.com/wevm/ox/pull/321) [`3e5c27b`](https://github.com/wevm/ox/commit/3e5c27b40284ec973d782d21afbceb4a4dee0f7d) Thanks [@jxom](https://github.com/jxom)! - Added `ox/node` for native SHA-256, RIPEMD-160, and HMAC-SHA256, and `ox/wasm` for those hashes plus WASM-backed Keccak256.

  ```ts
  import { Engine } from "ox/wasm";

  await Engine.load();
  ```

- [#321](https://github.com/wevm/ox/pull/321) [`3e5c27b`](https://github.com/wevm/ox/commit/3e5c27b40284ec973d782d21afbceb4a4dee0f7d) Thanks [@jxom](https://github.com/jxom)! - Added `Engine`, which swaps ox's cryptography for another implementation across the `Bls`, `Ed25519`, `Hash`, `Keystore`, `Mnemonic`, `P256`, `Secp256k1` and `X25519` slots.

### Patch Changes

- [#319](https://github.com/wevm/ox/pull/319) [`96bd9ce`](https://github.com/wevm/ox/commit/96bd9ce0b4b09eca740e9eb728b30635b3e0e589) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toBytes` silently accepting characters above `U+00FF`, and sped up decoding of short values and encoding on runtimes without `Uint8Array.prototype.toHex`.

  `Buffer.from(…, 'hex')` masks each UTF-16 code unit to 8 bits, so a character
  above `U+00FF` could alias a hex digit rather than being rejected:

  ```ts
  Hex.toBytes("0x숰0");
  // before: Uint8Array [0]  (U+C230 masked to the digit `0`)
  // after:  throws Hex.InvalidHexValueError
  ```

- [#321](https://github.com/wevm/ox/pull/321) [`3e5c27b`](https://github.com/wevm/ox/commit/3e5c27b40284ec973d782d21afbceb4a4dee0f7d) Thanks [@jxom](https://github.com/jxom)! - Fixed `VirtualMaster.mineSaltAsync` accepting non-positive, non-finite, non-integer or larger-than-uint32 chunk sizes.

- [#319](https://github.com/wevm/ox/pull/319) [`96bd9ce`](https://github.com/wevm/ox/commit/96bd9ce0b4b09eca740e9eb728b30635b3e0e589) Thanks [@jxom](https://github.com/jxom)! - Fixed `Base64.fromBytes` double-padding URL-safe output, and `Base64.toBytes` silently accepting characters above `U+00FF`.

  `omitPadding` governs both alphabets, so padding was appended to an
  already-padded `base64url` string on every runtime with
  `Uint8Array.prototype.toBase64` — browsers and Bun, but not Node:

  ```ts
  Base64.fromBytes(Bytes.from([0xfa]), { url: true, pad: true });
  // before: '-g===='
  // after:  '-g=='
  ```

  Separately, the decoder's alphabet table only spans Latin-1, so a character
  above it read as `undefined` and decoded as `A` rather than being refused:

  ```ts
  Base64.toBytes("숰GVsbG8=");
  // before: Uint8Array of "\u0000ello"
  // after:  throws Base64.InvalidCharacterError
  ```

## 1.0.5

### Patch Changes

- [#314](https://github.com/wevm/ox/pull/314) [`b179677`](https://github.com/wevm/ox/commit/b17967709e4f88a1925e865e3a86fa1040e9ff15) Thanks [@jxom](https://github.com/jxom)! - Corrected Zone chain ID conversion for Presto and Moderato source chains.

  ```ts
  import { ZoneId } from "ox/tempo";

  ZoneId.toChainId(1, 42_431);
  ```

## 1.0.4

### Patch Changes

- [#312](https://github.com/wevm/ox/pull/312) [`d7721a1`](https://github.com/wevm/ox/commit/d7721a16276e584080a3a0bde23ce2b28aff5a42) Thanks [@jxom](https://github.com/jxom)! - Added `EarnShares` utilities for Tempo vault share conversions, fee share calculation, and slippage bounds.

## 1.0.3

### Patch Changes

- [#305](https://github.com/wevm/ox/pull/305) [`7355d1d`](https://github.com/wevm/ox/commit/7355d1d5758df61949563d6d46f3f8b41324331c) Thanks [@jxom](https://github.com/jxom)! - `viem/tempo`: Updated multisig implementation.

## 1.0.2

### Patch Changes

- [#303](https://github.com/wevm/ox/pull/303) [`34b28be`](https://github.com/wevm/ox/commit/34b28be6bb9be1059d277a30ba9c746044be53f2) Thanks [@tmm](https://github.com/tmm)! - Bumped ABIType version.

## 1.0.1

### Patch Changes

- [#301](https://github.com/wevm/ox/pull/301) [`1815469`](https://github.com/wevm/ox/commit/1815469020647e4343cd31e078b49f04cceac614) Thanks [@jxom](https://github.com/jxom)! - Preserved leading NUL bytes when decoding ABI `string` values.

- [#300](https://github.com/wevm/ox/pull/300) [`1074bb3`](https://github.com/wevm/ox/commit/1074bb3d7b0a750435c24345c12c46c820695cad) Thanks [@jxom](https://github.com/jxom)! - Restored number-valued SIWE chain IDs for message creation and parsing.

## 1.0.0

### Major Changes

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Changed ABI decode helpers to checksum decoded addresses by default.

  ```diff
  - AbiParameters.decode(parameters, data)
  + AbiParameters.decode(parameters, data, { checksumAddress: false })
  ```

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Removed the Tempo `TokenId` module and narrowed Tempo token inputs (`feeToken`, `Channel.token`, `PoolId.from` tokens) to `Address.Address`; also removed the now-redundant `Channel.Resolved` type.

  ```diff
    TxEnvelopeTempo.from({
      // ...
  -   feeToken: 1n,
  +   feeToken: '0x20c0000000000000000000000000000000000001',
    })
  ```

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Upgraded `@noble/ciphers`, `@noble/curves`, `@noble/hashes`, `@scure/bip32`, and `@scure/bip39` to v2.

  Notable behavioral changes inherited from noble v2:

  - ECDSA signatures now default to `lowS: true` for both `Secp256k1` and `P256`. Previously `P256` signatures could have high-S values.
  - The `noble` re-exports on `Secp256k1`, `P256`, `Ed25519`, `X25519`, and `Bls` now reference the v2 APIs (e.g. `randomSecretKey()` instead of `randomPrivateKey()`, `Point` instead of `ProjectivePoint`/`ExtendedPoint`, `bls.longSignatures.*` instead of top-level `bls.sign`/`verify`). If you depended on the v1 shape via `Module.noble`, refer to the noble v2 changelog.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Removed the 4844-only blob-sidecar surface in favor of PeerDAS
  (EIP-7594).

  - `Kzg.Kzg` no longer includes `computeBlobKzgProof`. Bring a PeerDAS-capable
    backend (e.g. `c-kzg` ≥ v1.5, `micro-eth-signer/advanced/kzg.js` ≥ v0.18, or
    equivalent). The backend must implement `computeCells`,
    `computeCellsAndKzgProofs`, `recoverCellsAndKzgProofs`, and
    `verifyCellKzgProofBatch` in addition to `blobToKzgCommitment`.
  - Removed `Blobs.toSidecars`, `Blobs.toProofs`,
    `Blobs.sidecarsToVersionedHashes`, `Blobs.BlobSidecar`, and
    `Blobs.BlobSidecars`. Use the upcoming `BlobCells` module (next phase) for
    PeerDAS data-column construction. `Kzg.Kzg.blobToKzgCommitment` and
    `Blobs.toVersionedHashes` remain for transaction versioned-hash derivation.
  - Removed `TxEnvelopeEip4844.sidecars` (the legacy "network wrapper" RLP form
    for `eth_sendRawTransaction`). PeerDAS replaces the network wrapper with
    cell/column propagation; the on-chain envelope is unchanged.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Migrated ECDSA and BLS coordinate fields (`r`, `s`, `x`, `y`, BLS `Fp`/`Fp2`) from `bigint` to padded `Hex.Hex` strings (32-byte for `secp256k1`/`P256`/`WebAuthnP256`, 48-byte for BLS12-381) on `Signature`, `PublicKey`, `BlsPoint`, `Transaction`, `Authorization`, `TxEnvelope`, and related Tempo and ERC envelopes, dropping the `bigintType` generic.

  ```diff
  - Signature.from({ r: 0x6e10...n, s: 0x4a90...n, yParity: 1 })
  + Signature.from({
  +   r: '0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf',
  +   s: '0x4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db8',
  +   yParity: 1,
  + })
  ```

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Removed the `TempoAddress` module and its `tempox`-prefixed address format. All Tempo modules now accept plain hex `Address.Address` values; remove any `TempoAddress.format` / `TempoAddress.parse` / `TempoAddress.resolve` calls at the boundary. The `addressType` type parameter has also been dropped from `Call`, `TxEnvelopeTempo`, `KeyAuthorization`, `AuthorizationTempo`, `TransactionRequest`, and `TokenId.TokenIdOrAddress`.

  ```diff
  - import { TempoAddress } from 'ox/tempo'
  - const formatted = TempoAddress.format('0x742d35Cc6634C0532925a3b844Bc9e7595f2bD28')
  - const { address } = TempoAddress.parse(formatted)
  + const address = '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD28'
  ```

### Minor Changes

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added an `AbiFunction.decodeData(abi, data)` overload that extracts the ABI function from the calldata selector.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added human-readable ABI parsing and formatting utilities from `abitype` to ox, including runtime validation and type-level safety for `Abi`, `AbiItem`, `AbiParameters`, and the new `AbiParameter` module.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `AccountProof.fromRpc` and `AccountProof.toRpc` for converting between RPC and instantiated `AccountProof` shapes returned by `eth_getProof`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Bloom.prepare`, `Bloom.containsPrepared`, and `Bloom.containsHash` for membership checks against a precomputed bloom filter. Use `Bloom.prepare(bloom)` once and `Bloom.containsPrepared(prepared, input)` (or `Bloom.containsHash(prepared, hash)` when the caller already has the keccak hash) inside hot loops to avoid the per-call `Bytes.fromHex` allocation that `Bloom.contains` pays.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `returnByteLength` and `returnDecoded` options to `CoseKey.toPublicKey` and accepted `Uint8Array` input in addition to `Hex`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `as: 'Hex' | 'Bytes' | 'Object'` option to `Secp256k1.sign` / `getPublicKey` / `recoverPublicKey`, `P256.sign` / `getPublicKey` / `recoverPublicKey`, `WebCryptoP256.sign`, and `Bls.sign` / `getPublicKey` (default `'Object'` keeps existing behavior); plus accept `Hex.Hex | Bytes.Bytes | Signature.Signature` for `signature` params and `Hex.Hex | Bytes.Bytes | PublicKey.PublicKey` for `publicKey` params on `verify`, `recoverAddress`, `recoverPublicKey`, `getSharedSecret` across the same modules.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added EntryPoint 0.9 ABI, address, UserOperation types, `paymasterSignature` packing, hashing, and RPC support.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Fee.fromHistoryRpc`, `Fee.toHistoryRpc`, `Fee.estimateMaxFeePerGas`, and `Fee.effectiveGasPrice` for converting between RPC/instantiated `FeeHistory` shapes and computing common EIP-1559 fee values.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added the EIP-234 `blockHash` branch to `Filter.Filter` (and `Filter.Rpc`) so log filters can be discriminated against `fromBlock`/`toBlock` and `blockHash`, matching the execution-apis `filter.yaml` `oneOf` schema. `Filter.toRpc` now forwards `blockHash` when present.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added directional codec helpers to the `ox/zod` `RpcSchema` namespace: `decodeParams`/`encodeParams`, `decodeReturns`/`encodeReturns`, and `decodeRequest`/`encodeRequest` (`decode` maps wire → native, `encode` maps native → wire), alongside `parseItem` for method lookup and `parse` as an alias of `decodeRequest`. Scalar quantity returns in `z.RpcSchema.Eth` now decode to their native representation (`eth_blockNumber`, `eth_gasPrice`, `eth_blobBaseFee`, `eth_estimateGas`, `eth_getBalance`, `eth_maxPriorityFeePerGas` → `bigint`; `eth_chainId`, `eth_getTransactionCount`, `eth_getBlockTransactionCountBy*`, `eth_getUncleCountByBlock*` → `number`), while raw transport typing (`RpcSchema.FromZod`) continues to use wire types.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added Zod-backed RPC schema support: `z.RpcSchema.from` (in `ox/zod`) now accepts a record of `{ params, returns }` Zod schemas keyed by method name and returns a parseable `RpcSchema.Namespace`; `RpcSchema.Schema`/`RpcSchema.ToGeneric`/`RpcSchema.FromZod` were added; and `Provider.from` / `RpcTransport.fromHttp` accept a Zod namespace as their `schema` option, deriving request/return types from it.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - The `ox/zod` `RpcSchema` codecs (`decodeParams`/`encodeParams`, `decodeReturns`/`encodeReturns`) now also accept a resolved `RpcSchema.Item` in place of a `(namespace, method)` pair. A method can be looked up once with `z.RpcSchema.parseItem` and passed to each codec, so encoding params and decoding returns no longer repeats the namespace and method name.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Signature.toCompactBytes`, `Signature.fromCompactBytes`, `Signature.toRecoveredBytes`, and `Signature.fromRecoveredBytes` for direct 64 and 65 byte encoded signature interop.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Solidity.intRange(bits, signed)` and `Solidity.maxUint(bits)` helpers that compute the inclusive range or maximum unsigned value of a Solidity integer of the given bit width without importing one of the `Solidity.maxInt*`/`Solidity.maxUint*` constants by name.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `TransactionRequest.toEnvelope` (in `ox/tempo`) and `TxEnvelopeTempo.toTransactionRequest` for converting between Tempo `TransactionRequest` and `TxEnvelopeTempo` shapes. `toEnvelope` folds flat `{ to, data, value }` requests into `calls[]`, resolves `nonceKey: 'random'`, and drops fields not supported by the Tempo envelope (`blobs`, `gasPrice`, core `r`/`s`/`yParity`/`v`). Extended Tempo's `TransactionRequest` with optional `signature` (`SignatureEnvelope`) and `feePayerSignature` (`Signature.Signature<true>`) fields so signed envelopes can be round-tripped without information loss; `fromRpc`/`toRpc` translate them via the existing `SignatureEnvelope.fromRpc`/`toRpc` and `Signature.fromRpc`/`toRpc` helpers.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Widened `toRpc` inputs (and their symmetric zod `*ToRpc` encode schemas) to accept numberish values -- `Hex.Hex | bigint | number` for bigint-typed quantities and `Hex.Hex | number` for number-typed quantities -- while keeping decoded/`fromRpc` output types strictly `bigint`/`number`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `TransactionRequest.toEnvelope` and `TransactionEnvelope.toTransactionRequest` for converting between `TransactionRequest` and `TxEnvelope*` shapes (e.g. when handling `eth_sendTransaction`). Extended `TransactionRequest` with optional `r`, `s`, `yParity`, `v` fields so signed payloads can be carried in the same type (with hex↔native coercion in `fromRpc`/`toRpc`). Also tightened `TransactionEnvelope.getType` to throw on accidental RPC-style type strings (`'0x0'`–`'0x4'`); pass payloads through `TransactionRequest.fromRpc` first.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added generic `TxEnvelope` routing helpers with property-based type inference for parsing, serialization, validation, hashing, signing payloads, and RPC conversion.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Threaded an optional `typeHashes` cache through `TypedData.encode`, `TypedData.hashStruct`, and `TypedData.hashDomain` so `keccak256(encodeType(t))` is computed once per `(primaryType, types)` per call instead of once per nested struct or array element (with `TypedData.encode` populating a fresh map internally and advanced callers able to share a `Map<string, Hex.Hex>` across calls).

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - **Added:** `BlobCells` module exposing PeerDAS (EIP-7594) cell-level helpers — `fromBlob` derives the 128 cells + cell KZG proofs of an extended blob, `verify` verifies a batch of cell proofs against their commitments, `recover` reconstructs the full set of cells/proofs from ≥ 64 known cells, and `toDataColumns` builds the 128 per-column packs for a list of blobs.

  ```diff
  + import { BlobCells, Blobs } from 'ox'
  +
  + const blobs = Blobs.from('0xdeadbeef')
  + const columns = BlobCells.toDataColumns(blobs, { kzg }) // 128 columns
  ```

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added an `as: 'Hex' | 'Bytes'` option to `webauthn.Authenticator.getAuthenticatorData`. The bytes path assembles into a single `Uint8Array` directly, while the legacy hex path stays in hex throughout to avoid `Bytes <-> Hex` round trips. `getSignCount` now accepts `Hex` or `Uint8Array`, eliminating the unconditional `Bytes.fromHex` decode for byte-input callers.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added the `ox/zod` entrypoint with module-scoped Zod schemas, direct integer quantity schemas, account proofs, authorizations, blocks, filters, override schemas, logs, RPC responses, RPC method schemas (`RpcSchema.Eth` / `RpcSchema.Wallet` per-method `params` / `returnType` plus `Request` envelopes), transaction envelopes, transactions, transaction requests, transaction receipts, ABI, and EIP-712 Typed Data.

### Patch Changes

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.encode` and `AbiEvent.decode` to honor the `anonymous` flag -- anonymous events no longer prepend or expect a selector topic.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiConstructor.decode` to assert that `data` begins with the provided `bytecode` and allowed constructor encoding and decoding without an ABI constructor when no arguments are present.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `AbiError.extract` for selecting and decoding ABI errors from revert data.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `AbiEvent.decodeLog` and `AbiEvent.extractLogs` for decoding and extracting event logs directly from an ABI.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` and `AbiEvent.encode` to always hash `string`/`bytes` indexed inputs to hex via `Hash.keccak256(value, { as: 'Hex' })`, so topic comparisons and emitted topics are reliably hex regardless of whether the input is a `Hex.Hex` or a `Bytes.Bytes`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.decodeData` to throw `AbiParameters.DataSizeTooSmallError` when the calldata is exactly the 4-byte selector but the function declares inputs, instead of silently returning `undefined`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to surface a `DataSizeTooSmallError` (with parameter context) instead of leaking a `Cursor.PositionOutOfBoundsError` when the encoded payload is shorter than the parameter list requires.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encodePacked` to validate that fixed-array lengths match the supplied value, throwing `ArrayLengthMismatchError` (e.g. for `uint256[2]` with three elements) instead of silently encoding the wrong arity.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` for standalone zero-length fixed arrays of dynamic types (e.g. `string[0]`).

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Keystore.toKeyAsync` to use the async PBKDF2 implementation -- previously it called the synchronous `pbkdf2` helper and blocked the main thread when decrypting PBKDF2-backed keystores.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added validation of KDF parameters in `Keystore.pbkdf2`, `Keystore.pbkdf2Async`, `Keystore.scrypt`, and `Keystore.scryptAsync` -- PBKDF2 now requires `iterations` to be an integer `>= 1000`, and scrypt now requires `n` to be a power of two `>= 1024` with positive integer `r` and `p`, rejecting trivially weak parameters that previously produced formally valid but cryptographically insecure keystores.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Keystore.scryptAsync` to honor caller-provided `p` and `r` options -- previously they were silently overridden with `p=8` and `r=1`, producing keystores that disagreed with the synchronous `Keystore.scrypt` for the same inputs.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Mnemonic.toPrivateKey` to return `Bytes` by default to match its declared return type -- previously it returned a `Hex` string at runtime even though the default `as` was `'Bytes'`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `WebCryptoP256.verify` rejecting valid signatures whose `r` or `s` value has a leading zero byte by padding both components to 32 bytes.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `PublicKey.assert` so it rejects objects missing `x`/`y` when the `compressed` option is set explicitly.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `PublicKey.fromHex` and `PublicKey.fromBytes` so they reject deserialized public keys with an invalid SEC1 prefix.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Preserved `Block.fromRpc().totalDifficulty` as `undefined` instead of silently coercing missing values to `0n`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Made `Bloom.contains` validate the bloom argument length and throw `Bloom.InvalidBloomError` instead of silently returning `false` for malformed bloom inputs.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Made `Filter.toRpc` preserve explicit `address: null` (and `topics: null`) instead of stripping it via truthy checks.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Log.fromRpc` and `Log.toRpc` support for optional `blockTimestamp` fields.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Unified the RPC-quantity conversion blocks across `Block`, `BlockOverrides`, and `StateOverrides` behind an internal helper so optional bigint fields with explicit `'0x0'` (e.g. `baseFeePerGas: '0x0'` on a post-merge block) round-trip as `0n` instead of being silently dropped by the previous truthy checks.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Validated array element types and fixed-array lengths in `TypedData.assert` and `TypedData.encodeField`, throwing `InvalidArrayError`/`InvalidArrayLengthError` instead of silently passing malformed input through to the encoder.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Made `ValidatorData.encode` call `Address.assert` on the validator argument so malformed validator addresses are rejected instead of producing invalid ERC-191 payloads.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Tightened `Value.from` input validation to reject malformed numeric strings (`''`, `'.'`, `'-'`, `'-.'`) and to reject non-integer or negative `decimals`, and replaced `Number`/`Math.round` rounding with string-carry rounding so very long fractions no longer lose precision.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bytes.fromNumber` and `Rlp.fromHex` rejecting valid odd-nibble hex output produced by `Hex.fromNumber` (e.g. `0x7`, `0x311`); both now even-pad before handing the value to the strict `Bytes.fromHex` parser.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bls.aggregate` to reject empty arrays and mixed G1/G2 input, and added a fast path that returns the input directly when only one point is supplied.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `BlsPoint.fromBytes` to honor its declared `group` argument and assert the input length matches the requested G1 (48 bytes) or G2 (96 bytes) shape.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Hardened `CoseKey.toPublicKey` to reject COSE_Key inputs with a non-P-256 `kty`, `alg`, or `crv` header, or with `x`/`y` byte arrays that are not exactly 32 bytes long.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Documented `extraEntropy` on `Secp256k1.sign` and `P256.sign` correctly as `@default false` so the JSDoc matches the runtime default.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Kzg.from` to preserve `this` binding by wrapping method calls instead of destructuring, so class instances or method-style implementations work correctly.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Documented `WebCryptoP256.sign` low-S normalization as always-on and corrected the `WebCryptoP256.createKeyPair` / `createKeyPairECDH` JSDoc to describe `publicKey` as a `PublicKey.PublicKey`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Replaced the plain `Error` thrown by `WebCryptoP256.getSharedSecret` when given an ECDSA private key with a typed `WebCryptoP256.InvalidPrivateKeyAlgorithmError`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `Ens.toCoinType` for converting chain IDs to ENS coin types.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Narrowed `UserOperation.fromPacked` return type to `UserOperation<'0.7', true>` to reflect that the packed format does not carry v0.8 `authorization`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added EntryPoint 0.8 and 0.9 support to `UserOperationGas` through version-specific aliases over the 0.7 gas shape.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.toRpc` to preserve v0.6 `paymasterAndData` and corrected `eth_getUserOperationByHash` result typing.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation` RPC codecs to map native `authorization` to wire `eip7702Auth` for EntryPoint 0.8 and 0.9.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc6492.unwrap` to strip the trailing magic bytes before ABI-decoding, and made `SignatureErc6492.from` and `assert` validate object inputs by throwing the new `InvalidUnwrappedSignatureError` on malformed values.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Replaced the exception-driven opData fallback in `Execute.decodeBatchOfBatchesData` with structural detection of the ABI head word, so malformed inputs surface as decode errors instead of being masked by the catch.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Hardened ERC-8010 by validating the full unwrapped object in `SignatureErc8010.assert`, capping the suffix length parsed by `unwrap` against the wrapped size to reject overflowing inputs, and skipping `Secp256k1.recoverAddress` in `wrap` when `to` is already provided.

- [#286](https://github.com/wevm/ox/pull/286) [`56f299f`](https://github.com/wevm/ox/commit/56f299f6c046aea41b55e64f7993b831a206c47c) Thanks [@jxom](https://github.com/jxom)! - Added `eth_getRawTransactionByHash` to `RpcSchema.Eth` and `z.RpcSchema.Eth`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toBytes` and `Bytes.fromHex` returning a `Uint8Array` view that aliased Node's shared `Buffer` pool memory, which broke callers that read `.buffer` (e.g. WebAuthn `attestationObject` round-trips).

- [#291](https://github.com/wevm/ox/pull/291) [`5ebb88d`](https://github.com/wevm/ox/commit/5ebb88dfc6139573844d9c6b97eed8c463ee1d3a) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.fromRpc` return type mismatch under TypeScript configs without `exactOptionalPropertyTypes`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed the zod `Log` schema to accept logs with zero topics (e.g. `LOG0`/anonymous events) and widened `Log.topics` to `Hex.Hex[]`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Removed the TIP-1061 multisig `config_id` concept to match the updated Tempo reference implementation: multisig account addresses now derive directly from the initial config, owner approval digests bind only `account`, the signature wire format is `0x05 || rlp([account, signatures, init?])`, `MultisigConfig.maxOwners` is now 255 with `u8` weights, and owner approvals may be nested multisig signatures.

  ```diff
  - const id = MultisigConfig.toId(genesisConfig)
  - const account = MultisigConfig.getAddress({ genesisConfigId: id })
  + const account = MultisigConfig.getAddress(genesisConfig)

  - MultisigConfig.getSignPayload({ payload, account, genesisConfigId })
  + MultisigConfig.getSignPayload({ payload, account })

  - SignatureEnvelope.from({ account, genesisConfigId, signatures })
  + SignatureEnvelope.from({ account, signatures })
  ```

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` (via internal `withTimeout`) producing an unhandled rejection when the wrapped fetch threw a non-`AbortError` after the timeout setup ran.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Provider.from` to preserve wrapped providers' prototype methods, accessors, and non-enumerable property descriptors instead of dropping them via object spread.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Provider.from` to stop sniffing successful EIP-1193 payloads for a `jsonrpc` field and reparsing them as JSON-RPC envelopes.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added a decode depth limit (1024) to `Rlp.toBytes` / `Rlp.toHex`, throwing `Rlp.DepthLimitExceededError` instead of overflowing the call stack on deeply nested untrusted RLP input.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed RLP decoding to reject malformed payloads with trailing bytes (`Rlp.TrailingBytesError`) or list items overrunning the declared list length (`Rlp.ListBoundaryExceededError`).

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcResponse.from` crashing when called without a `request` option and missing `jsonrpc` -- it now validates the envelope and throws `RpcResponse.ParseError` for missing `id`/`jsonrpc`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcResponse.parseError` re-wrapping existing `RpcResponse.BaseError` instances as `InternalError` -- existing instances are now returned as-is.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcResponse.parse` silently returning `undefined` for malformed payloads -- it now validates the JSON-RPC envelope (`jsonrpc === '2.0'`, presence of `id`, and presence of either `result` or `error`) and throws `RpcResponse.ParseError` otherwise.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed the EIP-1898 block identifier param type in the core `eth`/`tempo` RPC request schemas to be wire-typed (`Block.Identifier<Hex.Hex>`), so its `blockNumber` field is hex like the sibling `Block.Number<Hex.Hex>` branch instead of native `bigint`. This makes `z.RpcSchema.encodeParams` output assignable to the core request param types for block-selector methods (`eth_call`, `eth_getBalance`, `eth_getCode`, `eth_getStorageAt`, `eth_getTransactionCount`, `eth_getBlockTransactionCountByNumber`, `eth_getUncleCountByBlockNumber`, `eth_estimateGas`, etc.).

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added an optional 4th `blockOverrides` parameter to the `eth_call` and `eth_estimateGas` schemas (`RpcSchema.Default` and the zod `RpcSchema.Eth`), matching Geth/Anvil's `eth_call(transaction, block, stateOverrides, blockOverrides)` signature.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added `eth_fillTransaction` to `RpcSchema.Eth`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Updated the zod `RpcSchema.Eth` request-bearing methods (`eth_call`, `eth_estimateGas`, `eth_sendTransaction`, `eth_signTransaction`, `eth_simulateV1`) to encode their transaction-request params with `TransactionRequestToRpc`, so `RpcSchema.encodeParams` now accepts numberish (`bigint | number | Hex`) quantities. Decoded output is unchanged.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` to throw `RpcTransport.MalformedResponseError` for empty `2xx` HTTP bodies instead of silently returning `undefined`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.HttpError.details` to render raw-text error bodies verbatim instead of JSON-stringifying them with surrounding quotes.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` to surface an `HttpError` (instead of a `SyntaxError`) when servers return `Content-Type: application/json` with an empty body for non-`2xx` responses.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` ignoring its own `timeout` when the caller supplied a `fetchOptions.signal`; both signals are now composed via `AbortSignal.any` so the timeout always fires.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Changed `Siwe.Message.chainId` to bigint, parsed SIWE messages to bigint chain IDs, and generated SIWE nonces with cryptographically secure randomness.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `tempo.AuthorizationTempo.from` to normalize `options.signature` through `SignatureEnvelope.from` so serialized or convenience-shape signatures are accepted as documented.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed Tempo key authorization RPC decoding to tolerate `null` optional fields and preserve `witness`, `isAdmin`, and `account` through the zod codec.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `tempo.TransactionRequest.toRpc` to generate a full 192-bit `nonceKey` when called with `nonceKey: 'random'`, matching the documented field width.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `PoolId.from` to be order-independent by sorting token addresses canonically before hashing.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed Tempo `TransactionReceipt.fromRpc`/`toRpc` to map the `type` field between `'0x76'` and `'tempo'`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added the Tempo fields `keyId`, `multisigInit`, `multisigSignatureCount`, and `capabilities` to `TransactionRequest`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed Tempo transaction RPC decoding to tolerate `null` optional fields and to omit fabricated flat `data`/`to`/`value` call fields.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `tempo.TxEnvelopeTempo.deserialize` to validate the `0x76` envelope-type prefix before RLP decoding, rejecting payloads from other envelope types.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `AccessList.fromTupleList` silently normalizing non-32-byte storage keys; it now throws `InvalidStorageKeySizeError` to match the symmetric `toTupleList` validation.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromTupleList` declaring its return type as `TupleList` instead of `List`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Required `blobVersionedHashes` to be present and non-empty in `TxEnvelopeEip4844.assert`; the previous `if (blobVersionedHashes)` guard let envelopes serialize as "blob transactions with no blob hashes".

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Improved `TxEnvelopeEip4844.deserialize` `InvalidSerializedError` diagnostics by including `maxFeePerBlobGas` and `blobVersionedHashes` in the attributes map and using the EIP-4844 signature-presence threshold (`length > 11`) instead of the EIP-1559 `> 9` copy-paste.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeEip4844.serialize` ignoring the `input` alias for `data`; calldata supplied via `input` is now included in the serialized envelope and sign payload.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Added the missing `TxEnvelopeEip7702.toRpc` to mirror `Eip1559`/`Eip2930`/`Eip4844`/`Legacy`, restoring symmetry for callers building EIP-7702 RPC requests.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction.fromRpc` clobbering legacy (`type: '0x0'`) `v` with `27`/`28`; the original RPC `v` is now preserved when present.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.toRpc` collapsing every signed legacy envelope to `v: '0x1b'`/`'0x1c'`; it now preserves an explicit `envelope.v`, otherwise derives EIP-155 `v = chainId * 2 + 35 + yParity` when a chain ID is present.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `TransactionRequest.fromRpc` mutating the caller-provided RPC object by cloning before assigning parsed fields.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction.toRpc` emitting `null` for `transactionIndex: 0` instead of `0x0`.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `webauthn.Authentication.getSignPayload` to honor the documented `hash` option by SHA-256 hashing the returned payload when `hash: true` is passed.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `webauthn.Authentication.sign` to decode `clientDataJSON` bytes as UTF-8 via `Bytes.toString` instead of `String.fromCharCode(...bytes)`, which corrupted non-ASCII payloads and could throw `RangeError` on large inputs.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `webauthn.Authentication.verify` to reject assertion `authenticatorData` whose flags imply structure not allowed for assertions: the `AT` (attested credential data) bit is now refused, and an `ED` (extension data) bit must be backed by a CBOR-decodable trailing extension map.

- [#231](https://github.com/wevm/ox/pull/231) [`40d9408`](https://github.com/wevm/ox/commit/40d94082a75f05e34d37b1c011722ed9853e94aa) Thanks [@jxom](https://github.com/jxom)! - Fixed `webauthn.Registration.verify` JSDoc for the `attestation` option to document the actual runtime default of `'none'` (matching `Registration.getOptions`) instead of `'required'`.

- [#284](https://github.com/wevm/ox/pull/284) [`c86f635`](https://github.com/wevm/ox/commit/c86f6350f199a0f5a9705083ad545da760e1f5c4) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` and `AbiParameters.decode` handling of zero-width types (zero-length fixed arrays and empty tuples).

## 0.14.30

### Patch Changes

- [#281](https://github.com/wevm/ox/pull/281) [`da3309e`](https://github.com/wevm/ox/commit/da3309e19907db3e5a497140dee5e9041c05f514) Thanks [@jxom](https://github.com/jxom)! - **Breaking (`ox/tempo`):** Removed the TIP-1061 multisig `config_id` concept to match the updated Tempo reference implementation: multisig account addresses now derive directly from the initial config, owner approval digests bind only `account`, the signature wire format is `0x05 || rlp([account, signatures, init?])`, `MultisigConfig.maxOwners` is now 255 with `u8` weights, and owner approvals may be nested multisig signatures.

  ```diff
  - const id = MultisigConfig.toId(genesisConfig)
  - const account = MultisigConfig.getAddress({ genesisConfigId: id })
  + const account = MultisigConfig.getAddress(genesisConfig)

  - MultisigConfig.getSignPayload({ payload, account, genesisConfigId })
  + MultisigConfig.getSignPayload({ payload, account })

  - SignatureEnvelope.from({ account, genesisConfigId, signatures })
  + SignatureEnvelope.from({ account, signatures })
  ```

## 0.14.29

### Patch Changes

- [#268](https://github.com/wevm/ox/pull/268) [`ed93945`](https://github.com/wevm/ox/commit/ed93945197dd505d4848535de72a93c225fa8466) Thanks [@jxom](https://github.com/jxom)! - `viem/tempo`: Added `genesisConfig` shorthand to TIP-1061 multisig helpers and renamed `configId` → `genesisConfigId` on the typed `SignatureEnvelope.Multisig`.

## 0.14.28

### Patch Changes

- [#265](https://github.com/wevm/ox/pull/265) [`f5328d2`](https://github.com/wevm/ox/commit/f5328d2fb5f76f4d037ecb1ae5974a078e7b5034) Thanks [@jxom](https://github.com/jxom)! - `viem/tempo`: Added support for TIP-1061 native multisig accounts.

## 0.14.27

### Patch Changes

- [#263](https://github.com/wevm/ox/pull/263) [`451a442`](https://github.com/wevm/ox/commit/451a442f7c3ba0d415ce4c212bc9b6bc7fd0034e) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Added the `ReceivePolicyReceipt` module for encoding/decoding TIP-1028 receive-policy claim receipts (`ClaimReceiptV1` witnesses) with `decode`, `encode`, `from`, `fromLog`, and `fromTransactionReceipt` (returns one receipt per `TransferBlocked` log).

## 0.14.26

### Patch Changes

- [#262](https://github.com/wevm/ox/pull/262) [`b1ac8c8`](https://github.com/wevm/ox/commit/b1ac8c83f9f5f7a89e14f3486a1e32305e019292) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Added support for TIP-1049 (admin access keys) via optional `isAdmin` and `account` fields on `KeyAuthorization` that bind into the signing hash.

- [#260](https://github.com/wevm/ox/pull/260) [`581ccee`](https://github.com/wevm/ox/commit/581ccee2d9dab4a2c2f12aad0b2a63b1d4d0d62d) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Added support for TIP-1053 (witnesses in key authorizations) via an optional 32-byte `witness` field on `KeyAuthorization` that is included in the signing hash.

## 0.14.25

### Patch Changes

- [#256](https://github.com/wevm/ox/pull/256) [`ad7610b`](https://github.com/wevm/ox/commit/ad7610b115c1ebc20739289bfacead52652160be) Thanks [@jxom](https://github.com/jxom)! - Renamed `ChannelDescriptor.from` to `Channel.from`, made `Channel.Channel` the descriptor type, and changed `Channel.computeId` to receive channel and options separately.

## 0.14.24

### Patch Changes

- [#254](https://github.com/wevm/ox/pull/254) [`d837628`](https://github.com/wevm/ox/commit/d8376284988f6c2b56d9cb18ac2b677465f3b835) Thanks [@jxom](https://github.com/jxom)! - Added `ChannelDescriptor.from` for normalizing TIP-20 channel reserve descriptors.

## 0.14.23

### Patch Changes

- [#252](https://github.com/wevm/ox/pull/252) [`19cd833`](https://github.com/wevm/ox/commit/19cd83342bfddc682a8897f0cb5c383e8954586d) Thanks [@jxom](https://github.com/jxom)! - Added TIP-20 channel reserve constants, channel id computation, and voucher signing helpers.

## 0.14.22

### Patch Changes

- [#227](https://github.com/wevm/ox/pull/227) [`ffa64c0`](https://github.com/wevm/ox/commit/ffa64c0d56c218a9cf3aaa93570c6fa6ef187864) Thanks [@Genmin](https://github.com/Genmin)! - Fixed `Secp256k1.verify` narrowing signature branches before address recovery.

## 0.14.21

### Patch Changes

- [#246](https://github.com/wevm/ox/pull/246) [`32cf459`](https://github.com/wevm/ox/commit/32cf459b263edf8ffb937578e79b5792b0166294) Thanks [@0xrusowsky](https://github.com/0xrusowsky)! - Added `TxEnvelopeTempo.encodeForSigning` to expose the raw Tempo sender-signing preimage bytes.

- [#248](https://github.com/wevm/ox/pull/248) [`e0474e9`](https://github.com/wevm/ox/commit/e0474e982e2d5f961ac1c0f966e542d201c3f1fa) Thanks [@jxom](https://github.com/jxom)! - Added `blockTimestamp` support to transaction RPC conversions.

## 0.14.20

### Patch Changes

- [#225](https://github.com/wevm/ox/pull/225) [`7203ffc`](https://github.com/wevm/ox/commit/7203ffcc55cbcd1e31e7d89cd43bd86a948c135a) Thanks [@jxom](https://github.com/jxom)! - Fixed webpack compatibility for `VirtualMaster` by making the `node:worker_threads` import specifier non-literal, preventing bundlers from statically analyzing and failing on the `node:` scheme.

## 0.14.19

### Patch Changes

- [`3f6682d`](https://github.com/wevm/ox/commit/3f6682d88ba3ac53f4f84764acf62111ac229c9c) Thanks [@jxom](https://github.com/jxom)! - Embedded WASM keccak256 salt miner for `VirtualMaster.mineSaltAsync`. Added platform-agnostic worker pool supporting Node.js, Bun, Deno (`worker_threads`), and browsers (Web Workers via Blob URLs).

## 0.14.18

### Patch Changes

- [#221](https://github.com/wevm/ox/pull/221) [`3b84126`](https://github.com/wevm/ox/commit/3b841266704b2e2bc24359462bafd8acd7a16ec9) Thanks [@tmm](https://github.com/tmm)! - Added [TIP-1022](https://docs.tempo.xyz/protocol/tips/tip-1022) virtual address utilities to `ox/tempo`, including `VirtualAddress` helpers for formatting and parsing virtual addresses and `VirtualMaster` helpers for deriving registration hashes, validating salts, and mining bounded salt ranges.

## 0.14.17

### Patch Changes

- [#220](https://github.com/wevm/ox/pull/220) [`da7a62c`](https://github.com/wevm/ox/commit/da7a62cfbecb99b3cc24f275703e33b1320abb1b) Thanks [@Zygimantass](https://github.com/Zygimantass)! - Added Tempo zones support

- [#219](https://github.com/wevm/ox/pull/219) [`a934992`](https://github.com/wevm/ox/commit/a934992257add3724f16538c7a14d72e647a2b66) Thanks [@jxom](https://github.com/jxom)! - Added `feePayer` to `TransactionRequest` in `ox/tempo`.

- [#217](https://github.com/wevm/ox/pull/217) [`5e2ae4d`](https://github.com/wevm/ox/commit/5e2ae4d9a007bb4071896c5e4c0f258e9a637a54) Thanks [@jxom](https://github.com/jxom)! - Fixed `TransactionRequest.fromRpc` in `ox/tempo`. `TransactionRequest.toRpc` now folds top-level `to`/`data`/`value` into `calls` when `calls` is not provided.

## 0.14.16

### Patch Changes

- [`3ca1d56`](https://github.com/wevm/ox/commit/3ca1d56ac70a883fad5100e3d4da8208b84f5a20) Thanks [@jxom](https://github.com/jxom)! - Added `TransactionRequest.fromRpc` to `ox/tempo`.

## 0.14.15

### Patch Changes

- [`d073091`](https://github.com/wevm/ox/commit/d0730912904d951d3609d7191c5d83fc2d00030d) Thanks [@jxom](https://github.com/jxom)! - Fixed `TransactionRequest.blobVersionedHashes` to include `| undefined` for `exactOptionalPropertyTypes` compatibility.

## 0.14.14

### Patch Changes

- [`14137f7`](https://github.com/wevm/ox/commit/14137f77136a1184f5fecbb6083e7a93495ab7f8) Thanks [@jxom](https://github.com/jxom)! - Added `RpcSchema.ToViem` and `RpcSchema.FromViem` type utilities for converting between Ox and Viem RPC schema formats. Added `tempo_simulateV1` RPC schema to `ox/tempo`.

## 0.14.13

### Patch Changes

- [`68f8fa0`](https://github.com/wevm/ox/commit/68f8fa0514032e5495b6c527c61c957e1545850d) Thanks [@jxom](https://github.com/jxom)! - viem/tempo: Renamed `contractAddress` to `address` on `KeyAuthorization.Scope`. Added support for human-readable ABI signatures in `selector` (e.g. `'transfer(address,uint256)'`), which are automatically encoded into 4-byte selectors.

## 0.14.12

### Patch Changes

- [#208](https://github.com/wevm/ox/pull/208) [`30537f8`](https://github.com/wevm/ox/commit/30537f82b2721d5d8dbccdbc4fc422b4d41b0993) Thanks [@dgca](https://github.com/dgca)! - Added `serviceCodes` field to ERC-8021 `Attribution` schema.

- [#211](https://github.com/wevm/ox/pull/211) [`9d0d676`](https://github.com/wevm/ox/commit/9d0d6766385686ee380f5793d0ccb54f5928c153) Thanks [@jxom](https://github.com/jxom)! - `viem/tempo`: Added support for period and call scopes on `KeyAuthorization`.

## 0.14.11

### Patch Changes

- [#209](https://github.com/wevm/ox/pull/209) [`52d985e`](https://github.com/wevm/ox/commit/52d985e54ab063e4d835ad467da2bcf07fcbfb33) Thanks [@jxom](https://github.com/jxom)! - Fixed `Credential.serialize` to extract `authenticatorData` from the CBOR-encoded `attestationObject` when the browser/passkey provider doesn't expose it on the response object (e.g. Firefox + 1Password).

## 0.14.10

### Patch Changes

- [#204](https://github.com/wevm/ox/pull/204) [`9aec6a9`](https://github.com/wevm/ox/commit/9aec6a94ba294c38ec937dc8522582e2f0a40ddc) Thanks [@jxom](https://github.com/jxom)! - Added `Ed25519.toX25519PublicKey` and `Ed25519.toX25519PrivateKey` for converting Ed25519 keys to X25519 keys. Useful for performing X25519 Diffie-Hellman key exchange using an Ed25519 signing key pair.

## 0.14.9

### Patch Changes

- [#201](https://github.com/wevm/ox/pull/201) [`ea94ea6`](https://github.com/wevm/ox/commit/ea94ea627eec365de22ade3126dc39b824cc53f9) Thanks [@decofe](https://github.com/decofe)! - Fixed `KeyAuthorization.fromRpc` to preserve `undefined` expiry instead of defaulting to `0`.

## 0.14.8

### Patch Changes

- [`0d0575e`](https://github.com/wevm/ox/commit/0d0575e36503403ce245eaaaf29aac106bad508a) Thanks [@jxom](https://github.com/jxom)! - Added ERC-8021 Schema 2 (CBOR-encoded) attribution support to the `Attribution` module.

## 0.14.7

### Patch Changes

- [`8d51883`](https://github.com/wevm/ox/commit/8d5188398a2d63bbee566e1f59a00da345c3cc99) Thanks [@jxom](https://github.com/jxom)! - ox/tempo: Fixed output types.

## 0.14.6

### Patch Changes

- [#197](https://github.com/wevm/ox/pull/197) [`28ac186`](https://github.com/wevm/ox/commit/28ac1866867eda53bb2e2114f043d674cfcb093a) Thanks [@jxom](https://github.com/jxom)! - Fixed WebAuthn response serialization to fall back to getter methods (e.g. `getAuthenticatorData()`) when properties are not directly accessible on the response object. Some browsers and passkey providers (e.g. 1Password, Firefox) proxy the credential object, making property access return `undefined` even though the data is available via getter methods.

## 0.14.5

### Patch Changes

- [`6dcde2c`](https://github.com/wevm/ox/commit/6dcde2c34ae05928c9e7fd021af3731390b39619) Thanks [@jxom](https://github.com/jxom)! - Fixed type incompatibility between ox's `CredentialCreationOptions`/`CredentialRequestOptions` and the DOM's built-in types.

## 0.14.4

### Patch Changes

- [`0189572`](https://github.com/wevm/ox/commit/0189572f95c96bb9fed70966f7e0fa0eb951dee2) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Fixed sender recovery for fee payer transactions.

## 0.14.3

### Patch Changes

- [`3f7b80c`](https://github.com/wevm/ox/commit/3f7b80cb6537b407318abb6c6824b9daf91f02ef) Thanks [@jxom](https://github.com/jxom)! - Updated `TempoAddress` to new format.

## 0.14.2

### Patch Changes

- [`3dbb585`](https://github.com/wevm/ox/commit/3dbb5851fb486bdb2af5083f989018e6b2489847) Thanks [@jxom](https://github.com/jxom)! - Fixed `Registration.create` and `Authentication.sign` throwing "Permission denied to access object" in Firefox with the 1Password extension. Replaced `.bind()` defaults on `navigator.credentials.create`/`.get` with arrow functions, eagerly read credential response properties (`attestationObject`, `clientDataJSON`, `authenticatorData`, `signature`, `id`) before subsequent access is blocked by the cross-compartment proxy, and passed the already-read `attestationObject` to `parseCredentialPublicKey` so the 1Password fallback path no longer re-accesses the proxy.

## 0.14.1

### Patch Changes

- [`e0d36d4`](https://github.com/wevm/ox/commit/e0d36d4c82ee5234078df083fe5ebc845fe8676f) Thanks [@jxom](https://github.com/jxom)! - Added `keyId` to `SignatureEnvelope` and made keychain signatures default to v2.

## 0.14.0

### Minor Changes

- [#178](https://github.com/wevm/ox/pull/178) [`4a79ac5`](https://github.com/wevm/ox/commit/4a79ac540c05796ebc92a0d54ce0049a6ff5e195) Thanks [@jxom](https://github.com/jxom)! - **Breaking (`ox/tempo`):** `KeyAuthorization.chainId` is now required.

  ```diff
   const authorization = KeyAuthorization.from({
     address,
  +  chainId: 1n,
     expiry: 1234567890,
     type: 'secp256k1',
   })
  ```

### Patch Changes

- [#178](https://github.com/wevm/ox/pull/178) [`4a79ac5`](https://github.com/wevm/ox/commit/4a79ac540c05796ebc92a0d54ce0049a6ff5e195) Thanks [@jxom](https://github.com/jxom)! - **`ox/tempo`:** Added support for V2 keychain signature type (`0x04`) which binds the inner signature to the user account via `keccak256(0x04 || sigHash || userAddress)`.

## 0.13.2

### Patch Changes

- [#179](https://github.com/wevm/ox/pull/179) [`4b91335`](https://github.com/wevm/ox/commit/4b91335b5a68cfee39248ab91c78a0b98b1d1859) Thanks [@jxom](https://github.com/jxom)! - Added `Base32`, `CompactSize`, and `TempoAddress` modules. `Base32` implements BIP-173 bech32 base32 encoding/decoding. `CompactSize` implements Bitcoin's variable-length integer encoding. `TempoAddress` provides human-readable Tempo address formatting and parsing with `tempo1`/`tempoz1` prefixes, CompactSize zone ID encoding, and double-SHA256 checksumming.

## 0.13.1

### Patch Changes

- [`50c4d08`](https://github.com/wevm/ox/commit/50c4d08556e3c049979b24200efcb5534c156411) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Added `KeyAuthorization.serialize` and `KeyAuthorization.deserialize` for RLP encoding/decoding key authorizations.

  `ox/tempo`: Fixed `KeyAuthorization.toTuple` to always include expiry in the tuple when limits are present, preventing malformed RLP encoding.

- [`50c4d08`](https://github.com/wevm/ox/commit/50c4d08556e3c049979b24200efcb5534c156411) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Added `SignatureEnvelope.extractAddress` and `SignatureEnvelope.extractPublicKey` to extract signer address/public key from a signature envelope. Handles all signature types: secp256k1 (via ecrecover), p256/webAuthn (from embedded public key), and keychain (from inner signature or root `userAddress`).

## 0.13.0

### Minor Changes

- [`c8c6229`](https://github.com/wevm/ox/commit/c8c62297ac43161095482176e1846ce61bb62eb5) Thanks [@jxom](https://github.com/jxom)! - Overhauled WebAuthn support with a dedicated `ox/webauthn` entrypoint for server-side registration & authentication ceremonies, credential management, and authenticator data parsing.
  - `Registration` – Full registration ceremony: `create`, `getOptions`, `verify`, with `serializeOptions`/`deserializeOptions` for server↔client transport
  - `Authentication` – Full authentication ceremony: `sign`, `getOptions`, `verify`, with `serializeOptions`/`deserializeOptions` for server↔client transport
  - `Credential` – `serialize`/`deserialize` for persisting and transporting WebAuthn credentials as JSON
  - `Authenticator` – Low-level utilities for constructing/parsing authenticator data, attestation objects, and client data JSON

## 0.12.4

### Patch Changes

- [`772f3eb`](https://github.com/wevm/ox/commit/772f3eb7139d1ef1f8f7271d3d10729948195b42) Thanks [@jxom](https://github.com/jxom)! - Added support for recovering the sender address (`from`) from the transaction signature in `TxEnvelopeTempo.deserialize`.

## 0.12.3

### Patch Changes

- [#171](https://github.com/wevm/ox/pull/171) [`d206a6e`](https://github.com/wevm/ox/commit/d206a6e3c371b9ed5d89ec89adcf86eba35bd6ed) Thanks [@jxom](https://github.com/jxom)! - Fixed COSE key encoding in `WebAuthnP256.getAuthenticatorData` to use CBOR integer keys.

- [#171](https://github.com/wevm/ox/pull/171) [`d206a6e`](https://github.com/wevm/ox/commit/d206a6e3c371b9ed5d89ec89adcf86eba35bd6ed) Thanks [@jxom](https://github.com/jxom)! - Added `CoseKey` module with `fromPublicKey` and `toPublicKey` for converting between P256 public keys and CBOR-encoded COSE_Key format.

- [#171](https://github.com/wevm/ox/pull/171) [`d206a6e`](https://github.com/wevm/ox/commit/d206a6e3c371b9ed5d89ec89adcf86eba35bd6ed) Thanks [@jxom](https://github.com/jxom)! - Added `Map` support to `Cbor.encode` for encoding maps with non-string keys (e.g. CBOR integer keys).

- [#171](https://github.com/wevm/ox/pull/171) [`d206a6e`](https://github.com/wevm/ox/commit/d206a6e3c371b9ed5d89ec89adcf86eba35bd6ed) Thanks [@jxom](https://github.com/jxom)! - Fixed `WebAuthnP256.verify` type-check slice bug.

## 0.12.2

### Patch Changes

- [`ddf03bc`](https://github.com/wevm/ox/commit/ddf03bcb9fef345e3ee45999855d15554b006ec1) Thanks [@jxom](https://github.com/jxom)! - Added `Json.canonicalize` (RFC 8785)

## 0.12.1

### Patch Changes

- [#166](https://github.com/wevm/ox/pull/166) [`480d01a`](https://github.com/wevm/ox/commit/480d01ae5f165b2d06474df1a417abca814b57c2) Thanks [@jxom](https://github.com/jxom)! - Derived sender address from signature in `TxEnvelopeTempo.serialize` when using `format: 'feePayer'`.

## 0.12.0

### Minor Changes

- [`f605321`](https://github.com/wevm/ox/commit/f60532162ff75c3dd19ebfa9ad1c56905fb35fb6) Thanks [@jxom](https://github.com/jxom)! - Added `Hash.hmac256` for computing HMAC-SHA256 hashes.

## 0.11.3

### Patch Changes

- [`4a79129`](https://github.com/wevm/ox/commit/4a79129da654098ee28ac63b4771a47a4bb57179) Thanks [@jxom](https://github.com/jxom)! - Fixed `TokenId.compute` return value.

## 0.11.2

### Patch Changes

- [#153](https://github.com/wevm/ox/pull/153) [`95ebfcf`](https://github.com/wevm/ox/commit/95ebfcf1caf857b3658c26c26bb2d6ebbd88b904) Thanks [@jxom](https://github.com/jxom)! - Added `TokenId.compute` to compute deterministic TIP-20 token addresses from sender and salt.

## 0.11.1

### Patch Changes

- [`11cde15`](https://github.com/wevm/ox/commit/11cde150fa9ad07c4e2f398c20ab95278a8ab0d5) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.toRpc`

## 0.11.0

### Minor Changes

- [`4c55afa`](https://github.com/wevm/ox/commit/4c55afa2c942eb86789b1315e5b4ccc4611aafca) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Renamed `prehash` to `preHash` on `KeyAuthorization#P256Rpc`

## 0.10.6

### Patch Changes

- [`a24f08a`](https://github.com/wevm/ox/commit/a24f08a11b9d980709512fda6cbd350c44500b30) Thanks [@jxom](https://github.com/jxom)! - Updated `TransactionRequest.toRpc` for Tempo.

## 0.10.5

### Patch Changes

- [`e750936`](https://github.com/wevm/ox/commit/e7509364b3e9c0db3ec34e82e4e3b5baf43164e9) Thanks [@jxom](https://github.com/jxom)! - Throw error if signature envelope type not supported.

## 0.10.4

### Patch Changes

- [`a449324`](https://github.com/wevm/ox/commit/a44932462769ac9e9a42e342310eae3d821e130c) Thanks [@jxom](https://github.com/jxom)! - Added `SignatureEnvelope.verify`.

- [`fa6cc3c`](https://github.com/wevm/ox/commit/fa6cc3c64bc358d3c31c6a4e0ac76960ec36b9c1) Thanks [@jxom](https://github.com/jxom)! - Added `magic` to `SignatureEnvelope.serialize`.

## 0.10.3

### Patch Changes

- [#144](https://github.com/wevm/ox/pull/144) [`253b471`](https://github.com/wevm/ox/commit/253b47185cad37083fc9f50f150b831c23274bc5) Thanks [@tmm](https://github.com/tmm)! - Bumped ABIType

## 0.10.2

### Patch Changes

- [`a98c346`](https://github.com/wevm/ox/commit/a98c346aead489f5c4697f5a2cbf6f5803921655) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Removed `0x` fallback on `to` for `TransactionRequest.toRpc`

## 0.10.1

### Patch Changes

- [`a5a63d4`](https://github.com/wevm/ox/commit/a5a63d4940734fb8df042df1f67aa0c6c8d9b698) Thanks [@jxom](https://github.com/jxom)! - Explicitly widened `WebAuthn` `getFn`/`createFn` to avoid downstream type conflicts.

## 0.10.0

### Minor Changes

- [#138](https://github.com/wevm/ox/pull/138) [`29a2f43`](https://github.com/wevm/ox/commit/29a2f4357c90fad0c4ba69e3ebf3665bdd5c30d1) Thanks [@wbj-cb](https://github.com/wbj-cb)! - **Breaking:** Aligned to latest ERC-8021 specification. Modified `Attribution.toDataSuffix` parameters to include `codeRegistry` instead of `registryAddress`.

  ```diff ts twoslash
  Attribution.toDataSuffix({
      codes: ['baseapp', 'morpho'],
  -   registryAddress: '0xcccccccccccccccccccccccccccccccccccccccc',
  +   codeRegistry: {
  +       address: '0xcccccccccccccccccccccccccccccccccccccccc`
  +       chainId: 8453,
  +   }
  })
  ```

- [`f8bf590`](https://github.com/wevm/ox/commit/f8bf5908bfaf3b1a5d39c38cea98ed58fc9f7935) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Renamed `TransactionEnvelope*` to `TxEnvelope*`.

- [#140](https://github.com/wevm/ox/pull/140) [`7997629`](https://github.com/wevm/ox/commit/79976295604ef5281c33a89af9d59a6fafc9ddd0) Thanks [@jxom](https://github.com/jxom)! - Added `ox/tempo` entrypoint.

## 0.9.17

### Patch Changes

- [`e63c3b2`](https://github.com/wevm/ox/commit/e63c3b254371473becc918b7efc8ce89d0eeb5bb) Thanks [@jxom](https://github.com/jxom)! - Tweaked `WebAuthnP256.createCredential` to accept `challenge` of type `Hex`.

## 0.9.16

### Patch Changes

- [`d11e1fb`](https://github.com/wevm/ox/commit/d11e1fbd2554194a67d37c4da34dcf9f749e3698) Thanks [@jxom](https://github.com/jxom)! - Modified `WebAuthnP256.verify` to work with only `clientDataJSON` and `authenticatorData`

## 0.9.15

### Patch Changes

- [#133](https://github.com/wevm/ox/pull/133) [`07a7bb0`](https://github.com/wevm/ox/commit/07a7bb0110e38062c000d9e403e61621547eda7f) Thanks [@jxom](https://github.com/jxom)! - Added `Cbor` module.

## 0.9.14

### Patch Changes

- [`896096d`](https://github.com/wevm/ox/commit/896096d17516f686321b9353807bdaa63e7544cc) Thanks [@jxom](https://github.com/jxom)! - Exported types required for inference.

## 0.9.13

### Patch Changes

- [`95458ee`](https://github.com/wevm/ox/commit/95458ee13dc1b9333deb948791225e3883fb8b82) Thanks [@jxom](https://github.com/jxom)! - Added `TransactionRequest.fromRpc`

- [`c165694`](https://github.com/wevm/ox/commit/c1656940e959b9e904c3ec497b720e1315f390e2) Thanks [@jxom](https://github.com/jxom)! - Added ability to pass custom event map to `Provider.createEmitter`.

- [`c165694`](https://github.com/wevm/ox/commit/c1656940e959b9e904c3ec497b720e1315f390e2) Thanks [@jxom](https://github.com/jxom)! - Added ability to pass `schema` to `RpcRequest.createStore`

## 0.9.12

### Patch Changes

- [`242558a`](https://github.com/wevm/ox/commit/242558a745169931b08030f7e4b41f21b2d65e24) Thanks [@jxom](https://github.com/jxom)! - Fixed formatting between metadata and version on `BaseError`.

## 0.9.11

### Patch Changes

- [#126](https://github.com/wevm/ox/pull/126) [`b4572ed`](https://github.com/wevm/ox/commit/b4572ed6feaed7ee1063f8b710d98e928d848016) Thanks [@jxom](https://github.com/jxom)! - Added `ox/erc8021` entrypoint.

## 0.9.10

### Patch Changes

- [`f61d713`](https://github.com/wevm/ox/commit/f61d713d6dd5387b5f4d1c71643b28e77e1aaff8) Thanks [@jxom](https://github.com/jxom)! - Added `version` and `docsOrigin` to `Errors.BaseError`.

## 0.9.9

### Patch Changes

- [`a1c8a43`](https://github.com/wevm/ox/commit/a1c8a43d0d6549c1be8aa86d32a10e8ee327ffcf) Thanks [@jxom](https://github.com/jxom)! - Added `eth_sendRawTransactionSync` to types.

## 0.9.8

### Patch Changes

- [#119](https://github.com/wevm/ox/pull/119) [`447e386`](https://github.com/wevm/ox/commit/447e386a50fe514cf2abd472bace0a934d068358) Thanks [@jxom](https://github.com/jxom)! - Added [ERC-7821](https://eips.ethereum.org/EIPS/eip-7821) modules.

## 0.9.7

### Patch Changes

- [`8a08b24`](https://github.com/wevm/ox/commit/8a08b243bd255a2e35cd24a3d5d1bb3342b1f672) Thanks [@jxom](https://github.com/jxom)! - Serialize `type` on `TransactionRequest.toRpc`.

- [`5e1c0df`](https://github.com/wevm/ox/commit/5e1c0df66d429aa43a1e90b56a3daba788cedd6d) Thanks [@jxom](https://github.com/jxom)! - Added micro-optimizations.

## 0.9.6

### Patch Changes

- [`c154290`](https://github.com/wevm/ox/commit/c154290c6958702f854bece58309a15694589f22) Thanks [@jxom](https://github.com/jxom)! - Added ABI-shorthand for `AbiItem.{getSelector,getSignature,getSignatureHash}`

## 0.9.5

### Patch Changes

- [#113](https://github.com/wevm/ox/pull/113) [`e21cb3c`](https://github.com/wevm/ox/commit/e21cb3cf0b7412f9ca72824247d22ba25e8be4c9) Thanks [@jxom](https://github.com/jxom)! - Added support for specifying the ABI and signature name to:

  - `AbiFunction.{encodeData,encodeResult,decodeData,decodeResult}`
  - `AbiError.{encode,decode}`
  - `AbiEvent.{encode,decode}`

  Example:

  ```ts twoslash
  import { AbiFunction } from "ox";
  import { abi } from "./abi";

  const data = AbiFunction.encodeData(abi, "approve", [
    "0x0000000000000000000000000000000000000000",
    1n,
  ]);
  ```

## 0.9.4

### Patch Changes

- [`8aaf1a4`](https://github.com/wevm/ox/commit/8aaf1a4c4aedf654abf9319932eb57b560186d43) Thanks [@jxom](https://github.com/jxom)! - Removed proxy packages. Metro (the problematic bundler) now respects `package.json#exports`.

## 0.9.3

### Patch Changes

- [`1cd8943`](https://github.com/wevm/ox/commit/1cd894336fb0a4cef8b0879cc214a7997fea1042) Thanks [@jxom](https://github.com/jxom)! - Updated dependencies.

## 0.9.2

### Patch Changes

- [`9be7919`](https://github.com/wevm/ox/commit/9be791906d9496111a1607344ddb02077f02f6a6) Thanks [@jxom](https://github.com/jxom)! - Updated `ox/erc8010` to latest spec changes.

## 0.9.1

### Patch Changes

- [`dec161a`](https://github.com/wevm/ox/commit/dec161ac7b3089bd6a0647d91e02f174ac421d65) Thanks [@jxom](https://github.com/jxom)! - Fixed `signature` type on ERC-6492 and ERC-8010.

## 0.9.0

### Minor Changes

- [#104](https://github.com/wevm/ox/pull/104) [`4f4b635`](https://github.com/wevm/ox/commit/4f4b635dfb399ca9df07bab843857743f389639e) Thanks [@jxom](https://github.com/jxom)! - **Breaking(`ox/erc6492`:**

  - Renamed `WrappedSignature` to `SignatureErc6492`
  - Renamed `WrappedSignature.WrappedSignature` to `SignatureErc6492.Unwrapped`
  - Renamed `WrappedSignature.toHex` to `SignatureErc6492.wrap`
  - Renamed `WrappedSignature.fromHex` to `SignatureErc6492.unwrap`

- [#104](https://github.com/wevm/ox/pull/104) [`4f4b635`](https://github.com/wevm/ox/commit/4f4b635dfb399ca9df07bab843857743f389639e) Thanks [@jxom](https://github.com/jxom)! - Added `ox/erc8010` entrypoint with `SignatureErc8010` module.

## 0.8.9

### Patch Changes

- [#102](https://github.com/wevm/ox/pull/102) [`5796d6d`](https://github.com/wevm/ox/commit/5796d6dbebff719c84b4658de37e3240adbc87e1) Thanks [@dan1kov](https://github.com/dan1kov)! - Fixed signature destructuring on `Authorization.fromTuple`.

## 0.8.8

### Patch Changes

- [#98](https://github.com/wevm/ox/pull/98) [`96c2046`](https://github.com/wevm/ox/commit/96c20462420a3e6be1301cccb4b66afe1bccc3f8) Thanks [@mmv08](https://github.com/mmv08)! - Added handling for `bigint` chain IDs in `TypedData.extractEip712DomainTypes`.

## 0.8.7

### Patch Changes

- [`9a9ef21`](https://github.com/wevm/ox/commit/9a9ef21e17f982fa6f7b76d5ad615b68d200d9eb) Thanks [@jxom](https://github.com/jxom)! - Fixed zeroish conversion of `chainId` and `nonce` in `Authorization.fromTuple`.

## 0.8.6

### Patch Changes

- [#94](https://github.com/wevm/ox/pull/94) [`301c319`](https://github.com/wevm/ox/commit/301c319fafab25b1a3a85bcf6bc81c3c9dee72d9) Thanks [@jxom](https://github.com/jxom)! - **ERC-4337**: Added `UserOperation.fromPacked`.

## 0.8.5

### Patch Changes

- [#92](https://github.com/wevm/ox/pull/92) [`b6eaa05`](https://github.com/wevm/ox/commit/b6eaa055ce415cd24f802b8bfa5bdbbd53480ab8) Thanks [@jxom](https://github.com/jxom)! - Added support for EntryPoint 0.8.

## 0.8.4

### Patch Changes

- [`ce19a08`](https://github.com/wevm/ox/commit/ce19a087bffaa205067fca530532fb05cc02c792) Thanks [@jxom](https://github.com/jxom)! - Added `stack` to `Provider.InternalError`.

## 0.8.3

### Patch Changes

- [#74](https://github.com/wevm/ox/pull/74) [`72209ef`](https://github.com/wevm/ox/commit/72209efaf2bf6dd5d71274db8df7416532ebe9cb) Thanks [@danpopenko](https://github.com/danpopenko)! - Added extensions support for `WebAuthnP256.sign`.

## 0.8.2

### Patch Changes

- [`9fd0bf0`](https://github.com/wevm/ox/commit/9fd0bf0460694709566805bc29f50cad25816620) Thanks [@jxom](https://github.com/jxom)! - Added [ECDH (Elliptic Curve Diffie-Hellman)](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey#ecdh) shared secrets to `P256`, `Secp256k1`, and `WebCryptoP256` modules. This enables secure key agreement between parties using elliptic curve cryptography for both secp256k1 and secp256r1 (P256) curves, with support for both `@noble/curves` (for `P256` and `Secp256k1`) implementation and Web Crypto APIs (`WebCryptoP256`).

  - `P256.getSharedSecret`
  - `Secp256k1.getSharedSecret`
  - `WebCryptoP256.getSharedSecret`

- [`9fd0bf0`](https://github.com/wevm/ox/commit/9fd0bf0460694709566805bc29f50cad25816620) Thanks [@jxom](https://github.com/jxom)! - Added `createKeyPair` helper functions for `Bls`, `P256`, and `Secp256k1` modules. These functions provide a convenient way to generate complete key pairs (private key + public key) in a single operation, simplifying key generation workflows and reducing the need for separate `randomPrivateKey` and `getPublicKey` calls.

- [`9fd0bf0`](https://github.com/wevm/ox/commit/9fd0bf0460694709566805bc29f50cad25816620) Thanks [@jxom](https://github.com/jxom)! - Added `Ed25519` and `X25519` modules. The `Ed25519` module provides functionality for creating key pairs, signing messages, and verifying signatures using the Ed25519 signature scheme. The `X25519` module enables Elliptic Curve Diffie-Hellman (ECDH) key agreement operations for secure shared secret derivation.

## 0.8.1

### Patch Changes

- [`74e47c5`](https://github.com/wevm/ox/commit/74e47c5df471a48f4fb389f0684ca52f841fbc11) Thanks [@jxom](https://github.com/jxom)! - Added `Keystore.toKey` and `Keystore.toKeyAsync` to derive a key from a JSON Keystore using a password.

## 0.8.0

### Minor Changes

- [`7fc1da0`](https://github.com/wevm/ox/commit/7fc1da0717a17dbac0e4effed2ea3911c7ca3236) Thanks [@jxom](https://github.com/jxom)! - **Breaking(`Keystore`):** Keystore derivation functions (e.g. `Keystore.pbkdf2`) now return a tuple of the key and derivation options,
  instead of an object with the key and options.

  ```diff
  import { Keystore } from 'ox'

  - const key = Keystore.pbkdf2({ password: 'testpassword' })
  + const [key, opts] = Keystore.pbkdf2({ password: 'testpassword' })
  ```

- [`7fc1da0`](https://github.com/wevm/ox/commit/7fc1da0717a17dbac0e4effed2ea3911c7ca3236) Thanks [@jxom](https://github.com/jxom)! - **Breaking(`Keystore`):** `Keystore.decrypt` function interface no longer requires an object as the second parameter, now it only requires the key itself.

  ```diff
  import { Keystore } from 'ox'

  const [key, opts] = Keystore.pbkdf2({ password: 'testpassword' })

  const encrypted = await Keystore.encrypt(secret, key, opts)

  + const decrypted = await Keystore.decrypt(encrypted, key)
  ```

- [`7fc1da0`](https://github.com/wevm/ox/commit/7fc1da0717a17dbac0e4effed2ea3911c7ca3236) Thanks [@jxom](https://github.com/jxom)! - **Breaking(`Keystore`):** `Keystore.encrypt` function interface has changed to require derivation options (`opts`).

  ```diff
  import { Keystore } from 'ox'

  const [key, opts] = Keystore.pbkdf2({ password: 'testpassword' })

  - const encrypted = await Keystore.encrypt(secret, key)
  + const encrypted = await Keystore.encrypt(secret, key, opts)
  ```

## 0.7.2

### Patch Changes

- [`6090531`](https://github.com/wevm/ox/commit/6090531e29be96d2bd1eda1f85f3e7322b48ff18) Thanks [@jxom](https://github.com/jxom)! - Updated dependencies.

- [`c4c7070`](https://github.com/wevm/ox/commit/c4c7070c7d50fd8d745e5f881305bdf4aa5362d0) Thanks [@jxom](https://github.com/jxom)! - Fixed parsing of zeroish nonces.

## 0.7.1

### Patch Changes

- [#75](https://github.com/wevm/ox/pull/75) [`27a1e28`](https://github.com/wevm/ox/commit/27a1e28e1f403ca18d428611fc3b88dcb5a4503e) Thanks [@jxom](https://github.com/jxom)! - Added `Keystore` module.

## 0.7.0

### Minor Changes

- [`09f72cb`](https://github.com/wevm/ox/commit/09f72cb33f076151e3437cf42b1cad775148a2bb) Thanks [@jxom](https://github.com/jxom)! - Updated EIP-5792 APIs to the latest spec on `RpcSchema`.

### Patch Changes

- [`61a9c57`](https://github.com/wevm/ox/commit/61a9c5798b8072b9c16691463742835b15c17468) Thanks [@jxom](https://github.com/jxom)! - Added EIP-5792 provider errors.

## 0.6.12

### Patch Changes

- [`5247546`](https://github.com/wevm/ox/commit/5247546f0400a3edb3c99f90be7696ab7d3fd7d9) Thanks [@jxom](https://github.com/jxom)! - Fixed `Provider.parseError` case.

## 0.6.11

### Patch Changes

- [`ba67f11`](https://github.com/wevm/ox/commit/ba67f11bb377f132583a3eb04ae761bd36a08387) Thanks [@jxom](https://github.com/jxom)! - Enhanced handling of arbitrary Provider errors.

## 0.6.10

### Patch Changes

- [#65](https://github.com/wevm/ox/pull/65) [`33712a5`](https://github.com/wevm/ox/commit/33712a5680e4b2ad6be0513e70049160628287a0) Thanks [@thomas779](https://github.com/thomas779)! - Added support for multiple `credentialId`s in `WebAuthnP256`.

- [`10e6449`](https://github.com/wevm/ox/commit/10e6449e0e5f060c5ea3db026f4fb98978f78cca) Thanks [@jxom](https://github.com/jxom)! - Added case to fall back to `cause.details` for `BaseError` details.

## 0.6.9

### Patch Changes

- [`6480607`](https://github.com/wevm/ox/commit/6480607767387a64f720e0fa3abbc26ea9409990) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.encode` for zeroish arguments.

## 0.6.8

### Patch Changes

- [#60](https://github.com/wevm/ox/pull/60) [`7ff54a2`](https://github.com/wevm/ox/commit/7ff54a2d0a77e2af5a2cc0e1095f0f8d952510c8) Thanks [@jxom](https://github.com/jxom)! - Added `BinaryStateTree` (EIP-7864) module.

## 0.6.7

### Patch Changes

- [`076c6a2`](https://github.com/wevm/ox/commit/076c6a260bfd42d6e66a7490bfb36425f91099d7) Thanks [@jxom](https://github.com/jxom)! - Removed redundant pure annotation.

## 0.6.6

### Patch Changes

- [`980f0e2`](https://github.com/wevm/ox/commit/980f0e269cca1ef3c564aba75055fef867ca3e6f) Thanks [@jxom](https://github.com/jxom)! - Fixed TSDoc.

## 0.6.5

### Patch Changes

- [`0b5182f`](https://github.com/wevm/ox/commit/0b5182f94821715c227dc8b0c891d4548b30fa0e) Thanks [@jxom](https://github.com/jxom)! - Fixed build process for typedef generation.

## 0.6.4

### Patch Changes

- [`74ceae4`](https://github.com/wevm/ox/commit/74ceae4089663ebae18690a44fd98accc28b9b5c) Thanks [@jxom](https://github.com/jxom)! - Fixed `Provider.parseError` behavior.

## 0.6.3

### Patch Changes

- [`ddaed51`](https://github.com/wevm/ox/commit/ddaed51550308eceda3c9a080503cf1fdfac6ac0) Thanks [@jxom](https://github.com/jxom)! - Fixed parsing of Provider RPC errors.

## 0.6.2

### Patch Changes

- [`e541cec`](https://github.com/wevm/ox/commit/e541ceca3c00f0d0b2fbd239696476934dc13ea3) Thanks [@jxom](https://github.com/jxom)! - Modified fallback RPC Errors to `RpcResponse.InternalError`.

## 0.6.1

### Patch Changes

- [`5d007ae`](https://github.com/wevm/ox/commit/5d007aebab4a7fe6acc8eb3cfecbce59fe79a00b) Thanks [@jxom](https://github.com/jxom)! - Added `RpcResponse.parseErrorObject` and `Provider.parseErrorObject`.

## 0.6.0

### Minor Changes

- [`94ec558`](https://github.com/wevm/ox/commit/94ec558c3f56d3254080be520a0d257e8b5d42c2) Thanks [@jxom](https://github.com/jxom)! - Added `BlockOverrides` & `StateOverrides` modules.

- [`94ec558`](https://github.com/wevm/ox/commit/94ec558c3f56d3254080be520a0d257e8b5d42c2) Thanks [@jxom](https://github.com/jxom)! - Added `eth_simulateV1` to `eth_` RPC schema.

## 0.5.0

### Minor Changes

- [`1406e22`](https://github.com/wevm/ox/commit/1406e224d0527732885fdb7737ed2f0dc41929ef) Thanks [@jxom](https://github.com/jxom)! - Added ERC-4337 utilities.

## 0.4.4

### Patch Changes

- [#45](https://github.com/wevm/ox/pull/45) [`48b896f`](https://github.com/wevm/ox/commit/48b896f3c491bcf9e0d8460857b278ede74eaf9e) Thanks [@deodad](https://github.com/deodad)! - Ensured addresses are checksummed when creating SIWE messages

## 0.4.3

### Patch Changes

- [`c09d165`](https://github.com/wevm/ox/commit/c09d1655a1fa65be33d0dfb86d14cfe0dad7bdc3) Thanks [@jxom](https://github.com/jxom)! - Added `checksumAddress` as an option to `AbiParameters.{encode|decode}`.

## 0.4.2

### Patch Changes

- [#40](https://github.com/wevm/ox/pull/40) [`47e306d`](https://github.com/wevm/ox/commit/47e306d8ab95140eb7e2589c05351d1663a507ae) Thanks [@jxom](https://github.com/jxom)! - **ox/erc6492:** Added universal signature verification exports.

## 0.4.1

### Patch Changes

- [#37](https://github.com/wevm/ox/pull/37) [`39604df`](https://github.com/wevm/ox/commit/39604df9f84b810322e12f767ef450c0c2ced308) Thanks [@jxom](https://github.com/jxom)! - Added `ox/erc6492` entrypoint.

## 0.4.0

### Minor Changes

- [#35](https://github.com/wevm/ox/pull/35) [`4680b06`](https://github.com/wevm/ox/commit/4680b06d4715b1b62d903f45490d325506a1e959) Thanks [@gregfromstl](https://github.com/gregfromstl)! - Updated `Signature.toHex` to serialize the last byte as `v` instead of `yParity` for widened compatibility.

### Patch Changes

- [`15f9863`](https://github.com/wevm/ox/commit/15f98630c46ec0c09998162a92a5e8bac709e32d) Thanks [@jxom](https://github.com/jxom)! - Added assertion for ABI-encoding integer ranges.

- [`2e0d4af`](https://github.com/wevm/ox/commit/2e0d4af5c6e26c09a9b83971be0fc06415ee4976) Thanks [@jxom](https://github.com/jxom)! - Added support for block identifiers.

## 0.3.1

### Patch Changes

- [`e4104cd`](https://github.com/wevm/ox/commit/e4104cdb217de1fa30480b40060eb0fb0f7ad8d5) Thanks [@jxom](https://github.com/jxom)! - Added `extraEntropy` option to `Secp256k1.sign` & `P256.sign`.

## 0.3.0

### Minor Changes

- [`9ad0d2c`](https://github.com/wevm/ox/commit/9ad0d2c9777b5c6a8c1cd64ad8742f9c05706606) Thanks [@jxom](https://github.com/jxom)! - Added extra entropy to signature generation.

## 0.2.2

### Patch Changes

- [`4f40358`](https://github.com/wevm/ox/commit/4f4035826313dce974b7c7fa64ba4ea20d1f7f61) Thanks [@jxom](https://github.com/jxom)! - Tweaked `RpcResponse` and `Provider` errors to have optional parameters.

## 0.2.1

### Patch Changes

- [`6e4b635`](https://github.com/wevm/ox/commit/6e4b635ee720312be6631dee4f24fdd3c066f2eb) Thanks [@jxom](https://github.com/jxom)! - Derive EIP-712 Domain type if not provided in `TypedData.serialize`.

## 0.2.0

### Minor Changes

- [`2f0fc9b`](https://github.com/wevm/ox/commit/2f0fc9b66ff70bf03a3ecf146ed1a62433f53eb8) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Removed `.parseError` property on functions. Use the `.ErrorType` property instead. [Example](https://oxlib.sh/error-handling#usage-with-neverthrow)

### Patch Changes

- [`af01579`](https://github.com/wevm/ox/commit/af01579951b898ebd659cd6b64aaa56f7733c191) Thanks [@jxom](https://github.com/jxom)! - Assert that EIP-712 domains are valid.

## 0.1.8

### Patch Changes

- [#25](https://github.com/wevm/ox/pull/25) [`5da9efb`](https://github.com/wevm/ox/commit/5da9efbfebfa738ee0f78927e90b3fab61cbb2e8) Thanks [@tmm](https://github.com/tmm)! - Shimmed `WebAuthnP256.createCredential` for 1Password Firefox Add-on.

## 0.1.7

### Patch Changes

- [`33b5123`](https://github.com/wevm/ox/commit/33b51236908f17cb8644a47e222995e1800853db) Thanks [@tmm](https://github.com/tmm)! - Updated Provider errors.

## 0.1.6

### Patch Changes

- [`4405c4b`](https://github.com/wevm/ox/commit/4405c4bd2bff3f9f222a90de7323cce77c94b5f3) Thanks [@jxom](https://github.com/jxom)! - Amended `accountsChanged` parameter to be `readonly`.

- [#22](https://github.com/wevm/ox/pull/22) [`23f2d61`](https://github.com/wevm/ox/commit/23f2d61f817c5d33f0053cb154447f0b26244cc1) Thanks [@tmm](https://github.com/tmm)! - Added EIP 1193 errors.

## 0.1.5

### Patch Changes

- [`644b96a`](https://github.com/wevm/ox/commit/644b96a169a118c6f0606eda5354785523ed099b) Thanks [@jxom](https://github.com/jxom)! - Added additional guard for `result` in `Provider.from`.

## 0.1.4

### Patch Changes

- [`777fe42`](https://github.com/wevm/ox/commit/777fe4249c5225c676ff690fda58c5fcfb35d1f0) Thanks [@jxom](https://github.com/jxom)! - Tweaked `trimLeft` to remove all leading zeros.

## 0.1.3

### Patch Changes

- [`868d431`](https://github.com/wevm/ox/commit/868d4319a8cda77345f85f9f2e88ca786f0c8cfe) Thanks [@jxom](https://github.com/jxom)! - Added handling for odd-length hex values.

## 0.1.2

### Patch Changes

- [#17](https://github.com/wevm/ox/pull/17) [`f438faf`](https://github.com/wevm/ox/commit/f438fafbd396248283876eba220f4c661c47bfd2) Thanks [@jxom](https://github.com/jxom)! - Moved modules to `core/`.

## 0.1.1

### Patch Changes

- [`b7de4f2`](https://github.com/wevm/ox/commit/b7de4f2180520fd7f2bf08955df6e676d75db93e) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcSchema` inference on `params`.

## 0.1.0

### Minor Changes

- [`4297bcf`](https://github.com/wevm/ox/commit/4297bcf0acef7f1f208ba3770d679fefa0c2cb8d) Thanks [@jxom](https://github.com/jxom)! - Initial release.
