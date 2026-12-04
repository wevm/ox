# Lean proofs

Machine-checked models of Ox's pure modules, written against the standards
(Yellow Paper, EIPs, execution-specs, the Solidity ABI spec, FIPS 202, RFC 4648)
rather than against Ox's code. Each area has three parts:

1. **Spec**: an executable transcription of the standard, citing its section.
2. **Ox model**: a transcription of what Ox's code does, wherever Ox uses its
   own algorithm (a different canonicality check, a lane-wise Keccak, a
   branch-free hex decoder…).
3. **Proofs** that the model agrees with the spec, or exactly where and why
   it does not.

The models are tied to the TypeScript by vectors: `lake exe vectors` evaluates
the Lean models and writes `test/vectors/lean/*.json`, and the
`*.lean.vectors.test.ts` suites check Ox against every vector, including
inputs that must be rejected. CI rebuilds the vectors and fails if the
committed files differ from what the models compute.

```sh
pnpm proofs:lean      # lake build && lake env lean Audit.lean && lake exe vectors
```

## Install

Lean is installed with [elan](https://github.com/leanprover/elan) under `$HOME`.
`lean-toolchain` pins the compiler (Lean 4.36.0), and `lake-manifest.json` pins
the one dependency, [`plausible`](https://github.com/leanprover-community/plausible)
(property testing). There is no Mathlib.

```sh
curl -sSfL https://raw.githubusercontent.com/leanprover/elan/v4.5.0/elan-init.sh | sh -s -- -y --default-toolchain none
source ~/.elan/env
cd proofs/lean && lake build   # elan downloads the pinned toolchain on first use
```

A cold build takes a few minutes. `OxProofs.Keccak.Kat` checks the full
Keccak-f[1600] permutation in the kernel and peaks at about 3.2 GB, so a cold
parallel build needs more than 8 GB of RAM; CI runners have 16 GB. On a smaller
machine, build the heavy module first (`lake build OxProofs.Keccak.Kat`), then
the rest.

## Trusted base

- **The Lean 4 kernel.** Every theorem is kernel-checked. `Audit.lean` fails
  the build unless each theorem under `OxProofs` depends only on `propext`,
  `Classical.choice` and `Quot.sound`. That rules out `sorry`, `native_decide`
  and user axioms.
- **`bv_decide`'s LRAT checker.** Seven fixed-width theorems are proved by
  `bv_decide`, which adds one `<theorem>._native.bv_decide` axiom per theorem.
  The audit allows only that theorem's own axiom, and lists the seven by name:
  - `Base64.oxEncode_group`, `oxEncode_tail1`, `oxEncode_tail2`, `oxDecode_group`
  - `Keccak.Noble.rotl_split`, `chi_split`, `xor_split`
- **The Lean compiler**, for `lake exe vectors`. The vectors are an extra link
  to the TypeScript; no theorem relies on them.
- **The spec transcriptions.** Each one is checked against independent data:
  - the XKCP Keccak reference values, checked in the kernel;
  - the EIP-712 `Mail` example and the ABI spec's worked examples;
  - ethereum/tests `RLPTests` and `TransactionTests`;
  - 2,000,000 differential inputs against execution-specs `ethereum_rlp`.

## Properties

The theorem names below are relative to `OxProofs.`.

### RLP: `OxProofs/Rlp/`

**Sources:**
- Yellow Paper, Appendix B (equations 190–196);
- `ethereum/execution-specs` `ethereum_rlp/rlp.py`: `encode`, `decode_to_bytes`, `decode_to_sequence`.

**Ox code:** `src/core/Rlp.ts`:
- `to`, `decodeRlpCursor`, `readLength`, `readList` (byte input);
- `toHex`/`decodeHex` (hex input) is a second implementation, which the same vectors check.

| Theorem | Property |
| --- | --- |
| `Rlp.decode_encode` | The spec decoder inverts the encoder on the Yellow Paper domain (payloads < 2^64 bytes). |
| `Rlp.encode_decode` | Every input the decoder accepts is exactly the encoding of what it decodes to, so only canonical encodings are accepted. |
| `Rlp.encoding_unique`, `Rlp.encode_injective` | No item has two accepted encodings. |
| `Rlp.decode_cost` | Payload bytes (at least one per leaf) plus list nodes ≤ input length, so hostile input cannot over-allocate. |
| `Rlp.decode_nil` | The empty input is not an encoding. |
| `Rlp.oxDecode_iff` | Ox's decoder accepts exactly what the spec accepts, apart from three stated differences (see the gaps below). Ox's checks differ from the spec's: a threshold check for minimal length bytes instead of a leading-zero check, and items read from the whole cursor and then compared with the declared list length. |
| `Rlp.oxDecode_unique`, `oxDecode_cost`, `oxDecode_encode` | The same canonicality, cost bound and round trip, for Ox. |
| `Rlp.fromBE_toBE`, `toBE_fromBE`, `toBE_headD`, `length_toBE_le` | Minimal big-endian integers round-trip and never start with a zero byte. |

**Abstraction gaps:**
- Ox decodes the empty input to `0x`; the spec rejects it. `Rlp.test.ts` asserts this, so it is deliberate.
- Ox rejects payloads of 2^32 bytes or more, because it reads at most 4 length bytes.
- Ox rejects nesting deeper than 1024.
- Decoding of hex strings (`Bytes.fromHex`) is outside the model.
- The encoder is not modelled separately; the vectors check `fromHex`, `from(…, 'Bytes')` and `encodeTo` against the spec encoding.

### Transactions: `OxProofs/Tx/`

**Sources:**
- EIP-155, EIP-2718, EIP-2930, EIP-1559, EIP-4844 (the EIP-7594 network form), EIP-7702, EIP-2;
- `ethereum/execution-specs` `osaka/transactions.py` @ `b6c78524`.

**Ox code:**
- `src/core/TxEnvelope{Legacy,Eip2930,Eip1559,Eip4844,Eip7702}.ts`;
- `src/core/internal/tx.ts`;
- `Authorization.ts` (`toTuple`, `getSignPayload`).

| Theorem | Property |
| --- | --- |
| `Tx.decode_encode`, `Tx.encode_injective`, `decode_encode_tx`, `encode_tx_injective` | Deserializing inverts serializing for all five types, building on `Rlp.decode_encode`. |
| `Tx.typed_encode_head`, `legacy_encode_head`, `encode_list_head`, `encode_eip1559`, `encode_eip7702` | EIP-2718 envelope structure and field order. |
| `Tx.readUint_eq_toBE`, `readUint_leading_zero`, `readU256_too_long` | Integer fields are canonical: no leading zero, and at most 32 bytes (8 for `uint64`). |
| `Tx.signingPreimage_v155`, `signingPreimage_pre155` | Signing payloads: 9 fields with `chainId, 0, 0` under EIP-155, otherwise 6 fields; typed payloads are `type ‖ rlp(fields without signature)`. |
| `Tx.v155_chainId`, `v155_yParity`, `v155_injective`, `v155_ne_pre155`, `legacyChainId_v155` | `v = 2·chainId + 35 + yParity` recovers both values uniquely and never collides with 27 or 28. |
| `Tx.signingPreimage155_injective`, `eip1559/2930/7702_signingPreimage_injective`, `signingPreimage_type_disjoint`, `legacy155_replay_protection`, `eip1559_replay_protection` | Replay protection: a signing payload for one chain or type is never the payload for another. |
| `Tx.authorization_signingPreimage_injective`, `oxAuthorization_signingPreimage` | EIP-7702 authorization payload `0x05 ‖ rlp([chainId, address, nonce])`, which Ox computes. |
| `Tx.normalizeS_low`, `validRS_iff`, `validRS_malleable` | EIP-2: normalization gives `s ≤ n/2`; validity is exactly `1 ≤ r < n` and `1 ≤ s ≤ n/2`. |
| `Tx.oxQuantity_eq_toBE`, `oxReadInt_eq_readUint`, `oxLegacyV_roundtrip`, `oxLegacyDecodeV_sound`, `oxLegacyDecodeV_complete` | Ox's integer writer, its integer reader (after the fix below), and its legacy `v` handling match the spec. |

**Abstraction gaps:**
- Keccak, secp256k1 recovery and KZG are not modelled; the tests hash the Lean preimages with Ox's keccak.
- Remaining deviations, listed in the tx vectors:
  - Ox reads an empty string as an empty list.
  - Ox rejects a typed `chainId` of 0 or ≥ 2^53.
  - Ox does not check blob sizes.

### Signatures: `OxProofs/Signature.lean`

**Ox code:** `src/core/Signature.ts`.

| Theorem | Property |
| --- | --- |
| `Signature.oxFromHex_toHex`, `oxFromRecovered_toRecovered`, `oxCompact_roundtrip` | Serialize and parse invert each other, for 65-byte, recovered and 64-byte forms. |
| `Signature.oxCompact_ne_eip2098` | Ox's 64-byte form is `r ‖ s`, not EIP-2098 (Ox does not claim EIP-2098). |
| `Signature.oxVToYParity_yParityToV`, `oxToTuple_eq_items` | The `v`/`yParity` conversions and the tuple form are consistent. |
| `Signature.oxAssert_weaker`, `oxAssert_accepts_invalid`, `oxAssert_rejects_yParity` | `Signature.assert` checks less than EIP-2 does: it accepts `r = 0`, `s = 0`, `r ≥ n` and high `s`. This is documented, not changed. |

### Keccak: `OxProofs/Keccak/`

**Source:** FIPS 202, §3.1–3.2 (θ, ρ, π, χ, ι, Algorithms 1–7), §4–5.2 (sponge, `pad10*1`, `KECCAK[c]`), Appendix B.1. Ethereum's Keccak-256 uses the `0x01` domain byte.

**Ox code:**
- `@noble/hashes` `sha3.js`, the default engine;
- `wasm/src/keccak_f1600.h`, the WASM engine.

| Theorem | Property |
| --- | --- |
| `Keccak.Lanes.keccakF_spec`, `round_spec`, `theta_spec`, `rho_spec`, `pi_spec`, `chi_spec`, `iota_spec` | The lane-wise UInt64 permutation (the WASM engine's structure) equals the bit-level FIPS 202 transcription for every state, all 24 rounds. |
| `Keccak.Lanes.rcTable_spec`, `rhoTable_spec` | The hard-coded round constants and rotation offsets equal the values derived from FIPS's `rc` LFSR and Algorithm 2. |
| `Keccak.Noble.nobleTables_eq`, `nobleIota_eq_rcTable`, `rhoPiN_eq`, `rotl_split`, `chi_split`, `xor_split` | noble's compressed-LFSR tables and fused ρ-π chain are correct, and its 32-bit half-lane operations equal the 64-bit lane operations. |
| `Keccak.Kat.keccakF_zero_xkcp`, `keccakF_xkcp_twice`, `spec_zero_xkcp` | The XKCP intermediate values (`test/vectors/hashes/KeccakF-1600-IntermediateValues.txt`), checked in the kernel. |

**Abstraction gaps:**
- noble's full 32-bit loop assembly is not proved; only its per-lane operations, tables and chain are.
- The byte-level sponge is cross-checked against the spec on 44 messages, not proved equal to it.
- The vectors run every engine path, around the 136-byte rate boundary.

### Primitives: `OxProofs/Primitives/`

**Sources:**
- RFC 4648 (§3.2, §3.5, §4, §5, §8);
- Bitcoin `base58.cpp`;
- two's complement;
- exact decimal fixed point.

**Ox code:** `Hex.ts`, `Bytes.ts`, `internal/codec/hex.ts`, `Base64.ts`, `Base58.ts`, `Value.ts`.

| Theorem | Property |
| --- | --- |
| `Primitives.Hex.decode_encode`, `nibbleTable_spec`, `oxDecode_eq` | Ox's branch-free hex decoder (its sentinel table and `invalid & 0x80` check) accepts exactly the valid hex the spec accepts, and returns the spec's bytes. |
| `Primitives.Hex.toSigned_fromSigned`, `fromSigned_toSigned`, `unsigned_roundtrip`, `fromBE_toBE` | Two's complement and unsigned round trips within the width bounds. |
| `Primitives.Base64.decode_encode`, `oxEncode_group`, `oxDecode_group`, `oxEncode_tail1`, `oxEncode_tail2` | RFC 4648 round trip (standard and URL-safe, padded or not); Ox's shift-and-mask arithmetic equals the spec's 6-bit groups. |
| `Primitives.Base58.decode_encode`, `digits_ofDigits`, `ofDigits_digits` | Base58 round trip, including leading `1`s and the bignum conversion. |
| `Primitives.Value.oxFrom_eq_spec`, `from_format` | Ox rounds excess digits half away from zero, and `from (format v d) d = v`. |

**Abstraction gaps:**
- That Ox's full Base64 decoder agrees with the strict one is checked with `plausible` only, not proved.
- Value's string parsing works on digit lists in the model.
- Ox's Base58 chunk-by-9 arithmetic is covered by vectors only.

### ABI: `OxProofs/Abi/`

**Source:** Solidity "Contract ABI Specification": the formal encoding `enc`, head/tail, packed mode, indexed event topics.

**Ox code:**
- `src/core/internal/abiParameters.ts`;
- `AbiParameters.encode/decode/encodePacked`;
- `AbiEvent`/`AbiFunction`/`AbiError` selectors and topics.

| Theorem | Property |
| --- | --- |
| `Abi.decode_encode`, `dec_enc`, `decList_enc` | Decoding inverts encoding for the full type language (`uint<M>`, `int<M>`, `address`, `bool`, `bytes<M>`, `bytes`, `string`, `T[k]`, `T[]`, tuples), wherever the encoding sits in a larger input. |
| `Abi.enc_length_static`, `word_length`, `enc_length_mod32` | A static type occupies exactly `headSize` bytes; every word is 32 bytes. |
| `Abi.toSigned_word`, `enc_int_signExtend` | `int<M>` is sign-extended to the word. |
| `Abi.decode_sound`, `decodeParameter_sound` | Whenever Ox's decoder returns a value, the spec decoder returns the same value. |
| `Abi.decodeParameter_bnd`, `decode_bsize` | For any input, including hostile offsets and lengths, every read stays in range and the decoded payload is at most `2·len + 262144` bytes. |
| `Abi.decode_rejects_dirty` | Ox rejects dirty padding in `address`, `uint<M>`, `bool` and `bytesN`, and `int<M>` that is not sign-extended. |
| `Abi.decode_not_canonical`, `packed_not_injective` | Stated non-properties: ABI decoding is not canonical, and packed mode collides (`"a","bc"` and `"ab","c"`). |
| `Abi.Examples.*` | The spec's worked examples, checked in the kernel. |

**Abstraction gaps:**
- Keccak is a parameter in topics and selectors.
- The number of list nodes per input byte is not bounded.
- Ox's completeness on canonical encodings is covered by vectors only.
- Ox's `encodePacked` does not pad `string[]`/`bytes[]` elements; this is a documented deviation.

### EIP-712: `OxProofs/TypedData.lean`

**Ox code:** `src/core/TypedData.ts` (`encodeType`, `findTypeDependencies`).

| Theorem | Property |
| --- | --- |
| `TypedData.fd_spec` | Ox's depth-first search collects exactly the struct types reachable from the primary type, each once. |
| `TypedData.oxEncodeType_spec`, `eq_of_sorted_mem` | `encodeType` is the primary type followed by the referenced types in strictly increasing order, and that determines it uniquely. |

**Abstraction gaps:**
- `encodeData`, `hashStruct`, the domain separator and the `0x1901` digest are emitted as symbolic keccak trees and evaluated in vitest; the EIP's `Mail` example matches.

### ERC-6492 and ERC-8010: `OxProofs/Erc6492.lean`, `OxProofs/Erc8010.lean`

**Ox code:** `src/erc6492/SignatureErc6492.ts`, `src/erc8010/SignatureErc8010.ts`.

| Theorem | Property |
| --- | --- |
| `Erc6492.validate_iff`, `Erc8010.validate_iff` | `validate` is true exactly when the input ends in the magic suffix. |
| `Erc6492.unwrap_wrap`, `Erc8010.unwrap_wrap`, `Erc8010.parse_wrap` | Unwrapping inverts wrapping. |
| `Erc6492.unwrapOx_sound`, `Erc8010.unwrapOx_sound` | Whenever Ox unwraps, the spec decoder reads the same parts. |
| `Erc8010.context_differs` | Ox's context encoding differs from the draft ERC's literal text, which is itself inconsistent. |

**Universal validator bytecode:**
- It matches the repo's `DeploylessVerifySig` byte for byte (solc 0.8.26, 200 runs, `paris`, no metadata).
- It is not the ERC's reference `ValidateSigOffchain`. The shipped contract decodes the whole signature, adds a zero-address `ecrecover` check, and drops the try-prepare path.

### leanSPHINCS: `OxProofs/LeanSphincs/`

**Source:** sphincs.art's Lean library (<https://github.com/TomWambsgans/sphincs.art> at `8fdce4c`, `formal/sphincs/FORS/Scheme.lean`), which defines leanSPHINCS as programs over a random oracle and proves 127-bit SUF-CMA security in the random-oracle model for 59 configurations.

**Ox code:** `src/core/LeanSphincs.ts`, `src/core/internal/leanSphincs.ts`.

Upstream's library builds on Mathlib and VCVio, so it cannot be imported here. Unlike the other areas, the spec here is already Lean, so `Scheme.lean` transcribes it rather than a prose standard. It copies `Concrete` (the verifier) and `Seeded` (key generation and signing) definition for definition, under the same names, with four mechanical changes: a `HashQuery` class instead of VCVio's `HasQuery`, `finSum` instead of Mathlib's `∑`, core lemmas and `omega` instead of `ring` in index bounds, and `abbrev` bit widths. `Layout.lean` adds the byte layout that upstream specifies in prose and in its Rust crate: the 32-byte public key, the signature serialization, and the Rust crate's `configured_seed`, which binds a seed to its configuration.

| Theorem | Property |
| --- | --- |
| `LeanSphincs.signature_size` | Every signature serializes to `signatureSize` bytes (upstream `Layout.signature_size`). |
| `LeanSphincs.deserializeSignature_isSome`, `verifyBytes_length` | The reader accepts exactly the inputs of that length, so a signature of another length never verifies. |
| `LeanSphincs.sum_layerHeight` | The layer heights add up to the tree height. |
| `LeanSphincs.seedHashInput_length`, `randomizerHashInput_length`, `messageDigestInput_length`, `tweakableHashInput_length`, `keygenHashInput_length` | The hash inputs of each role have fixed lengths (44, 93, 48 + payload, 84 and 80 bytes), so the inputs without an address never collide with a tweakable input. |

**Vectors** (`lean-sphincs.json`):
- the 59 configurations, with their limits, layer heights and signature sizes;
- four keys signed in full (signer pruned `2^24` and `2^26` with kept height 8, signer layered `2^24`, compact layered `2^24`), each with 22 tampered cases (a bit flipped in each signature region, another payload or public key, one byte short or long) and the model's verdicts;
- the model's verdict on each of the 90 signatures of sphincs.art's EVM tests (`test/vectors/lean-sphincs`), which matches the verdict those tests expect;
- the generator also checks each key generation's hash count against upstream's formula `c · 2^k + 2 (t − k) + 1`.

**Cross-checks** (run once while porting, not in CI):
- Upstream's own definitions, unchanged apart from the same `@[csimp]` lemma (below), built with Mathlib and run with this project's Keccak-256, compute the same public keys and signatures for all four signed keys, and the same verdicts on all 90 EVM signatures and all 88 tampered cases.
- The transcription and the TypeScript match the Rust crate's `SignerP24` and `SignerU24` vectors byte for byte.

**Abstraction gaps:**
- The security theorems are not transcribed: they are statements about the random oracle, not about the functions Ox computes.
- The equality with upstream's definitions is checked by running both, not proved.
- `Scheme.lean` adds one `@[csimp]` lemma, `finCases_eq_fast`, which makes the compiled `Fin.cases` run in constant time (core's goes through `Fin.induction` and is exponential when nested). The lemma is kernel-checked; it changes only what `lake exe vectors` runs.

## Evidence that does not rely on the models

| Check | Command or suite | Result |
| --- | --- | --- |
| ethereum/tests `RLPTests` v17.2 | `src/core/_test/Rlp.vectors.test.ts` | all 28 valid and 26 invalid cases pass |
| ethereum/tests `TransactionTests` v17.2 (Prague) | `src/core/_test/TxEnvelope.vectors.test.ts` | details below the table |
| XKCP Keccak-f[1600] and OpenSSL Keccak-256 known answers | `Hash.vectors.test.ts`, `Keccak.Kat` | pass, with the XKCP values also checked in the kernel |
| Differential RLP fuzzing | `pnpm proofs:differential 2000000 2026` | details below the table |
| Bugs Ox previously fixed | `node --import tsx scripts/differential/history.ts <module>` and the per-area vector suites | details below the table |
| Mutation testing | `pnpm proofs:mutation` (Stryker, command runner, conformance suites only) | details below the table |

**TransactionTests:**
- All 49 valid fixtures deserialize, re-serialize byte for byte, hash to the expected hash, and recover the expected sender.
- Of the 104 invalid fixtures that break an encoding or signature rule, 102 are rejected.
- The other 2 are high-`s` signatures: `recoverAddress` does not apply EIP-2; `Secp256k1.verify` does.
- The 57 fixtures that break state-transition rules are not asserted.

**Differential RLP fuzzing:** 2,000,000 seeded inputs compared Ox with execution-specs `ethereum_rlp` 0.1.7:
- decoding disagreed 0 times;
- encoding the 800,927 generated items disagreed 0 times.

The other libraries differ from both Ox and the reference:
- ethers accepts non-canonical encodings, e.g. `0x8118`: 825 disagreements.
- viem accepts trailing bytes: 540,378 disagreements.

**Bugs Ox previously fixed:**
- RLP:
  - the tree before #596 fails the 244 non-canonical vectors;
  - `ox@0.14.33` fails 1,666 vectors (trailing bytes, depth limit, non-canonical);
  - the current code fails none.
- ABI: #301, #558, #611, #615 and #729 are reproduced.
- Transactions: #435, #626, #638, #656, #658 and #660 are reproduced.
- Primitives: the Hex signed odd-length fix, the Base64 rewrite, Base58 leading zeros and Value float rounding are reproduced against `ox@0.14.33`.

### Mutation score

`pnpm proofs:mutation` runs Stryker on `src/core/Rlp.ts` against only the
conformance suites (`Rlp.vectors.test.ts` and `Rlp.lean.vectors.test.ts`), so
the score measures what the standards-derived vectors pin down by themselves,
without the hand-written unit tests.

| Scope | Mutants | Killed or timed out | Score |
| --- | --- | --- | --- |
| All of `Rlp.ts` | 749 | 544 | 72.6% |
| Decoder (`to`, `toHex`, `decodeRlpCursor`, `readLength`, `readList`, `decodeHex*`) | 248 | 192 | 77.4% |
| Decoder, without the 30 mutants that only change error text | 218 | 192 | 88.1% |

The first run scored 51.0%. Its survivors showed that the vectors never
exercised:
- the streaming encoder `encodeTo`;
- the hex-leaf byte writer;
- three-byte lengths.

The suite now checks all three.

Most remaining decoder survivors change only which error is thrown for an
input that is rejected either way, or need a valid payload of at least 16 MiB
(a four-byte length) to tell apart. The remaining encoder survivors are in
input validation for malformed hex leaves (`validateHexLeaf`,
`findInvalidLeaf`, `invalidNibble`), which the conformance vectors do not
cover; the unit tests in `Rlp.test.ts` do.

## Changing a modelled module

See "Proof Conventions" in `AGENTS.md`. Update the model in the same change,
run `pnpm proofs:lean`, and commit the regenerated vectors. CI runs the same
steps and fails if `test/vectors/lean` differs.
