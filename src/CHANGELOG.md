# ox

## 0.16.10

### Patch Changes

- [#876](https://github.com/wevm/ox/pull/876) [`5ccfde0`](https://github.com/wevm/ox/commit/5ccfde00dc3a10695206c1ffcbc16941d2788760) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` accepting a non-string value for a `string` parameter, which it encoded as its string form (or as an empty string for `undefined`), and accepting a positional tuple value with the wrong number of components, which it truncated or failed on with an unrelated error. Both now throw.

- [#896](https://github.com/wevm/ox/pull/896) [`ec646b4`](https://github.com/wevm/ox/commit/ec646b462cd2c4ca2d2bc0b54b65c6cfc5b28c39) Thanks [@jxom](https://github.com/jxom)! - Added `Block.serializeHeader`, which RLP-encodes a block header so that its keccak256 hash is the block hash.

- [#880](https://github.com/wevm/ox/pull/880) [`dade4c4`](https://github.com/wevm/ox/commit/dade4c4c3601565582450c168be8daa915d08326) Thanks [@jxom](https://github.com/jxom)! - Fixed `ContractAddress.fromCreate2` accepting a `bytecodeHash` that is not 32 bytes, which derived an address no CREATE2 deployment can have. It now throws.

- [#878](https://github.com/wevm/ox/pull/878) [`f663b0f`](https://github.com/wevm/ox/commit/f663b0f63c22f6a47abb51aff96c9c6657dd2717) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiError.encode` returning only the selector, and `AbiConstructor.encode` returning only the bytecode, when the arguments of an error or constructor with inputs were missing. Both now throw.

- [#862](https://github.com/wevm/ox/pull/862) [`5368f7e`](https://github.com/wevm/ox/commit/5368f7ed63a768d60f053147e84bc42121c6c642) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encodePacked` to throw `Hex.IntegerOutOfRangeError` for integer array elements outside their declared width.

- [#859](https://github.com/wevm/ox/pull/859) [`7dff1dc`](https://github.com/wevm/ox/commit/7dff1dcf44b7634f50de657657d6755645564a6d) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encodePacked` silently encoding a fixed-size array whose length does not match its type instead of throwing `AbiParameters.ArrayLengthMismatchError`.

- [#893](https://github.com/wevm/ox/pull/893) [`78940d4`](https://github.com/wevm/ox/commit/78940d464dae5d3742ce44e2ecf7069c74dd8e9c) Thanks [@jxom](https://github.com/jxom)! - Changed `AbiParameters.encodePacked` to left-pad an odd-length `bytesN` value with a zero nibble before checking its width, so `0xabc` encodes as `bytes2` `0x0abc` instead of throwing `AbiParameters.BytesSizeMismatchError`.

- [#886](https://github.com/wevm/ox/pull/886) [`a569a95`](https://github.com/wevm/ox/commit/a569a95b716e89af3cad670f010155a6435eaf2f) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` picking a shorter tuple overload when a wider tuple argument, as an array or an object, also fit it.

- [#888](https://github.com/wevm/ox/pull/888) [`8aa99d9`](https://github.com/wevm/ox/commit/8aa99d9166f959f821b6d48f6f72e2a6cf013a1c) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.fromAbi`, `AbiEvent.fromAbi`, and `AbiError.fromAbi` throwing `AbiItem.NotFoundError` when an item of another type with the same name came first in the ABI, such as an event and a function both named `Foo`.

- [#894](https://github.com/wevm/ox/pull/894) [`b32b119`](https://github.com/wevm/ox/commit/b32b1192e030c1dca2a3e66bbace930374c14e73) Thanks [@jxom](https://github.com/jxom)! - Added array replacers to `Json.stringify`, which keep only the listed object keys, in the object's own key order.

- [#882](https://github.com/wevm/ox/pull/882) [`d4a7d0f`](https://github.com/wevm/ox/commit/d4a7d0fbb377bc0229814b9bda2ed36628d1e5b9) Thanks [@jxom](https://github.com/jxom)! - Fixed `Json.stringify` calling the replacer without the holder object as `this`, which `JSON.stringify` passes and the replacer type declares.

- [#858](https://github.com/wevm/ox/pull/858) [`781dfa7`](https://github.com/wevm/ox/commit/781dfa719822c942d172b59c522b5d317b9d2031) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.getSignature` (and `AbiItem.getSelector`, `AbiFunction.getSelector`, `AbiEvent.getSelector`) treating tabs, line breaks, and other whitespace as part of the signature, which produced wrong selectors.

- [#863](https://github.com/wevm/ox/pull/863) [`9f2ff20`](https://github.com/wevm/ox/commit/9f2ff209f5bb9a8e349e3cff9e826e31d27a5feb) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiConstructor.decode` to match `bytecode` regardless of hex letter casing and to throw `AbiConstructor.BytecodeMismatchError` when `data` does not start with `bytecode`, instead of decoding the bytecode as constructor arguments.

- [#895](https://github.com/wevm/ox/pull/895) [`1fee045`](https://github.com/wevm/ox/commit/1fee0451db322339f2589ac2ae5a4500f1372e19) Thanks [@jxom](https://github.com/jxom)! - Added `blockTimestamp` to `TransactionReceipt`, which `TransactionReceipt.fromRpc` converts to a `bigint` and `TransactionReceipt.toRpc` converts back.

- [#869](https://github.com/wevm/ox/pull/869) [`e21038a`](https://github.com/wevm/ox/commit/e21038a45c07bc93ff3bcac809a5e48edc410dc0) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` and `Siwe.createMessage` so an EIP-4361 domain can include RFC 3986 userinfo.

- [#856](https://github.com/wevm/ox/pull/856) [`982e1e3`](https://github.com/wevm/ox/commit/982e1e36903f4db85f7596b4aeb6963e26adbed1) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.slice` and `Bytes.slice` with `strict: true` skipping the end offset check when `start` is omitted, so an `end` past the value's size now throws `SliceOffsetOutOfBoundsError` instead of returning the value.

- [#883](https://github.com/wevm/ox/pull/883) [`d852f39`](https://github.com/wevm/ox/commit/d852f3933931c0303a0602dc2052ac4088a3d56a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bytes.toString` and `Hex.toString` returning `"\u0000"` instead of an empty string for an all-zero value when `size` is set.

## 0.16.9

### Patch Changes

- [#845](https://github.com/wevm/ox/pull/845) [`f914f33`](https://github.com/wevm/ox/commit/f914f33d6d3159f3fffcbdd5083d8c546ff12084) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc8010.unwrap` rounding an authorization `chainId` above `Number.MAX_SAFE_INTEGER` instead of throwing `Hex.IntegerOutOfRangeError`.

- [#850](https://github.com/wevm/ox/pull/850) [`4b507b8`](https://github.com/wevm/ox/commit/4b507b8ced20bd7744470f922d63a624769e154b) Thanks [@jxom](https://github.com/jxom)! - Added [TIP-1193](https://tips.sh/1193) ML-DSA-65 (`0x0a`) signatures to `ox/tempo`, accepted wherever SLH-DSA-SHAKE-128s signatures are: as standalone senders, configurable account owner approvals, Keychain V2 access keys (`SignatureType = 5`), key authorization roots, and authorization list entries, with `SignatureEnvelope.deriveMlDsa65Address` for their Tempo addresses.

## 0.16.8

### Patch Changes

- [#830](https://github.com/wevm/ox/pull/830) [`8826805`](https://github.com/wevm/ox/commit/8826805b70e640ac3e2ba3f078adaef3d13baf38) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode` to try each overload sharing the log's selector (such as the ERC-20 and ERC-721 `Transfer`), `AbiEvent.assertArgs` to match `tuple` and array arguments and uppercase indexed `string` and `bytes` topics, selector lookups in `AbiItem.fromAbi`, `AbiError.fromAbi`, and `AbiEvent.decode` to match uppercase hex, and `AbiItem.getSignature` and the `getSelector` functions to drop the `tuple` keyword.

- [#824](https://github.com/wevm/ox/pull/824) [`850ca92`](https://github.com/wevm/ox/commit/850ca92213bf93fbc04867efcdaf4ac9223fdc89) Thanks [@jxom](https://github.com/jxom)! - Updated the experimental `LeanSphincs` to the parameters of ethereum/lean-sphincs#90 (20-byte hashes, FORS 17×10, a top tree of height 20), so public keys and payloads are now 40 bytes, signatures are 6,772 bytes, the signature limits are 130,687 and 33,981,680, and keys and signatures from earlier versions no longer verify.

- [#846](https://github.com/wevm/ox/pull/846) [`e2b8449`](https://github.com/wevm/ox/commit/e2b8449b18e6e2559d0550c4edea39d65c396a8b) Thanks [@jxom](https://github.com/jxom)! - Added `MlDsa44`, `MlDsa65`, and `MlDsa87` (FIPS 204 ML-DSA) with `createKeyPair`, `fromMnemonic`, `fromPrf`, `fromSeed`, `getPublicKey`, `randomPrivateKey`, `sign`, and `verify`, plus WASM implementations of each in `ox/wasm` backed by mldsa-native, all giving the same keys and signatures as Ox 1.x.

- [#831](https://github.com/wevm/ox/pull/831) [`53c5b40`](https://github.com/wevm/ox/commit/53c5b407ccb780c87314d4908b53328408e01088) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw for a `chainId` that is negative or not a safe integer, `Siwe.parseMessage` to omit a `Chain ID` above `Number.MAX_SAFE_INTEGER` instead of rounding it, both to keep an empty `statement` and `requestId`, added a `chainId` option to `Siwe.validateMessage`, fixed `Siwe.validateMessage` skipping the `address`, `domain`, `nonce` and `scheme` checks when the expected value was an empty string, fixed `Siwe.createMessage` writing an `issuedAt`, `expirationTime` or `notBefore` outside the years `0000` to `9999` as a date-time that `Siwe.parseMessage` cannot read, and fixed `Siwe.createMessage` accepting a `requestId` with `U+2028` or `U+2029`, which `Siwe.parseMessage` cannot read back.

- [#844](https://github.com/wevm/ox/pull/844) [`aaea7b8`](https://github.com/wevm/ox/commit/aaea7b8e35af56c2b39249dc1a9e4a02fcc7504c) Thanks [@jxom](https://github.com/jxom)! - Added `NonceKey` (in `ox/tempo`) with `from`, `assert` and `validate`. `NonceKey.from` derives a deterministic 192-bit nonce key from a seed, so it never uses the subblock prefix (`0x5b`) that Tempo reserves. `TransactionRequest.toRpc` now throws `NonceKey.ReservedPrefixError` for a nonce key with that prefix.

- [#829](https://github.com/wevm/ox/pull/829) [`929f19f`](https://github.com/wevm/ox/commit/929f19f8513ddcf2a42274ea29ed0ba2f468e2ac) Thanks [@jxom](https://github.com/jxom)! - Fixed the `deserialize` functions of the legacy, EIP-2930, EIP-1559, EIP-4844, and EIP-7702 envelopes to reject a list where a byte string belongs, a malformed access list or authorization entry, an integer with a leading zero byte, and a `nonce` or `value` wider than its type, and their `serialize` functions to reject a `value` above 2^256 - 1.

- [#832](https://github.com/wevm/ox/pull/832) [`a82ca47`](https://github.com/wevm/ox/commit/a82ca4773e0e46340999ca6ca045e2e4a2deee56) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert`, `TypedData.validate`, `TypedData.getSignPayload`, and `TypedData.hashStruct` to throw `TypedData.InvalidStringError` for a non-string value in a `string` field instead of hashing the text it converts to.

## 0.16.7

### Patch Changes

- [#820](https://github.com/wevm/ox/pull/820) [`f3612bf`](https://github.com/wevm/ox/commit/f3612bf73ec73323f1c5557177905637c59af3f0) Thanks [@jxom](https://github.com/jxom)! - Allowed direct SLH-DSA-SHAKE-128s (`0x06`) signers in Tempo `AuthorizationTempo` entries (TIP-1190), so `AuthorizationTempo.from`, `toTuple`, `fromTuple`, `toRpc`, `fromRpc`, and transactions carrying such an authorization no longer throw `SignatureEnvelope.InvalidApprovalError`.

- [#839](https://github.com/wevm/ox/pull/839) [`584231e`](https://github.com/wevm/ox/commit/584231eeb2e401d7a76e051add877dbf3d4edcd9) Thanks [@jxom](https://github.com/jxom)! - Changed `SignatureEnvelope.deriveSlhDsa128Address` to the [TIP-1190](https://tips.sh/1190) derivation the Tempo node now uses, `last20(keccak256(0x06 || keccak256("slh-dsa-shake-128s:address:v1") || pk))`, so every SLH-DSA-SHAKE-128s (`0x06`) address changes.

## 0.16.6

### Patch Changes

- [#765](https://github.com/wevm/ox/pull/765) [`c8e2545`](https://github.com/wevm/ox/commit/c8e254572625279f94357da2c3d22efac3750bf8) Thanks [@jxom](https://github.com/jxom)! - Added experimental `LeanSphincs`, the leanSPHINCS post-quantum signature scheme, with WASM (`ox/wasm`) and native Node (`ox/node`) implementations, not yet for production use.

- [#801](https://github.com/wevm/ox/pull/801) [`ca6458d`](https://github.com/wevm/ox/commit/ca6458d70cd32df478118585624aa46ad95b2802) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` to parse only RFC 3339 date-times, and `Siwe.validateMessage` to return `false` when the message `uri` or a resource is not an RFC 3986 URI, or when `issuedAt`, `expirationTime`, `notBefore`, or `time` is not a valid date.

- [#801](https://github.com/wevm/ox/pull/801) [`ca6458d`](https://github.com/wevm/ox/commit/ca6458d70cd32df478118585624aa46ad95b2802) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert`, `TypedData.validate`, and the `TypedData` hashing functions to strip array suffixes from a type in time linear in the length of the type.

## 0.16.5

### Patch Changes

- [#796](https://github.com/wevm/ox/pull/796) [`47652bc`](https://github.com/wevm/ox/commit/47652bccdd77e6dbf6663c626e027aa377f8fb68) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Aligned EIP-8141 frame transactions with bogota-devnet-2: `Frame.modes.assert` (`3`) adds the EIP-7906 `ASSERT` mode, which must form a trailing suffix and cannot join or follow an atomic batch, and `TxEnvelopeEip8141` always uses the EIP-8250 encoding, so omitted `nonceKeys` encode and decode as `[]` and the seven-field encoding is rejected.

  ```diff
   const envelope = TxEnvelopeEip8141.from({ chainId, frames, sender })
  -TxEnvelopeEip8141.serialize(envelope) // [chainId, nonce, sender, …]
  +TxEnvelopeEip8141.serialize(envelope) // [chainId, [], nonce, sender, …]
  ```

## 0.16.4

### Patch Changes

- [#776](https://github.com/wevm/ox/pull/776) [`3ccfb8a`](https://github.com/wevm/ox/commit/3ccfb8a93612d062b5ddd1786058369f600ecf7d) Thanks [@jxom](https://github.com/jxom)! - Added TIP-1190 SLH-DSA-SHAKE-128s (`0x06`) support across `ox/tempo` and `ox/zod/tempo` (signature envelopes that sign each role's 32-byte digest with pure-mode FIPS 205, `configV0` owners, `KeyAuthorization` `slhDsa128` keys sent as `slhDsa128s` over RPC, and `slhDsa128` account simulations).

## 0.16.3

### Patch Changes

- [#782](https://github.com/wevm/ox/pull/782) [`9907c4b`](https://github.com/wevm/ox/commit/9907c4b5c5f22bdf8d0a8cf720f861ae3b31840b) Thanks [@jxom](https://github.com/jxom)! - Added `FastSlhDsa` to `ox/node`, whose `engine()`, `install()`, and `uninstall()` cover all four SLH-DSA modules with the optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) peer dependency, with a `threads` option (a count or `'auto'`) for multi-threaded signing.

- [#782](https://github.com/wevm/ox/pull/782) [`9907c4b`](https://github.com/wevm/ox/commit/9907c4b5c5f22bdf8d0a8cf720f861ae3b31840b) Thanks [@jxom](https://github.com/jxom)! - Added an `ox/node` entrypoint with `node:crypto` implementations of `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` that `install()` routes signing (always with fresh randomness), pure verification, and random key generation through on Node.js 24.8 and later.

- [#782](https://github.com/wevm/ox/pull/782) [`9907c4b`](https://github.com/wevm/ox/commit/9907c4b5c5f22bdf8d0a8cf720f861ae3b31840b) Thanks [@jxom](https://github.com/jxom)! - Added `createSigner` to the SLH-DSA modules: a signer holds one private key, or the seed `fromSeed` derives it from, for repeated signing. With `FastSlhDsa` from `ox/node` installed, a signer checks the key against `PK.root` and builds its multi-threaded signer once instead of on every signature, and a signer from a seed skips the separate check because key generation computes `PK.root` itself.

- [#782](https://github.com/wevm/ox/pull/782) [`9907c4b`](https://github.com/wevm/ox/commit/9907c4b5c5f22bdf8d0a8cf720f861ae3b31840b) Thanks [@jxom](https://github.com/jxom)! - Added `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` modules, backed by `@noble/post-quantum`.

- [#782](https://github.com/wevm/ox/pull/782) [`9907c4b`](https://github.com/wevm/ox/commit/9907c4b5c5f22bdf8d0a8cf720f861ae3b31840b) Thanks [@jxom](https://github.com/jxom)! - Added an `ox/wasm` entrypoint with WASM `SlhDsaSha2_128s`, `SlhDsaShake128s`, `SlhDsaSha2_256s`, and `SlhDsaShake256s` implementations, backed by slhdsa-c, that `install()` routes every later SLH-DSA key generation, signature, and verification through.

  Payloads over 1 MiB run on Ox's default implementation, since WASM memory never shrinks once grown.

## 0.16.2

### Patch Changes

- [#766](https://github.com/wevm/ox/pull/766) [`9ca262c`](https://github.com/wevm/ox/commit/9ca262c21638ab30bc7f980658895b027746fdb2) Thanks [@jxom](https://github.com/jxom)! - Removed the experimental `LeanSphincs` module, which shipped before it was ready for use.

- [#769](https://github.com/wevm/ox/pull/769) [`227bbc8`](https://github.com/wevm/ox/commit/227bbc89d60115dcf099df9e5a3deae61c1412bc) Thanks [@jxom](https://github.com/jxom)! - Fixed `Registration.create` (and `WebAuthnP256.createCredential`) failing when `getPublicKey()` returns `null` or a key the platform cannot import, as seen in Safari on iOS, by reading the public key from the attestation object's authenticator data, and stopped wrapping `Registration.CreateFailedError` in itself.

## 0.16.1

### Patch Changes

- [#760](https://github.com/wevm/ox/pull/760) [`17736ae`](https://github.com/wevm/ox/commit/17736ae6ead3182a0a805486f444e4848206a419) Thanks [@jxom](https://github.com/jxom)! - Added `LeanSphincs`, the leanSPHINCS post-quantum signature scheme of EIP-8504, checked against its Lean specification.

## 0.16.0

### Minor Changes

- [#750](https://github.com/wevm/ox/pull/750) [`e862358`](https://github.com/wevm/ox/commit/e862358571aaac7dfd932b9aa4957d46b67cf25e) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Updated EIP-8141 frame transactions and EIP-8250 keyed nonces to the current specifications: `TxEnvelopeEip8141` replaces `maxFeePerGas` and `maxFeePerBlobGas` with a total `maxFee` budget (encoded as `fees = [maxFee, maxPriorityFeePerGas]`, and as `maxFee` in RPC, `TransactionRequest`, and `Transaction`), `getSignPayload` commits to the byte length of canonical-payload signatures instead of eliding them, the expiry verifier moved to `0x81413f0cF12e9b6a49B1D0439E081c577D57FfFf`, `nonceKeys: []` selects the legacy nonce (zero is an ordinary key), non-empty keys accept a single-use sequence of `2^64 - 1`, and intrinsic gas prices keyed nonce access and canonical-payload signature bytes as the specifications do.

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

## 0.15.3

### Patch Changes

- [#751](https://github.com/wevm/ox/pull/751) [`ba8fb55`](https://github.com/wevm/ox/commit/ba8fb555cfa8fe830c3fcbe5bb93c00e63551fcb) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeEip4844.deserialize` and `TxEnvelopeEip7702.deserialize` to throw `TransactionEnvelope.MissingToError` when `to` is empty, since blob and set-code transactions cannot create a contract.

## 0.15.2

### Patch Changes

- [#744](https://github.com/wevm/ox/pull/744) [`56b2ccf`](https://github.com/wevm/ox/commit/56b2ccfe7930044a585c459e7c328308452325dd) Thanks [@jxom](https://github.com/jxom)! - Added a `userVerification` option to `Authentication.verify` (default `'required'`). `metadata.userVerificationRequired` no longer decides whether the UV flag is checked.

  ```diff
  Authentication.verify({
    challenge,
    metadata,
    publicKey,
    signature,
  + userVerification: 'preferred', // to accept assertions without user verification
  })
  ```

- [#745](https://github.com/wevm/ox/pull/745) [`eaca8a7`](https://github.com/wevm/ox/commit/eaca8a714fd4356db436c8daaccdaff59fefff96) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute.decodeData` to read `opData` only when the first head word is at least `0x40`, as `ERC7821.sol` does.

## 0.15.1

### Patch Changes

- [#730](https://github.com/wevm/ox/pull/730) [`d542947`](https://github.com/wevm/ox/commit/d542947577b9a52a7c7290772cf1ac00a01143e1) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to throw when a static parameter head after a dynamic parameter is missing, instead of reading an earlier word as its value.

- [#730](https://github.com/wevm/ox/pull/730) [`d542947`](https://github.com/wevm/ox/commit/d542947577b9a52a7c7290772cf1ac00a01143e1) Thanks [@jxom](https://github.com/jxom)! - Added `blockAccessListHash` (EIP-7928) and `slotNumber` (EIP-7843) to `Block.Block`, `Block.fromRpc`, and `Block.toRpc`.

- [#730](https://github.com/wevm/ox/pull/730) [`d542947`](https://github.com/wevm/ox/commit/d542947577b9a52a7c7290772cf1ac00a01143e1) Thanks [@jxom](https://github.com/jxom)! - Added `baseFeePerBlobGas` and `blobGasUsedRatio` to `Fee.FeeHistory`.

- [#730](https://github.com/wevm/ox/pull/730) [`d542947`](https://github.com/wevm/ox/commit/d542947577b9a52a7c7290772cf1ac00a01143e1) Thanks [@jxom](https://github.com/jxom)! - Fixed `PersonalMessage.encode` to throw `Hex.InvalidLengthError` for odd-length hex instead of returning a misaligned message.

- [#730](https://github.com/wevm/ox/pull/730) [`d542947`](https://github.com/wevm/ox/commit/d542947577b9a52a7c7290772cf1ac00a01143e1) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toString`, `Bytes.toString`, and `AbiParameters.decode` to keep a leading U+FEFF in decoded strings instead of dropping it as a byte order mark.

## 0.15.0

### Minor Changes

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - `Bytes.fromHex` (and so `Rlp.fromHex`, `Rlp.toHex` and every function that reads hex through it) now throws for a value that does not start with `0x`, including an uppercase `0X` prefix, as ox 1.x does, instead of reading its first two characters as the prefix. For example, `Rlp.fromHex('abcd')` returned `0x81cd`, and `Rlp.fromHex('0XAB')` returned `0x81ab`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** Removed `AbiParameters.encodePacked.encode`, a runtime namespace member that kept `encodePacked` (with `Address.assert` and keccak) in every bundle importing `AbiParameters`. `AbiParameters.format`, for example, drops from 5.9 kB to about 1.3 kB gzipped.

  ```diff
  - AbiParameters.encodePacked.encode('uint8', 1)
  + AbiParameters.encodePacked(['uint8'], [1])
  ```

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Improved type-checking of `AbiParameters.encodePacked` by about 8x (106,000 to 13,000 instantiations for a call) by constraining `types` to `readonly unknown[]` instead of a union that includes `PackedAbiType[]`. Values are still typed from the types, but `types` no longer autocompletes.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toBigInt`, `Hex.toNumber`, `Bytes.toBigInt` and `Bytes.toNumber` throwing a `SyntaxError` (or a `NaN` range error) for empty input; empty hex and bytes now read as zero.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Improved type-checking of `TypedData.encodeType`, `hashStruct`, `hashType`, `encodeData`, `encodeField` and `findTypeDependencies` by about 700x (11,700 to 17 instantiations for a call): their `types` parameter is a plain record of `{ name, type }` lists instead of abitype's `TypedData`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - **Breaking (`ox/erc4337`):** `UserOperation.toRpc` dropped an EntryPoint 0.8 `authorization`; it now writes it as `eip7702Auth`, the field bundlers read (ERC-7769), and `UserOperation.fromRpc` reads it back. `UserOperation.RpcV08` has `eip7702Auth` in place of `authorization`.

  ```diff
   const rpc: UserOperation.RpcV08 = {
     // ...
  -  authorization: { address, chainId: '0x1', nonce: '0x0', r, s, yParity: '0x0' },
  +  eip7702Auth: { address, chainId: '0x1', nonce: '0x0', r, s, yParity: '0x0' },
   }
  ```

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - **Breaking:** `Value.from` (and `fromEther`, `fromGwei`) now throws `Value.InvalidDecimalNumberError` for input without digits (`""`, `"."`, `"-"`, `"-."`), which returned `0n` or threw a `SyntaxError` before, and `Value.InvalidDecimalsError` for negative or non-integer `decimals`. A negative value without integer digits, such as `"-.0"`, now parses instead of throwing a `SyntaxError`.

### Patch Changes

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `AbiParameters.decode` (and the ABI decoders built on it) faster for short data: the decoder copies words out of data of up to 64 bytes instead of taking views of it, which made V8 move the data to an `ArrayBuffer` first, and `Bytes.toBigInt` reads a fresh word without one. `AbiParameters.decode` of one word runs about 1.6x faster; the output and errors are unchanged.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `AbiFunction.encodeData` faster and leaner: it writes the parameters' encoding straight after the selector instead of slicing and copying a `0x`-prefixed encoding, `AbiItem.getSelector` and `AbiItem.getSignatureHash` no longer allocate a closure and an arguments array per call, and the ABI encoder sizes its list of parameters up front. `encodeData` of an `(address, uint256)` call goes from about 300 to 170 ns and from 1.1 kB to 360 B allocated.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `AbiParameters.encode` build its output as one string of hex digits, instead of creating, slicing and concatenating a `0x` string per word. `AbiParameters.encode` runs about 4x faster with a quarter of the memory, and `AbiFunction.encodeData` about 3x faster; the output and errors are unchanged.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Wrote `AbiError.solidityError` and `AbiError.solidityPanic` out as literals with the signature hashes `AbiError.from` adds, instead of calling `AbiError.from` at module load, so using either no longer bundles the ABI parser and keccak (9.7 kB to 155 B gzipped).

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `AbiItem.fromAbi` (and `AbiFunction.fromAbi`, `AbiError.fromAbi`, `AbiEvent.fromAbi`) find a unique match without collecting the matches into an array first.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of the ABI modules' generic signatures. Wide parameters (`readonly AbiParameter[]`) now resolve to `readonly unknown[]` without mapping every ABI type, and `AbiItem.fromAbi.Options` puts `prepare` in each of its branches instead of intersecting it with them. `Parameters<typeof AbiFunction.encodeData>` drops from about 10,800 instantiations to 500, `AbiParameters.encode` from 10,600 to 300, and `AbiFunction.fromAbi` and `AbiItem.fromAbi` from about 14,600 to 2,100. The types are unchanged.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Address.checksum` build the checksummed address from character codes instead of splitting, uppercasing and joining an array of characters.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Made `Address.isEqual` check its inputs without bundling `Address.checksum` and keccak, which makes its bundle about 4x smaller.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Errors.BaseError` set its fields in its constructor instead of declaring them as class fields, which the ES2021 build compiled to an `Object.defineProperty` call each. Bundles that include an error shrink by about 30 bytes (gzip); errors keep the same properties in the same order.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Removed the top-level side effects of `Errors.BaseError` (its static initialization block), so bundles no longer keep `BaseError` and a module's unused error classes whenever they import anything from that module. `Errors.BaseError.defaultStaticOptions` is now a getter.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Base58` encoding of empty input and all-zero bytes, and `Base58.toHex` returning odd-length hex for values whose first byte is below `0x10`.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Base64.fromBytes` encode with `Uint8Array.prototype.toBase64` where the runtime has it (about 5x faster on Node 26), and `Base64.toBytes` decode without `TextEncoder` and a regular expression (about 6x faster). Valid input decodes as before. A character outside the Base64 alphabets now decodes as zero bits wherever it appears; before, one at the end of a group of four zeroed the group's three bytes, and a non-ASCII character counted once per UTF-8 byte.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.fromNumber` write its bytes directly instead of encoding the number as hex with `Hex.fromNumber` and decoding that: an unsigned safe integer that fits its `size` is written without BigInt arithmetic (about 2.5x faster with half the memory), and bundles that only encode numbers to bytes are about 30% smaller. A fractional `size` now throws for numbers as it already did for bigints. `Hex.fromNumber` pads a sized number in one step, with less memory.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.fromNumber` write signed safe integers of up to 6 bytes (and non-negative ones of any size) without BigInt, as it already did for unsigned ones: `Bytes.fromNumber(-32, { size: 1, signed: true })` goes from about 140 to 36 ns.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `ox/Cbor` tree-shakable: its internal encoders and decoders are plain functions instead of members of TypeScript namespaces, which compiled to top-level IIFEs that every bundle importing `Cbor` kept.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Cbor.decode` throwing a `RangeError` instead of `Cursor.PositionOutOfBoundsError` on a truncated float.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `Signature` and of the `as`-dependent return types (`Hash`, `Secp256k1`, `P256`, `Ed25519`, `Bls`, `Rlp`, `Cbor` and others) by looking each one up by `as` instead of unioning conditional types, without changing the resolved types. `Signature.from` drops from about 1,360 instantiations to 1,140.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `CompactSize.toBytes` and `CompactSize.toHex` silently wrapping values above 2^64 - 1; they now throw `Hex.IntegerOutOfRangeError`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Made `EarnShares.toAmount`, `EarnShares.toAmountUp` and `EarnShares.toVenueAmount` throw `EarnShares.InvalidAnchorError` for an anchor with a zero side, such as an empty vault's `engineShares` and `shareSupply`, instead of a `RangeError` from dividing by zero.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Ens.normalize` return a name that is already normalized (labels of lowercase ASCII letters, digits, `# ox and `-`after any leading`\_`) without running the ENSIP-15 normalizer, which is about 50x faster for such names. Other names are normalized as before.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Wrote the ABI parameters that `SignatureErc6492.wrap`/`unwrap`, `Execute` batch-of-batches encoding and decoding, `Calls.encode`/`decode`/`getAbiParameters` and `TokenId.compute` used out as JSON instead of parsing human-readable ABI on every call. `Calls.getAbiParameters` now also declares its real return type (a `tuple[]` with its components, and `opData` when requested) instead of `[{ type: 'Call[]' }]`.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `SignatureErc6492.validate` compare the magic suffix directly instead of calling `Hex.slice` inside a `try`, so a bundle that only validates no longer includes `Hex.slice`, its errors or `BaseError` (about 1 kB down to 140 B gzipped). The result is unchanged.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `erc7821/Execute` importing the root `ox` barrel, which made importing `ox/erc7821` evaluate every ox module (and pull all of ox into CommonJS bundles).

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Wrote `SignatureErc8010.suffixParameters` out as JSON ABI parameters instead of parsing a human-readable signature at import, so importing anything from `ox/erc8010` no longer runs or bundles the ABI parser.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute.decodeBatchOfBatchesData` inventing an `opData` for a batch with no calls; it now reads the encoding's first offset, as ERC-7821 accounts do.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Removed the nine `ox/tempo/*.test-d` subpath exports, which pointed at type-test files the package does not ship.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Improved `Hex.padLeft`, `Hex.padRight` and sized hex encoding (`Hex.fromBytes`, `Hex.fromString`, `Hex.fromNumber` with `size`) performance: padding a `0x`-prefixed value by up to 32 bytes slices a literal of zeros instead of building one (`padLeft` 60 → 11 ns, `padRight` 66 → 7 ns).

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.isEqual` and `Hex.isEqual` compare bytes inline instead of importing `@noble/curves`' `equalBytes`, so importing `ox/Hex` or `ox/Bytes` no longer loads `@noble/curves` and `@noble/hashes` (about 120 kB less heap and 1 ms less CPU per import).

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Json.canonicalize` writing invalid JSON for `undefined`, functions and symbols in arrays and objects, and ignoring `toJSON` (e.g. for a `Date`); it now follows `JSON.stringify`.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.deserialize` throwing a `TypeError` or `SyntaxError` for RLP that is not shaped like a key authorization; it now throws `KeyAuthorization.InvalidSerializedError`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Improved `Keystore.pbkdf2Async` performance by about 10x by deriving with WebCrypto, falling back to noble where WebCrypto is unavailable.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Keystore.scryptAsync` ignoring its `r` and `p` options: it always derived with `r: 1, p: 8`, and recorded those in the keystore. So `Keystore.toKeyAsync` derived the wrong key for a scrypt keystore written with other parameters, such as geth's and ethers' (`r: 8, p: 1`), where `Keystore.toKey` derived the right one.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Wrote the `Solidity` integer bounds, `AccountConfig.zeroSalt` and an internal `Siwe` regex out as literals, so bundlers drop `ox/Solidity`, `ox/Siwe` and `ox/tempo/AccountConfig` when they are unused, and bundles that import `Solidity` no longer keep its 96 bounds.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Marked module-level constants in `Secp256k1`, `P256`, `Ed25519`, `AesGcm`, `Siwe`, `webauthn/Registration`, `trusted-setups/Paths` and `tempo/AccountConfig` as pure, so bundlers drop them when they are unused.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Made `Secp256k1.randomPrivateKey`, `P256.randomPrivateKey`, `Bls.randomPrivateKey` and `Ed25519.randomPrivateKey` generate keys without bundling their curve, with the same output as noble's `utils.randomPrivateKey` for the same random bytes.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Improved `Secp256k1.randomPrivateKey`, `P256.randomPrivateKey` and `Bls.randomPrivateKey` performance: the 48 random bytes are reduced to a key directly instead of through noble's `mapHashToField`, which measures the curve order with `toString(2)` three times per call (about 3.2 → 1.3 µs). The keys are the same function of the random bytes.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Rlp.fromHex` and `Rlp.toHex` work on hex strings instead of converting every leaf to bytes and back: `Rlp.toHex` cuts leaves out of the input, and `Rlp.fromHex` concatenates them. Short inputs decode about 10x faster and encode about 2x faster with a fifth of the memory; the output and errors are unchanged.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Rlp.readList` looping forever on empty bytes.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Reduced the type instantiations of `Rlp.fromHex` and `Rlp.fromBytes` (about a third fewer) by writing out their `Options` and `ReturnType`, and of `TxEnvelopeTempo.deserialize` (about a third fewer) by dropping a redundant `Compute` from its return type and from `AuthorizationTempo.List`. The types are unchanged.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Rlp.toHex` (and the transaction envelopes' `deserialize`, which call it) faster on hex input: valid hex is decoded straight from the string instead of being decoded to bytes first. A 175-byte EIP-1559 transaction decodes in about 0.9 µs instead of 1.6 µs. The output and errors are unchanged.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` throwing a raw `SyntaxError` or `TypeError` for a malformed or non-object JSON reply; it now throws `RpcTransport.MalformedResponseError` (or `RpcTransport.HttpError` for a failed response).

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Signature.from`, `Signature.extract` and `Signature.assert` allocate less: `assert` no longer creates a default options object per call and `from` no longer creates a closure. `Signature.extract` of an RPC signature goes from 240 to 144 B allocated.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Made `Signature.fromDerHex`, `Signature.fromDerBytes`, `Signature.toDerHex` and `Signature.toDerBytes` encode and decode DER without bundling the secp256k1 curve, with the same range checks and errors.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Signature.toHex` about 2.5x faster with a quarter of the memory, and `Signature.toRpc`, `Signature.fromHex` and `Signature.fromRpc` slightly faster, by writing and reading `r` and `s` as hex words directly.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Precomputed the constant hashes in `Channel` and wrote its and `ReceivePolicyReceipt`'s ABI items out as JSON, so importing either module no longer hashes or parses ABI at load, and their constants no longer bundle the ABI parser.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.deserialize` throwing a `TypeError` or `SyntaxError` for a field with the wrong RLP shape, such as an authorization with missing fields, `calls` that is not a list, or a list where a call's value goes; it now throws `TransactionEnvelope.InvalidSerializedError` with the original error as its cause.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `Tick.toPrice` accepting non-integer ticks and returning malformed prices; it now throws `Tick.TickOutOfBoundsError`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `TokenId.fromAddress` dropping the high bytes of token IDs above 2^112, so it reads back what `TokenId.toAddress` writes. It now throws `invalid tip20 address.` for an address that is not 40 hex digits, instead of reading whatever follows the prefix as the ID.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Improved type-checking of `Transaction.toRpc` (core and tempo) for settled transactions by about 5x with an overload that skips inferring `pending`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.serialize` and `TxEnvelopeLegacy.hash` throwing for a signed envelope that has `yParity` but no (deprecated) `v`.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.toRpc` dropping `paymasterAndData` from EntryPoint 0.6 User Operations.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.toString`, `Hex.toString` and `Base64.toString` decode values of up to 64 bytes from a reused buffer. V8 keeps typed arrays that small on its heap, and `TextDecoder` first moved each one to an `ArrayBuffer` of its own; `Base64.toString` and `Hex.toString` on short values run about 2-3x faster. The output is unchanged.

- [#726](https://github.com/wevm/ox/pull/726) [`e238adb`](https://github.com/wevm/ox/commit/e238adbb041126d2c5b6d7e0e50223f88f9c3c8a) Thanks [@jxom](https://github.com/jxom)! - Made `Bytes.fromString` and `Hex.fromString` encode strings of up to 64 characters in JavaScript instead of calling `TextEncoder`, which is about 3-4x faster for short strings. The output is unchanged, including U+FFFD for lone surrogates. `Address.checksum` no longer bundles a UTF-8 encoder.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Made `WebCryptoP256.sign` and `WebCryptoP256.verify` normalize and check `s` against P-256's order without bundling noble's curve, which makes their bundles about 7x smaller.

- [#722](https://github.com/wevm/ox/pull/722) [`538df0d`](https://github.com/wevm/ox/commit/538df0dca10f0433d6f1977bfd978c85e12b9400) Thanks [@jxom](https://github.com/jxom)! - Fixed `WebCryptoP256.verify` rejecting valid signatures whose `r` or `s` has a leading zero byte (about 1 in 128). An `r` or `s` wider than 32 bytes still returns `false`.

## 0.14.71

### Patch Changes

- [#717](https://github.com/wevm/ox/pull/717) [`7bf0883`](https://github.com/wevm/ox/commit/7bf0883b4fb1897a3d02bed1999c22d56464ba88) Thanks [@jxom](https://github.com/jxom)! - Fixed `Secp256k1.verify` to reject signatures with a high `s` value when verifying against an `address`, matching the `publicKey` path and fixing `SignatureEnvelope.verify` in `ox/tempo`.

## 0.14.70

### Patch Changes

- [#711](https://github.com/wevm/ox/pull/711) [`fcf2d33`](https://github.com/wevm/ox/commit/fcf2d335e6d5c9635d6ef4b22c7e1493a5d8d752) Thanks [@jxom](https://github.com/jxom)! - Fixed the internal ENS module importing the root `ox` barrel, which made `Ens` pull in every ox module for CommonJS consumers.

## 0.14.69

### Patch Changes

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.toRpc` (and so `TransactionRequest.toRpc`, `Transaction.toRpc` and the `eip7702Auth` of `UserOperation.toRpc`) to encode `r` and `s` as `uint256` quantities without leading zeros, which geth-based nodes require.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `BinaryStateTree.merkelize` hashing a 32-byte zero value as an empty leaf, which did not match EIP-7864.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `BlockOverrides.toRpc` to encode `prevRandao` as a 32-byte hash.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Added `requestsHash` (EIP-7685) to `Block.Block` and `Block.toRpc`, so post-Prague blocks no longer lose it on a round trip.

- [#709](https://github.com/wevm/ox/pull/709) [`0cd7550`](https://github.com/wevm/ox/commit/0cd75504ae68fc4f8265cf5f2ca070c1243f4559) Thanks [@jxom](https://github.com/jxom)! - Accepted SIWE URIs with an authority and empty path.

- [#713](https://github.com/wevm/ox/pull/713) [`c7f9873`](https://github.com/wevm/ox/commit/c7f98737ff3b1dee474a2844aedd61defe7de3cd) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.validateMessage` to assume the `https` scheme when the message omits `scheme`, per EIP-4361.

- [#709](https://github.com/wevm/ox/pull/709) [`0cd7550`](https://github.com/wevm/ox/commit/0cd75504ae68fc4f8265cf5f2ca070c1243f4559) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` and `Siwe.parseMessage` to accept an IP literal `domain` with an optional port, such as `[::1]:3000`.

- [#709](https://github.com/wevm/ox/pull/709) [`0cd7550`](https://github.com/wevm/ox/commit/0cd75504ae68fc4f8265cf5f2ca070c1243f4559) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.isUri` to validate the authority of URIs that have a path, so `Siwe.createMessage` rejects a `uri` or resource such as `uri://[::300.0.0.0]/p` the same way it already rejected `uri://[::300.0.0.0]`.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` and `Siwe.parseMessage` accepting a comma in `scheme`.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw `InvalidMessageFieldError` when `statement` contains a carriage return, `U+2028` or `U+2029`.

- [#706](https://github.com/wevm/ox/pull/706) [`ad49015`](https://github.com/wevm/ox/commit/ad490151b19b4bd233002022c7b8e92a65a4f7ee) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction.toRpc` to encode a legacy transaction's `v` without the one-byte limit, so EIP-155 transactions whose `v` is above 255 (chain IDs from 110) no longer throw `Hex.IntegerOutOfRangeError`.

## 0.14.68

### Patch Changes

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to throw `AbiParameters.BytesSizeMismatchError` when a `bytesN` value has non-zero padding, and `AbiEvent.decode` to throw `AbiEvent.TopicSizeMismatchError` when a topic for a statically typed indexed parameter is not 32 bytes.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Changed `Address.assert` and `Address.validate` to reject values that are not strings. Before, `strict: false` coerced them to strings, and strict mode threw a `TypeError` from `assert`.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Cbor.decode` to throw `Cbor.DepthLimitExceededError` when values nest deeper than 1024 instead of overflowing the stack.

- [#684](https://github.com/wevm/ox/pull/684) [`0911585`](https://github.com/wevm/ox/commit/0911585b69680f0d13b1ee1aa3e935c595c4f824) Thanks [@jxom](https://github.com/jxom)! - Improved `Address.checksum` to compute the checksum once for every casing of an address and cache it only under the lowercase address, and fixed the cache to refresh an entry on write and to evict an empty-string key.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Improved the performance of `Rlp` encoding and decoding, transaction envelope serialization, `AbiParameters.encode`, ABI decoding of full `uint256` words, `AbiEvent.decode`, `Json.parse`, `Hex.fromNumber` for bigints, signed `Hex.toBigInt`, and `Address.validate`.

- [#684](https://github.com/wevm/ox/pull/684) [`0911585`](https://github.com/wevm/ox/commit/0911585b69680f0d13b1ee1aa3e935c595c4f824) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encodePacked` to throw `Hex.InvalidLengthError` for `bytes` hex values with an odd number of digits instead of returning misaligned data.

- [#684](https://github.com/wevm/ox/pull/684) [`0911585`](https://github.com/wevm/ox/commit/0911585b69680f0d13b1ee1aa3e935c595c4f824) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureErc6492.universalSignatureValidatorBytecode` to return `false` when `ecrecover` yields the zero address, so a malformed signature no longer verifies for the zero address.

- [#687](https://github.com/wevm/ox/pull/687) [`d693734`](https://github.com/wevm/ox/commit/d693734c09d26cbf3da669d39ef693f4b2084e34) Thanks [@jxom](https://github.com/jxom)! - Fixed `Blobs.to` truncating multi-blob payloads when a non-final blob contained a `0x80` byte.

- [#687](https://github.com/wevm/ox/pull/687) [`d693734`](https://github.com/wevm/ox/commit/d693734c09d26cbf3da669d39ef693f4b2084e34) Thanks [@jxom](https://github.com/jxom)! - Improved the speed and memory use of `Hex` and `Bytes` conversions, ABI decoding, `Blobs.from`, `Blobs.to`, `Base58`, and `TypedData` hashing, and made `Hex.validate`, `Bytes.validate`, and `Address.validate` return `false` without constructing an error.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toNumber` and `Bytes.toNumber` to throw `Hex.IntegerOutOfRangeError` instead of returning a rounded number or `NaN` when the value is not a safe integer.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.HttpError` to show a request body that is already a string without encoding it twice.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Json.parse` to keep a string that ends in `#__bigint` but is not a bigint as a string instead of throwing.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Rlp.toBytes` and `Rlp.toHex`, and so every `TxEnvelope*.deserialize`, to throw `Rlp.TrailingBytesError` on bytes after the item, `Rlp.ListBoundaryExceededError` when an item overruns its list, and `Rlp.DepthLimitExceededError` when lists nest deeper than 1024. `TxEnvelopeTempo.deserialize` still accepts a signed transaction followed by `sender ‖ 0xfeefeefeefee`, as passed to a fee payer.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.generateNonce` to draw every nonce from `crypto.getRandomValues` instead of a sliding window over a `Math.random` buffer that made consecutive nonces share 95 of 96 characters.

- [#688](https://github.com/wevm/ox/pull/688) [`af9a628`](https://github.com/wevm/ox/commit/af9a628126d4212d2d8ba55e2eaee292bfe61357) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction`, `TransactionReceipt`, `TransactionRequest` and `TypedData` to look up untrusted type names such as `"constructor"` only among their own keys, and `TransactionReceipt` and `FrameReceipt` to do the same for statuses, instead of the object prototype.

- [#682](https://github.com/wevm/ox/pull/682) [`4c0eb9f`](https://github.com/wevm/ox/commit/4c0eb9fc435f69795fd27bf685e67d75eb879042) Thanks [@bdchatham](https://github.com/bdchatham)! - Fixed `ZoneId.fromChainId` for zones of Tempo chains other than mainnet and Moderato, whose chain IDs carry the source chain ID in the high 32 bits and the zone ID in the low 32 bits.

## 0.14.67

### Patch Changes

- [#677](https://github.com/wevm/ox/pull/677) [`6f3ff8c`](https://github.com/wevm/ox/commit/6f3ff8c2a1c54fd6300e885ffca1ab5a1cd29b5b) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.deserialize` and `SignatureEnvelope.fromRpc` in `ox/tempo` to split WebAuthn data into `authenticatorData` and `clientDataJSON` in time linear in its size instead of quadratic.

## 0.14.66

### Patch Changes

- [#612](https://github.com/wevm/ox/pull/612) [`8c8177b`](https://github.com/wevm/ox/commit/8c8177baa5d7082fb252a80cc55043df8f68a0f7) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to limit the total number of bytes read to 32 times the size of the data plus the repeated-read allowance, and to throw when dynamic values with overlapping data exceed it.

- [#614](https://github.com/wevm/ox/pull/614) [`c585a11`](https://github.com/wevm/ox/commit/c585a11cf24312ba46e14cd8a6e19205c9407a59) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.decodeData` and `AbiError.decode` to throw `SelectorMismatchError` when the selector in `data` does not match the item or one of its overloads.

- [#616](https://github.com/wevm/ox/pull/616) [`3f948a4`](https://github.com/wevm/ox/commit/3f948a4a28a91c3f0037c92d4b1dcd9a6713da52) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` to throw when the 32-byte slot of a fixed-size `bytesN` value is cut short, as it does for other static types.

- [#618](https://github.com/wevm/ox/pull/618) [`431e963`](https://github.com/wevm/ox/commit/431e9636920194a7d3a110da8eb6c5bb0bd60409) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.encode` to reject `bytes` and `bytesN` values with an odd number of hex digits, and `TypedData.assert` to reject such `bytesN` values, instead of encoding them with a trailing zero nibble.

- [#620](https://github.com/wevm/ox/pull/620) [`aac6419`](https://github.com/wevm/ox/commit/aac641948d2f06aed44d7672020b38dfe0f0e822) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode` to resolve overloaded events by the selector in `topics[0]` instead of always decoding with the overload picked by name.

- [#622](https://github.com/wevm/ox/pull/622) [`9876205`](https://github.com/wevm/ox/commit/98762050e65c3745282cccc5975e0c9eecf5130d) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` to reject positional arguments compared against keyed arguments, and to match an unnamed input of a partly named event by its index.

- [#625](https://github.com/wevm/ox/pull/625) [`774e807`](https://github.com/wevm/ox/commit/774e807deb94b8de7c52ad68a539e5b04d02b5d2) Thanks [@jxom](https://github.com/jxom)! - Fixed `Address.fromPublicKey` to throw `PublicKey.InvalidPrefixError` for a compressed public key instead of deriving an address from the `x` coordinate alone.

- [#627](https://github.com/wevm/ox/pull/627) [`73f4ae2`](https://github.com/wevm/ox/commit/73f4ae2779ef0d0c54ce5b8ea526de935febe09c) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromTuple` and `Authorization.fromRpc` to throw `Hex.IntegerOutOfRangeError` for a chain ID that is not a safe integer instead of returning a rounded or `NaN` chain ID.

- [#629](https://github.com/wevm/ox/pull/629) [`64fb6d8`](https://github.com/wevm/ox/commit/64fb6d862991b6638c423bc471cc2f7c5258fd81) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromTuple` to throw `Authorization.InvalidError` unless the tuple has three or six elements, and `TxEnvelopeEip7702.deserialize` to require six-element authorization tuples.

- [#631](https://github.com/wevm/ox/pull/631) [`9fd338c`](https://github.com/wevm/ox/commit/9fd338c65ee05277ab721a18f04bbd699c06c466) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.hash` for EntryPoint 0.7 in `ox/erc4337` to hash the same `initCode` as `UserOperation.toPacked`, so a `factory` without `factoryData` is included in the hash.

- [#633](https://github.com/wevm/ox/pull/633) [`be32b5b`](https://github.com/wevm/ox/commit/be32b5b7ab2775b01c786f6e2925cfaeacca37de) Thanks [@jxom](https://github.com/jxom)! - Fixed `Execute.decodeData` and `Execute.decodeBatchOfBatchesData` in `ox/erc7821` to decode only calldata in their own execution modes and throw `Execute.UnsupportedModeError` for any other mode.

- [#635](https://github.com/wevm/ox/pull/635) [`c113aa5`](https://github.com/wevm/ox/commit/c113aa5ff47ea65c03f87b31d2a7f8d9f2867eb0) Thanks [@jxom](https://github.com/jxom)! - Fixed `Keystore.encrypt` and `Keystore.decrypt` to throw `Keystore.InvalidKeySizeError` when the key is shorter than 32 bytes.

- [#637](https://github.com/wevm/ox/pull/637) [`06d1715`](https://github.com/wevm/ox/commit/06d17152595c005f3dd17831db49038b54a4c34a) Thanks [@jxom](https://github.com/jxom)! - Fixed `Secp256k1.verify` to hash the payload with sha256 when `hash: true` is used with `address`, matching the `publicKey` form.

- [#639](https://github.com/wevm/ox/pull/639) [`9814924`](https://github.com/wevm/ox/commit/981492413efa0e65fac5ef7db424668ca5bd36af) Thanks [@jxom](https://github.com/jxom)! - Fixed `Signature.assert` to reject a `yParity` that is not exactly `0` or `1`, and `Signature.toTuple` to throw on an invalid or missing `yParity` instead of encoding it by truthiness.

- [#641](https://github.com/wevm/ox/pull/641) [`69a1206`](https://github.com/wevm/ox/commit/69a12060b9afe914a55998207780a7b4788e2e0d) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` to return an empty object when a message has text that is not part of the EIP-4361 prefix or suffix, such as `Expiration Time` and `Not Before` lines that are out of order, and to parse in linear time.

- [#643](https://github.com/wevm/ox/pull/643) [`f32eabe`](https://github.com/wevm/ox/commit/f32eabe238764f378ce6e9c09060f8f220e54d24) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` to throw `InvalidMessageFieldError` when `requestId` contains a line feed or carriage return.

- [#645](https://github.com/wevm/ox/pull/645) [`a4b1476`](https://github.com/wevm/ox/commit/a4b14769c5561cd577abc6c3bfcabf419408adc2) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.assert` and `TxEnvelopeTempo.serialize` to throw for a fee payer signature whose `yParity` is not `0` or `1`, instead of encoding it as `1`.

- [#647](https://github.com/wevm/ox/pull/647) [`c574477`](https://github.com/wevm/ox/commit/c574477c4f89496356568945536fd8bf92f6e100) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.from`, `toTuple`, and `toRpc` to reject a scope with `recipients` and no `selector`.

- [#649](https://github.com/wevm/ox/pull/649) [`66db000`](https://github.com/wevm/ox/commit/66db000c4f0d78e99597841ca5fd9fbbeb34bea4) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.assert`, `deserialize`, `fromRpc`, and `toRpc` to reject a keychain signature whose inner signature is itself a keychain signature.

- [#651](https://github.com/wevm/ox/pull/651) [`bc730ad`](https://github.com/wevm/ox/commit/bc730adab4fb25c5cd7cf6b45ba3b271fecf0e09) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.assert` and `SignatureEnvelope.validate` to reject an envelope with an unsupported `type`.

- [#653](https://github.com/wevm/ox/pull/653) [`73e68f6`](https://github.com/wevm/ox/commit/73e68f6923b215372e214bd128157fed5eff7eff) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeTempo.assert` to throw `InvalidValidityBoundError` when `validBefore` or `validAfter` is not a non-negative safe integer number, instead of serializing a bigint or hex bound as unset.

- [#655](https://github.com/wevm/ox/pull/655) [`b6195cb`](https://github.com/wevm/ox/commit/b6195cb61fe35e9e5d605e63d45535ae04d54eac) Thanks [@jxom](https://github.com/jxom)! - Fixed `SignatureEnvelope.deserialize` and `SignatureEnvelope.fromRpc` to reject WebAuthn signatures larger than the 2048-byte protocol maximum.

- [#657](https://github.com/wevm/ox/pull/657) [`506d628`](https://github.com/wevm/ox/commit/506d62849306f663fd2f4bd782ab929f52ea4215) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.assert`, `TxEnvelopeEip2930.assert`, `TxEnvelopeEip1559.assert` and `TxEnvelopeTempo.assert` to throw `InvalidChainIdError` for a `chainId` that is not a positive safe integer.

- [#659](https://github.com/wevm/ox/pull/659) [`7377c88`](https://github.com/wevm/ox/commit/7377c88851b53b4d3dddae9ac9ab53ce40a1a1e4) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.deserialize` to validate unsigned transactions and to reject nested lists, a `v` above the safe integer range, and `gasPrice`, `r` or `s` values longer than 32 bytes.

- [#661](https://github.com/wevm/ox/pull/661) [`1f55fd7`](https://github.com/wevm/ox/commit/1f55fd7a125d012266b3d86fc18b75992d37be2f) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.hash` (with `presign`) and `TxEnvelopeLegacy.getSignPayload` to derive the chain ID from an EIP-155 `v` when the envelope has no `chainId`.

- [#663](https://github.com/wevm/ox/pull/663) [`61e3329`](https://github.com/wevm/ox/commit/61e33295ea0c0a7fcd2e9d7e064fb3b77537436b) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeLegacy.serialize` to throw when an envelope's `v` does not match its `chainId`, and to throw `Signature.InvalidVError` when `v` is not a valid parity for the given `chainId`.

- [#665](https://github.com/wevm/ox/pull/665) [`606e2aa`](https://github.com/wevm/ox/commit/606e2aa9e35a4fb4eeba75c2ed3f3d815d617a19) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.extractEip712DomainTypes` to include every domain field that is present, so a string `chainId` is hashed instead of left out of the derived domain.

- [#667](https://github.com/wevm/ox/pull/667) [`fa83e7a`](https://github.com/wevm/ox/commit/fa83e7a6cdd5eea038bb835103edda2a55bfc695) Thanks [@jxom](https://github.com/jxom)! - Fixed `Value.from` and `Value.format` to trim trailing zeros in time linear in the length of the fraction.

- [#669](https://github.com/wevm/ox/pull/669) [`050b220`](https://github.com/wevm/ox/commit/050b220f7c842614adfbefe6245404db8b383943) Thanks [@jxom](https://github.com/jxom)! - Fixed `Registration.verify` in `ox/webauthn` to derive `deviceType` from the backup eligibility (BE) flag and to always return `backedUp` from the backup state (BS) flag.

## 0.14.65

### Patch Changes

- [#607](https://github.com/wevm/ox/pull/607) [`d4966d7`](https://github.com/wevm/ox/commit/d4966d7fdb2fdf3b7ff83edfc9441dfaa6dafef2) Thanks [@jxom](https://github.com/jxom)! - Added `SignaturePreAuthorized` to `ox/tempo` for [TIP-1165](https://tips.sh/1165) pre-authorized access key signatures: `wrap`, `unwrap`, `from`, `assert` and `validate`.

## 0.14.64

### Patch Changes

- [#603](https://github.com/wevm/ox/pull/603) [`0f76422`](https://github.com/wevm/ox/commit/0f76422f8bd6bac17cc0de8fd210ef8f9cb69fd1) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiError.decode` to resolve overloaded errors by the selector in `data` instead of always decoding with the first matching overload.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` not matching integer arguments given as a `number` against values decoded as `bigint`, or as a `bigint` against small integers decoded as `number`.

- [#590](https://github.com/wevm/ox/pull/590) [`ed0af24`](https://github.com/wevm/ox/commit/ed0af2456fc3bdbd699976055a1916011fe42c3f) Thanks [@jxom](https://github.com/jxom)! - Fixed `Base32.toBytes` and `Base32.toHex` accepting non-canonical input (non-zero trailing bits or an impossible length) by throwing `Base32.InvalidPaddingError`.

- [#581](https://github.com/wevm/ox/pull/581) [`0dcd096`](https://github.com/wevm/ox/commit/0dcd096c96e59e6c063a91faa71ba40a6c714a54) Thanks [@jxom](https://github.com/jxom)! - Fixed `Cbor.decode` to decode a `__proto__` map key as an own property instead of replacing the prototype of the decoded object.

- [#592](https://github.com/wevm/ox/pull/592) [`867e641`](https://github.com/wevm/ox/commit/867e6419595428875203237488c169622790a83f) Thanks [@jxom](https://github.com/jxom)! - Fixed `Attribution.fromData` to return `undefined` when a codes or CBOR length field claims more bytes than precede it.

- [#585](https://github.com/wevm/ox/pull/585) [`9bc4970`](https://github.com/wevm/ox/commit/9bc49703ced19ae638e658c4e9c0bbf8ef4eb0d6) Thanks [@jxom](https://github.com/jxom)! - Fixed `Hex.toBigInt` and `Hex.toNumber` throwing on odd-length hex with `signed: true`, and `Hex.fromNumber` returning `0x0` for a negative number with `signed: true` and no `size`.

- [#597](https://github.com/wevm/ox/pull/597) [`0253792`](https://github.com/wevm/ox/commit/025379265834dbb9357913a5bedb7cb4a94cc051) Thanks [@jxom](https://github.com/jxom)! - Fixed `Rlp.toBytes` and `Rlp.toHex` to reject non-canonical encodings (a single byte below `0x80` with a length prefix, or a long-form or zero-padded length) with `Rlp.NonCanonicalError`.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `Bytes.fromHex` and `Hex.toBytes` shifting the bytes of odd-length hex values when `size` was specified.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` dropping `fetchOptions.headers` supplied as a `Headers` instance or tuple array, and sending both the default and the caller's `Content-Type` when only their casing differed.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.validateMessage` accepting a message with a nonce shorter than 8 alphanumeric characters or a version other than `1`, which EIP-4361 does not allow.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` throwing `AbiItem.AmbiguityError` for `string` and `bytes` overloads when the argument is a plain string; only hex strings and `Uint8Array` values now match `bytes`.

- [#583](https://github.com/wevm/ox/pull/583) [`e415932`](https://github.com/wevm/ox/commit/e415932fab8d236e180b9610bbf821f8efefd275) Thanks [@jxom](https://github.com/jxom)! - Fixed `Tick.fromPrice` accepting negative prices between -1 and 0 as their positive counterparts instead of throwing `Tick.PriceOutOfBoundsError`.

- [#601](https://github.com/wevm/ox/pull/601) [`354db45`](https://github.com/wevm/ox/commit/354db452bc46f586ca9111faea1c5d904f7f7ca5) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert` and `TypedData.validate` (and so `TypedData.getSignPayload` and `TypedData.serialize`) rejecting struct names that contain `:`, such as `HyperliquidTransaction:SendAsset`.

- [#579](https://github.com/wevm/ox/pull/579) [`90b00c7`](https://github.com/wevm/ox/commit/90b00c795da693767034599e490061b388b47261) Thanks [@jxom](https://github.com/jxom)! - Added a `{"type":"module"}` marker to `_types/` so declaration files resolve as ESM under TypeScript `node16` (and `nodenext` before TypeScript 5.8); CommonJS consumers on `node16` should switch to `nodenext` or `bundler` resolution.

- [#594](https://github.com/wevm/ox/pull/594) [`4208467`](https://github.com/wevm/ox/commit/4208467647164df560793dab7405c355608fd25e) Thanks [@jxom](https://github.com/jxom)! - Fixed `UserOperation.toPacked` and `UserOperation.toInitCode` to keep the padded EIP-7702 `0x7702` initCode marker expected by EntryPoint 0.8, using the delegate address only with the new `forHash` option.

- [#599](https://github.com/wevm/ox/pull/599) [`942c3a3`](https://github.com/wevm/ox/commit/942c3a364316b3e9d5020c91a29eab68fec12176) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiFunction.decodeData` returning `undefined` when a function name has a zero-input overload and the calldata targets another overload, by keeping the other overloads on items `fromAbi` resolves without `args`.

## 0.14.63

### Patch Changes

- [#575](https://github.com/wevm/ox/pull/575) [`d9d63a7`](https://github.com/wevm/ox/commit/d9d63a702d8fa819d49cbf0701951f01627b36ed) Thanks [@jxom](https://github.com/jxom)! - Added `userAddress` to `AccountOperation` transaction operations, so a configurable account acting as an access key (TIP-1111) can collect owner approvals and serialize a keychain V2 envelope for its parent.

## 0.14.62

### Patch Changes

- [#565](https://github.com/wevm/ox/pull/565) [`20457a6`](https://github.com/wevm/ox/commit/20457a61f6b768556515314e676551d02e7ba899) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.decode` and `AbiEvent.encode` for anonymous events: `decode` no longer expects a selector topic and reads every topic as an indexed input, and `encode` no longer prepends the selector.

- [#571](https://github.com/wevm/ox/pull/571) [`4a029cf`](https://github.com/wevm/ox/commit/4a029cf751863c0ecb25669ad7b79f014d54dea3) Thanks [@gakonst](https://github.com/gakonst)! - Improved validation performance in `Hex.assert`, `Value`, `TypedData`, `Siwe.isUri`, and ABI overload resolution by reusing module-level regular expressions instead of recreating them on every call.

- [#571](https://github.com/wevm/ox/pull/571) [`4a029cf`](https://github.com/wevm/ox/commit/4a029cf751863c0ecb25669ad7b79f014d54dea3) Thanks [@gakonst](https://github.com/gakonst)! - Improved `AbiItem.getSignatureHash` and `AbiItem.getSelector` performance, along with the selector lookups in `AbiItem.fromAbi`, `AbiFunction.decodeData`, `AbiEvent.decodeLog` and `AbiEvent.extractLogs`, by caching signature hashes by normalized signature in a bounded cache that `Caches.clear` resets.

## 0.14.61

### Patch Changes

- [#561](https://github.com/wevm/ox/pull/561) [`f9e8a6e`](https://github.com/wevm/ox/commit/f9e8a6e1ea057f1c597dc809266cd9ae1382f3e2) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` resolving indistinguishable overloads, such as `bytes32` and `bytes`, `uint256` and `int256`, or `uint256[]` and `uint256[2]`, to the last match. It now throws `AbiItem.AmbiguityError`, and a selector selects the overload. An overload matches only an integer in its range or fixed bytes of its size.

- [#559](https://github.com/wevm/ox/pull/559) [`4f5a87a`](https://github.com/wevm/ox/commit/4f5a87ae99e0f34e29da0e81f13bb8ac2aade921) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiParameters.decode` accepting `intN`/`uintN` words outside the declared type's range and `address` words with non-zero padding; it now throws `Hex.IntegerOutOfRangeError` or `Address.InvalidAddressError`, matching Solidity's `abi.decode`.

- [#555](https://github.com/wevm/ox/pull/555) [`c18169b`](https://github.com/wevm/ox/commit/c18169b8a7edcd774d7545ba008f6a702e87d816) Thanks [@jxom](https://github.com/jxom)! - Deprecated `KeyAuthorization` `isAdmin` and updated `account` docs for TIP-1137, which removes admin access keys at T14 while keeping their wire encoding decodable.

- [#561](https://github.com/wevm/ox/pull/561) [`f9e8a6e`](https://github.com/wevm/ox/commit/f9e8a6e1ea057f1c597dc809266cd9ae1382f3e2) Thanks [@jxom](https://github.com/jxom)! - Fixed `TxEnvelopeEip1559.assert`, `TxEnvelopeEip4844.assert`, `TxEnvelopeEip7702.assert`, and `TxEnvelopeTempo.assert` accepting a `maxPriorityFeePerGas` above a zero `maxFeePerGas`. Their `deserialize` functions now read an empty `maxFeePerGas` as zero when a tip is set, so such a transaction throws `TransactionEnvelope.TipAboveFeeCapError`. Zero fees now show in the error messages.

- [#561](https://github.com/wevm/ox/pull/561) [`f9e8a6e`](https://github.com/wevm/ox/commit/f9e8a6e1ea057f1c597dc809266cd9ae1382f3e2) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.assert` and `TypedData.validate` accepting invalid struct names, such as `uint7`, `bytes32` or `Foo.Bar`, and invalid field types, such as `uint`, `uint7`, `bytes0` or an undefined struct, including in structs referenced only as array elements. They now throw `TypedData.InvalidStructTypeError` and the new `TypedData.InvalidTypeError`. `TypedData.encodeType` now includes struct names that contain `# ox.

## 0.14.60

### Patch Changes

- [#540](https://github.com/wevm/ox/pull/540) [`1c17b2d`](https://github.com/wevm/ox/commit/1c17b2dbb1d24792c2513e1dcb61edcb32d1b3c7) Thanks [@jxom](https://github.com/jxom)! - Typed the `eth_fillTransaction` result `tx` as a `OneOf` union so common fields like `gas` are readable as optional across all envelope types.

## 0.14.59

### Patch Changes

- [#531](https://github.com/wevm/ox/pull/531) [`b1b39ac`](https://github.com/wevm/ox/commit/b1b39acb8f2999701cde58d9ad90664a19285ca4) Thanks [@jxom](https://github.com/jxom)! - Fixed `Authorization.fromRpc`, `Authorization.fromTuple`, `Authorization.toTuple`, and `Authorization.toRpc` rejecting or rewriting an EIP-7702 authorization `yParity` above 1, which made valid transactions fail to deserialize, serialize, or hash.

- [#531](https://github.com/wevm/ox/pull/531) [`b1b39ac`](https://github.com/wevm/ox/commit/b1b39acb8f2999701cde58d9ad90664a19285ca4) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.createMessage` rejecting domains with a punycode (internationalized) top-level domain, such as `example.xn--p1ai`, and accepting top-level domain labels longer than 63 characters.

- [#535](https://github.com/wevm/ox/pull/535) [`94aded3`](https://github.com/wevm/ox/commit/94aded35b65cf3275cd53d436f661ac4ab39e4f2) Thanks [@jxom](https://github.com/jxom)! - `ox/tempo`: Derived configurable account addresses from the initial config hash instead of a recovery factory (tempoxyz/tempo#8595), so `AccountConfig.getAddress` no longer takes a `factory` option.

## 0.14.58

### Patch Changes

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiEvent.assertArgs` not matching indexed `string` values, non-indexed `string` and `bytes` values, or `bytes` values in a different hex case.

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.fromAbi` overload resolution for arrays with a `0` in the element size (e.g. `uint160[]`) or the wrong fixed length, tuple objects with reordered keys, and ambiguous `address[]` overloads.

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Added an `even` option to `Hex.assert` and `Hex.validate` that rejects hex values with an odd number of hexadecimal characters.

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Fixed `AbiItem.getSignature` (and `AbiFunction.getSelector`, `AbiEvent.getSelector`) dropping the first parameter when a space directly follows an opening parenthesis.

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Fixed `RpcTransport.fromHttp` not applying `timeout` to reading the response body, or when `fetchOptions.signal` was set.

- [#527](https://github.com/wevm/ox/pull/527) [`b0588e1`](https://github.com/wevm/ox/commit/b0588e1673fc0c046265e996964ba267750e5281) Thanks [@jxom](https://github.com/jxom)! - Fixed `TypedData.extractEip712DomainTypes` (and `TypedData.encode`, `TypedData.getSignPayload`, `TypedData.hashDomain`) dropping an empty `version` from the `EIP712Domain` type.

## 0.14.57

### Patch Changes

- [#519](https://github.com/wevm/ox/pull/519) [`e9b66c2`](https://github.com/wevm/ox/commit/e9b66c28e3595fd02150f816f1ebf8971deee5d1) Thanks [@jxom](https://github.com/jxom)! - Added `AccountConfig.fromUpgrade` for deriving the version-one config an account installs when it migrates in place with `upgradeAccount` (TIP-1113).

- [#519](https://github.com/wevm/ox/pull/519) [`e9b66c2`](https://github.com/wevm/ox/commit/e9b66c28e3595fd02150f816f1ebf8971deee5d1) Thanks [@jxom](https://github.com/jxom)! - Fixed `AccountSimulation.toRpc` passing through empty and 3-byte `keyData`, which the Tempo node rejects, by shimming them into a 2-byte length hint.

- [#519](https://github.com/wevm/ox/pull/519) [`e9b66c2`](https://github.com/wevm/ox/commit/e9b66c28e3595fd02150f816f1ebf8971deee5d1) Thanks [@jxom](https://github.com/jxom)! - Renamed the Tempo configurable account hash domains from `tempo:multisig:*` to `tempo:configurable-account:*` to match Tempo main (tempoxyz/tempo#8502), which changes every `AccountConfig.getAddress`, `AccountConfig.getCommitment`, and `AccountConfig.getSignPayload` result.

- [#519](https://github.com/wevm/ox/pull/519) [`e9b66c2`](https://github.com/wevm/ox/commit/e9b66c28e3595fd02150f816f1ebf8971deee5d1) Thanks [@jxom](https://github.com/jxom)! - Renamed the configurable account RPC key type from `multisig` to `configurableAccount` and `TransactionRequest.multisigSimulation` to `configurableAccountSimulation`, and added the optional `AccountSimulation` grant `signer`, to match the Tempo node.

  ```diff
  - { keyType: 'multisig', multisigSimulation: spec }
  + { keyType: 'configurableAccount', configurableAccountSimulation: spec }
  ```

- [#519](https://github.com/wevm/ox/pull/519) [`e9b66c2`](https://github.com/wevm/ox/commit/e9b66c28e3595fd02150f816f1ebf8971deee5d1) Thanks [@jxom](https://github.com/jxom)! - Stopped requiring an `account` binding on configurable account key grants, so `KeyAuthorization` accepts every grant the Tempo node accepts, and deprecated `KeyAuthorization.MissingAccountError`, which is no longer thrown.

## 0.14.56

### Patch Changes

- [#509](https://github.com/wevm/ox/pull/509) [`3549b12`](https://github.com/wevm/ox/commit/3549b120c0c259d8ecbc3d16b3ae77f72dfbf791) Thanks [@jxom](https://github.com/jxom)! - Renamed the Tempo multisig account APIs to configurable accounts (TIP-1107), including the `account_` relay RPC namespace, raised `AccountConfig.maxThreshold` to `255` per TIP-1114, and added `AccountConfig.update` for deriving the next config after an owner update.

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

## 0.14.55

### Patch Changes

- [#510](https://github.com/wevm/ox/pull/510) [`5b2a75b`](https://github.com/wevm/ox/commit/5b2a75b08397483e3ab4a157e11e8ef70b65f9ff) Thanks [@jxom](https://github.com/jxom)! - Fixed `Transaction.toRpc` (in `ox/tempo`) dropping `nonceKey`, so serialized Tempo transactions keep their 2D nonce lane.

## 0.14.54

### Patch Changes

- [#498](https://github.com/wevm/ox/pull/498) [`6ba2bf6`](https://github.com/wevm/ox/commit/6ba2bf6b04533624c47c059ee1ea6fc4d84f2a03) Thanks [@decofe](https://github.com/decofe)! - Added the TIP-1006 `burnAt` role (`BURN_AT_ROLE`) to `TokenRole`.

- [#507](https://github.com/wevm/ox/pull/507) [`c0c5bd2`](https://github.com/wevm/ox/commit/c0c5bd2cd4052ca35b0a80be47e218ee88d3908e) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization` encoding to keep absent `limits` (unlimited) distinct from an empty `limits` list (deny-all), matching the Tempo node.

## 0.14.53

### Patch Changes

- [#494](https://github.com/wevm/ox/pull/494) [`5c4e554`](https://github.com/wevm/ox/commit/5c4e554c2a3501b2a3d69d168d0f1eac8091821a) Thanks [@jxom](https://github.com/jxom)! - Added optional `nonceKeys` to `eth_getTransactionCount` requests.

  ```ts
  const nonce = await provider.request({
    method: "eth_getTransactionCount",
    params: [address, "pending", ["0x1", "0x2"]],
  });
  ```

## 0.14.52

### Patch Changes

- [#490](https://github.com/wevm/ox/pull/490) [`e5056e3`](https://github.com/wevm/ox/commit/e5056e3dd9cb6f3ad15fdebda67a21690b0a4d7d) Thanks [@jxom](https://github.com/jxom)! - Added EIP-8250 keyed frame nonces with shared `nonce` sequences while preserving the original EIP-8141 encoding when `nonceKeys` is omitted.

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

## 0.14.51

### Patch Changes

- [#483](https://github.com/wevm/ox/pull/483) [`e5ea673`](https://github.com/wevm/ox/commit/e5ea673343da08f36b141442b1cbc6dbe77a3e1e) Thanks [@jxom](https://github.com/jxom)! - Fixed empty protocol signature placeholders in frame signature validation, encoding, and transaction signing payloads.

## 0.14.50

### Patch Changes

- [#478](https://github.com/wevm/ox/pull/478) [`17b4308`](https://github.com/wevm/ox/commit/17b43085d8cd3d5796f35399200214b75116cb9f) Thanks [@jxom](https://github.com/jxom)! - Fixed `Siwe.parseMessage` losing or truncating resources when `Resources:` appeared in another message field or resource.

## 0.14.49

### Patch Changes

- [#475](https://github.com/wevm/ox/pull/475) [`e0999aa`](https://github.com/wevm/ox/commit/e0999aae66462078429717db8aa54c7348bc489b) Thanks [@jxom](https://github.com/jxom)! - Aligned frame RPC quantities, signature placeholders, and receipt gas totals with the execution API definitions.

- [#472](https://github.com/wevm/ox/pull/472) [`1e2fb85`](https://github.com/wevm/ox/commit/1e2fb856dd61d9ff2f5953296296aef9578e6f2a) Thanks [@jxom](https://github.com/jxom)! - Added hex signature support for secp256k1 and P256 frame signature entries.

  ```ts
  import { FrameSignature, Signature } from "ox";

  declare const signature: Signature.Signature;

  FrameSignature.from({
    scheme: "secp256k1",
    signature: Signature.toHex(signature),
  });
  ```

## 0.14.48

### Patch Changes

- [`42381cf`](https://github.com/wevm/ox/commit/42381cfee704c87c406796317266e122fe202115) Thanks [@jxom](https://github.com/jxom)! - Renamed `Frame.gas` to `Frame.executionGas`.

  ```ts
  import { Frame } from "ox";

  Frame.from({ executionGas: 50_000n, stateGas: 1_000n });
  ```

## 0.14.47

### Patch Changes

- [#463](https://github.com/wevm/ox/pull/463) [`3416b65`](https://github.com/wevm/ox/commit/3416b65601ce4de44f2dc0a48c48c203d26f0768) Thanks [@jxom](https://github.com/jxom)! - Renamed the decoded frame destination from `target` to `to`.

  ```ts
  Frame.from({ to: recipient });
  ```

## 0.14.46

### Patch Changes

- [#460](https://github.com/wevm/ox/pull/460) [`4c9ef11`](https://github.com/wevm/ox/commit/4c9ef11a69e5b5780dee963ea2005e2bb17c44d2) Thanks [@jxom](https://github.com/jxom)! - Added Frame Transactions

## 0.14.45

### Patch Changes

- [#450](https://github.com/wevm/ox/pull/450) [`a1b636c`](https://github.com/wevm/ox/commit/a1b636c629b9503cfc3e2f3d602e5593868f0e58) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig accounts to versioned configurations, factory-derived addresses, primitive approvals, and configurable-account delegation.

## 0.14.44

### Patch Changes

- [#430](https://github.com/wevm/ox/pull/430) [`1c78a92`](https://github.com/wevm/ox/commit/1c78a9228392544cf8fabbfe2d5e46f252bb0679) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig account derivation to use the canonical CREATE2 recovery address.

## 0.14.43

### Patch Changes

- [#427](https://github.com/wevm/ox/pull/427) [`7cc9524`](https://github.com/wevm/ox/commit/7cc952451549861398e1b9fd686f3dfba3389063) Thanks [@jxom](https://github.com/jxom)! - Aligned Tempo multisig simulation requests and RPC signatures with T12's encoded wire formats.

## 0.14.42

### Patch Changes

- [#424](https://github.com/wevm/ox/pull/424) [`c26d366`](https://github.com/wevm/ox/commit/c26d3660691d452931b8eb06b938d37cbb738a35) Thanks [@jxom](https://github.com/jxom)! - Added `MultisigOperation.serializeKeyAuthorization` for attaching selected owner approvals to a key authorization.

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

- [#421](https://github.com/wevm/ox/pull/421) [`50bf1fe`](https://github.com/wevm/ox/commit/50bf1fe7b444249cb6c5839dd894aa4828aa1638) Thanks [@jxom](https://github.com/jxom)! - Added multisig configuration lookup to the Tempo RPC schema.

## 0.14.41

### Patch Changes

- [#417](https://github.com/wevm/ox/pull/417) [`1335956`](https://github.com/wevm/ox/commit/1335956957d7ada0af3d0b19c558caa54c6956f6) Thanks [@jxom](https://github.com/jxom)! - Migrated multisig operations to configuration witnesses.

## 0.14.40

### Patch Changes

- [#415](https://github.com/wevm/ox/pull/415) [`e4ce887`](https://github.com/wevm/ox/commit/e4ce8877bb73349a057024238a2dd6beff26e2c1) Thanks [@jxom](https://github.com/jxom)! - Updated Tempo multisig configuration witnesses, simulation requests, RPC conversion, approval limits, key-data hints, and version validation for TIP-1061.

## 0.14.39

### Patch Changes

- [#412](https://github.com/wevm/ox/pull/412) [`200d9a7`](https://github.com/wevm/ox/commit/200d9a7832b676880d296b5b03fe1dde548b9f37) Thanks [@jxom](https://github.com/jxom)! - Changed native multisig configuration and signature APIs to require complete TIP-1061 witnesses with a `version`.

  ```ts
  const config = MultisigConfig.from({
    owners,
    threshold: 2,
    version: 1,
  });
  ```

## 0.14.38

### Patch Changes

- [#409](https://github.com/wevm/ox/pull/409) [`8f25490`](https://github.com/wevm/ox/commit/8f254906699e008e3d70ca172f27afda1a8e269a) Thanks [@jxom](https://github.com/jxom)! - Added multisig operation hashing, approval selection, and transaction serialization helpers.

  ```ts
  import { MultisigOperation } from "ox/tempo";

  const selection = await MultisigOperation.selectApprovals(options);
  const transaction = MultisigOperation.serializeTransaction(operation, {
    approvals: selection.selectedApprovals,
  });
  ```

## 0.14.37

### Patch Changes

- [#404](https://github.com/wevm/ox/pull/404) [`2398cf2`](https://github.com/wevm/ox/commit/2398cf2832363dcf240ed3ed32df47940d8bf276) Thanks [@jxom](https://github.com/jxom)! - Added `MultisigOperation` types, validation, and JSON-RPC conversion utilities.

## 0.14.36

### Patch Changes

- [#402](https://github.com/wevm/ox/pull/402) [`8675963`](https://github.com/wevm/ox/commit/86759630ac8541dbc9b886bde08e8db8b1e14b3d) Thanks [@jxom](https://github.com/jxom)! - Reduced CommonJS bundles that import `P256` or `Secp256k1`.

## 0.14.35

### Patch Changes

- [#396](https://github.com/wevm/ox/pull/396) [`f2d4427`](https://github.com/wevm/ox/commit/f2d4427b68b8d6b193315891f6fc0aec23aa4ee2) Thanks [@jxom](https://github.com/jxom)! - Added seed and mnemonic derivation for P256, Secp256k1, Ed25519, and AES-GCM keys.

- [#401](https://github.com/wevm/ox/pull/401) [`efc1d67`](https://github.com/wevm/ox/commit/efc1d6710518c9c26c65d1928f3d8bde944c09f1) Thanks [@jxom](https://github.com/jxom)! - Aligned configurable account owner and threshold validation with TIP-1061.

## 0.14.34

### Patch Changes

- [#391](https://github.com/wevm/ox/pull/391) [`b949452`](https://github.com/wevm/ox/commit/b949452c4e7edc13b975cdb8476ba22567280528) Thanks [@jxom](https://github.com/jxom)! - Updated native multisig signing for configuration versions, access-key authorization, current protocol limits, and the `initialConfig` naming.

  ```ts
  import { MultisigConfig } from "ox/tempo";

  const digest = MultisigConfig.getSignPayload({ initialConfig, payload });
  ```

## 0.14.33

### Patch Changes

- [#315](https://github.com/wevm/ox/pull/315) [`2298f7b`](https://github.com/wevm/ox/commit/2298f7b2181bda4954291a0e9e9e3a10c3cb089a) Thanks [@jxom](https://github.com/jxom)! - Corrected Zone chain ID conversion for Presto and Moderato source chains.

  ```ts
  import { ZoneId } from "ox/tempo";

  ZoneId.toChainId(1, 42_431);
  ```

## 0.14.32

### Patch Changes

- [#310](https://github.com/wevm/ox/pull/310) [`d882d95`](https://github.com/wevm/ox/commit/d882d95788b06669427ced3a44484a32221617c7) Thanks [@jxom](https://github.com/jxom)! - Added `EarnShares` to `ox/tempo`: raw EarnToken/venue-share conversions at the vault anchor rate, the dilution-correct fee-share formula, and a `minimumOutput` slippage floor.

  ```ts
  import { EarnShares } from "ox/tempo";

  const tokens = EarnShares.toTokens({ engineShares: 3n, supply: 2n }, 7n);
  const minimumShares = EarnShares.minimumOutput(1_000_000n, 50n);
  ```

## 0.14.31

### Patch Changes

- [#306](https://github.com/wevm/ox/pull/306) [`e13c054`](https://github.com/wevm/ox/commit/e13c054ecd0adf319e2b306400e1564c67051e5a) Thanks [@jxom](https://github.com/jxom)! - `viem/tempo`: Updated multisig implementation.

- [#286](https://github.com/wevm/ox/pull/286) [`56f299f`](https://github.com/wevm/ox/commit/56f299f6c046aea41b55e64f7993b831a206c47c) Thanks [@jxom](https://github.com/jxom)! - Added `eth_getRawTransactionByHash` to `RpcSchema.Eth`.

- [#291](https://github.com/wevm/ox/pull/291) [`5ebb88d`](https://github.com/wevm/ox/commit/5ebb88dfc6139573844d9c6b97eed8c463ee1d3a) Thanks [@jxom](https://github.com/jxom)! - Fixed `KeyAuthorization.fromRpc` return type mismatch under TypeScript configs without `exactOptionalPropertyTypes`.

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
