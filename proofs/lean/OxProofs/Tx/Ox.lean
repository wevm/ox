import OxProofs.Tx.Proofs

/-!
# What Ox's envelope code does, against the spec

Models of the algorithms Ox uses where they differ in shape from the spec, and
proofs that they agree with it (or exactly where they do not).

* Integer fields are written by `Tx.quantityToHex` (`src/core/internal/tx.ts`),
  which is `value.toString(16)` (`Hex.fromNumber`, `src/core/Hex.ts`), a
  minimal string of hex digits, then turned into bytes by the RLP leaf writer,
  which left-pads an odd number of digits with one `0` nibble
  (`writeHexLeaf`, `src/core/Rlp.ts`). Signature `r` and `s` are written as
  `Hex.trimLeft` of their 32-byte form (`Signature.toTuple`,
  `TxEnvelopeLegacy.serialize`). `oxQuantity_eq_toBE` and
  `trimLeft_padded` prove both produce `BE(n)`.
* Integer fields are read by `bytesToBigInt` (`src/core/internal/tx.ts`).
  `oxReadIntBefore` is the code before this change (any byte string, read
  big-endian); `oxReadInt` is the code after it, which rejects a leading zero
  byte and, for `U256`/`U64` fields, more bytes than the width.
* The legacy `v` handling of `TxEnvelopeLegacy.deserialize` and
  `TxEnvelopeLegacy.serialize`, against execution-specs `chain_id`.
-/

namespace OxProofs.Tx

open OxProofs.Rlp

/-! ## Writing integers -/

/-- `n.toString(16)` as a list of digits (zero is the empty list, because
`quantityToHex` writes `0x` for zero). -/
def nibbles (n : Nat) : List Nat :=
  if n = 0 then [] else nibbles (n / 16) ++ [n % 16]
termination_by n
decreasing_by omega

/-- Packs digit pairs into bytes. -/
def pairs : List Nat → List UInt8
  | a :: b :: rest => UInt8.ofNat (16 * a + b) :: pairs rest
  | _ => []

/-- The RLP leaf writer: an odd number of digits gets one leading `0`. -/
def packNibbles (l : List Nat) : List UInt8 :=
  if l.length % 2 = 1 then pairs (0 :: l) else pairs l

/-- The bytes Ox writes for an integer field. -/
def oxQuantity (n : Nat) : Bytes := packNibbles (nibbles n)

theorem nibbles_pos {n : Nat} (h : n ≠ 0) : nibbles n = nibbles (n / 16) ++ [n % 16] := by
  rw [nibbles]; simp [h]

theorem nibbles_zero : nibbles 0 = [] := by simp [nibbles]

theorem pairs_append : ∀ (xs : List Nat), xs.length % 2 = 0 → ∀ a b : Nat,
    pairs (xs ++ [a, b]) = pairs xs ++ [UInt8.ofNat (16 * a + b)]
  | [], _, _, _ => rfl
  | [_], h, _, _ => by simp at h
  | x :: y :: rest, h, a, b => by
    simp only [List.cons_append, pairs]
    rw [pairs_append rest (by simp at h; omega) a b]

theorem packNibbles_append (xs : List Nat) (a b : Nat) :
    packNibbles (xs ++ [a, b]) = packNibbles xs ++ [UInt8.ofNat (16 * a + b)] := by
  unfold packNibbles
  simp only [List.length_append, List.length_cons, List.length_nil]
  split
  · rw [← List.cons_append, pairs_append _ (by simp; omega)]
    simp only [show xs.length % 2 = 1 by omega, ↓reduceIte]
  · rw [pairs_append _ (by omega)]
    simp only [show ¬ (xs.length % 2 = 1) by omega, ↓reduceIte]

theorem nibbles_step {n : Nat} (h : 256 ≤ n) :
    nibbles n = nibbles (n / 256) ++ [n / 16 % 16, n % 16] := by
  rw [nibbles_pos (by omega), nibbles_pos (by omega)]
  have : n / 16 / 16 = n / 256 := by omega
  simp [this]

/-- **Ox writes integers as `BE(n)`**: minimal hex digits, left-padded to
whole bytes, are exactly the minimal big-endian bytes. -/
theorem oxQuantity_eq_toBE (n : Nat) : oxQuantity n = toBE n := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    unfold oxQuantity
    by_cases h0 : n = 0
    · subst h0; simp [nibbles_zero, packNibbles, pairs, toBE_zero]
    by_cases h1 : n < 256
    · rw [toBE_pos h0, show n / 256 = 0 by omega, toBE_zero]
      by_cases h2 : n < 16
      · rw [nibbles_pos h0, show n / 16 = 0 by omega, nibbles_zero]
        show [UInt8.ofNat (16 * 0 + n % 16)] = [UInt8.ofNat (n % 256)]
        congr 2; omega
      · rw [nibbles_pos h0, nibbles_pos (by omega), show n / 16 / 16 = 0 by omega, nibbles_zero]
        simp only [List.nil_append, List.singleton_append, packNibbles, List.length_cons,
          List.length_nil, Nat.reduceAdd, Nat.reduceMod, Nat.zero_ne_one, ite_false, pairs]
        congr 2; omega
    · rw [nibbles_step (by omega), packNibbles_append, toBE_pos h0]
      have := ih (n / 256) (by omega)
      unfold oxQuantity at this
      rw [this]
      have : 16 * (n / 16 % 16) + n % 16 = n % 256 := by omega
      rw [this]

/-- `Hex.trimLeft` drops every leading `0` digit. -/
def trimLeftNibbles (l : List Nat) : List Nat := l.dropWhile (· == 0)

theorem nibbles_head_ne_zero (n : Nat) : (nibbles n).head? ≠ some 0 := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    by_cases h0 : n = 0
    · subst h0; simp [nibbles_zero]
    · rw [nibbles_pos h0]
      by_cases h1 : n / 16 = 0
      · rw [h1, nibbles_zero]; simp; omega
      · have hne : nibbles (n / 16) ≠ [] := by
          rw [nibbles_pos h1]; simp
        obtain ⟨x, xs, hx⟩ := List.exists_cons_of_ne_nil hne
        have := ih (n / 16) (by omega)
        rw [hx] at this ⊢
        simpa using this

/-- `Hex.trimLeft` of a zero-padded value is its minimal digits, so the
signature's `r` and `s` are written as `BE(r)` and `BE(s)` too (and `r = 0`
becomes the empty string, not a zero byte). -/
theorem trimLeft_padded (n k : Nat) :
    trimLeftNibbles (List.replicate k 0 ++ nibbles n) = nibbles n := by
  unfold trimLeftNibbles
  induction k with
  | zero =>
    simp only [List.replicate_zero, List.nil_append]
    have := nibbles_head_ne_zero n
    cases h : nibbles n with
    | nil => rfl
    | cons x xs =>
      rw [h] at this
      simp only [List.head?_cons, ne_eq, Option.some.injEq] at this
      simp [this]
  | succ k ih => simpa [List.replicate_succ, List.dropWhile_cons] using ih

/-! ## Reading integers -/

/-- `bytesToBigInt` before this change: any byte string, read big-endian. A
nested list is rejected by the envelope's shape checks. -/
def oxReadIntBefore : Item → Option Nat
  | .bytes b => some (fromBE b)
  | .list _ => none

/-- `bytesToBigInt` after this change: a leading zero byte throws, and a
fixed-width field (`U256`: 32 bytes, `U64`: 8 bytes) longer than its width
throws. -/
def oxReadInt (maxBytes : Option Nat) : Item → Option Nat
  | .bytes b =>
    if b.length > 0 ∧ b[0]? = some 0 then none
    else if maxBytes.any (b.length > ·) then none
    else some (fromBE b)
  | .list _ => none

/-- After the change, Ox reads integer fields exactly as execution-specs does. -/
theorem oxReadInt_eq_readUint (m : Option Nat) (x : Item) : oxReadInt m x = readUint m x := by
  cases x with
  | list => rfl
  | bytes b =>
    cases b with
    | nil => cases m <;> simp [oxReadInt, readUint]
    | cons a bs =>
      by_cases ha : a = 0
      · subst ha; simp [oxReadInt, readUint]
      · cases m with
        | none => simp [oxReadInt, readUint, ha]
        | some k =>
          simp only [oxReadInt, readUint, List.length_cons, List.getElem?_cons_zero,
            Option.some.injEq, ha, and_false, ite_false, List.head?_cons, Option.any_some,
            decide_eq_true_eq]
          split <;> split <;> first | rfl | omega

/-- **The bug this change fixes**: before it, Ox accepted `0x0001` for the
integer 1. Re-serializing writes `0x01`, so `hash(deserialize(bytes))` is not
`keccak(bytes)`, and two different byte strings decode to one transaction. -/
theorem oxReadIntBefore_accepts_noncanonical :
    oxReadIntBefore (.bytes [0, 1]) = some 1 ∧ readUint none (.bytes [0, 1]) = none ∧
      oxQuantity 1 ≠ [0, 1] := by
  refine ⟨rfl, rfl, ?_⟩
  rw [oxQuantity_eq_toBE, toBE_pos (by decide), show 1 / 256 = 0 by rfl, toBE_zero]
  decide

/-! ## Legacy `v` -/

/-- `TxEnvelopeLegacy.deserialize` on `v` (a safe integer of at most 7 bytes):
`chainId = Math.floor((v - 35) / 2)` is kept when positive, otherwise `v` must
be 27 or 28; `yParity = Signature.vToYParity(v)`. Returns
`(chainId?, yParity)`. -/
def oxLegacyDecodeV (v : Nat) : Option (Option Nat × Nat) :=
  if v ≥ 2 ^ 53 then none
  else
    let chainId : Int := ((v : Int) - 35) / 2  -- `Int./` floors for a positive divisor
    let yParity : Option Nat :=
      if v = 0 ∨ v = 27 then some 0
      else if v = 1 ∨ v = 28 then some 1
      else if v ≥ 35 then some (if v % 2 = 0 then 1 else 0)
      else none
    if chainId > 0 then yParity.map fun y => (some chainId.toNat, y)
    else if v ≠ 27 ∧ v ≠ 28 then none
    else yParity.map fun y => (none, y)

/-- Wherever Ox accepts a legacy `v`, it derives the chain ID and parity that
execution-specs' `chain_id` and `recover_sender` derive. -/
theorem oxLegacyDecodeV_sound {v : Nat} {c : Option Nat} {y : Nat}
    (h : oxLegacyDecodeV v = some (c, y)) : legacyChainId v = some c ∧ legacyYParity v = y := by
  by_cases hv : v ≥ 2 ^ 53
  · simp [oxLegacyDecodeV, hv] at h
  rcases (show v = 27 ∨ v = 28 ∨ (v < 35 ∧ v ≠ 27 ∧ v ≠ 28) ∨ v = 35 ∨ v = 36 ∨ 37 ≤ v by omega)
    with h' | h' | h' | h' | h' | h'
  · subst h'; simp [oxLegacyDecodeV] at h; obtain ⟨rfl, rfl⟩ := h; decide
  · subst h'; simp [oxLegacyDecodeV] at h; obtain ⟨rfl, rfl⟩ := h; decide
  · have hc : ¬ (((v : Int) - 35) / 2 > 0) := by omega
    simp [oxLegacyDecodeV, hv, hc, h'.2.1, h'.2.2] at h
  · subst h'; simp [oxLegacyDecodeV] at h
  · subst h'; simp [oxLegacyDecodeV] at h
  · have hc : ((v : Int) - 35) / 2 > 0 := by omega
    simp [oxLegacyDecodeV, hv, hc, show v ≠ 0 by omega, show v ≠ 1 by omega,
      show v ≠ 27 by omega, show v ≠ 28 by omega, show 35 ≤ v by omega] at h
    obtain ⟨hc', hy⟩ := h
    subst hc' hy
    simp only [legacyChainId, legacyYParity, show v ≠ 27 by omega, show v ≠ 28 by omega,
      or_self, ite_false, show ¬ v < 35 by omega, show ¬ ((v - 35) / 2 > 2 ^ 64 - 1) by omega]
    refine ⟨?_, ?_⟩
    · congr 2; omega
    · split <;> omega

/-- Ox rejects exactly the EIP-155 `v ∈ {35, 36}` (chain ID 0) and
`v ≥ 2^53` among the values execution-specs' `chain_id` accepts; both are
invalid on every real chain. -/
theorem oxLegacyDecodeV_complete {v : Nat} {c : Option Nat} (h : legacyChainId v = some c)
    (h35 : v ≠ 35 ∧ v ≠ 36) (hv : v < 2 ^ 53) :
    oxLegacyDecodeV v = some (c, legacyYParity v) := by
  unfold legacyChainId at h
  unfold oxLegacyDecodeV legacyYParity
  have hv' : ¬ v ≥ 2 ^ 53 := by omega
  simp only [hv', ite_false]
  by_cases h27 : v = 27
  · subst h27; simp at h ⊢; exact h
  by_cases h28 : v = 28
  · subst h28; simp at h ⊢; exact h
  simp only [h27, h28, or_self, ite_false] at h
  by_cases hlt : v < 35
  · simp [hlt] at h
  · simp only [hlt, ite_false] at h
    split at h
    · contradiction
    · simp only [Option.some.injEq] at h
      subst h
      have hc : ((v : Int) - 35) / 2 > 0 := by omega
      have h1 : ¬ (v = 0) := by omega
      have h2 : ¬ (v = 1) := by omega
      simp only [hc, ite_true, h1, h27, h28, h2, or_self, ite_false, show v ≥ 35 by omega,
        Option.map_some, Option.some.injEq, Prod.mk.injEq]
      constructor
      · congr 1; omega
      · split <;> omega

/-- `TxEnvelopeLegacy.serialize` for a signature built by `from`, whose `v` is
`Signature.yParityToV(yParity)`: `chainId * 2 + 35 + yParity` when
`chainId > 0`, else `27 + yParity`. -/
def oxLegacySerializeV (chainId yParity : Nat) : Nat :=
  if chainId > 0 then chainId * 2 + 35 + yParity else 27 + yParity

theorem oxLegacySerializeV_eq {c y : Nat} (hy : y ≤ 1) :
    (c > 0 → oxLegacySerializeV c y = v155 c y) ∧
      (c = 0 → legacyChainId (oxLegacySerializeV c y) = some none ∧
        legacyYParity (oxLegacySerializeV c y) = y) := by
  refine ⟨fun hc => by simp [oxLegacySerializeV, hc, v155], fun hc => ?_⟩
  subst hc
  have : y = 0 ∨ y = 1 := by omega
  rcases this with rfl | rfl <;> decide

/-- Round trip of Ox's legacy `v`: what `serialize` writes, `deserialize`
reads back as the same chain ID and parity (for a safe-integer `v`). -/
theorem oxLegacyV_roundtrip {c y : Nat} (hy : y ≤ 1) (hc : c * 2 + 36 < 2 ^ 53) :
    oxLegacyDecodeV (oxLegacySerializeV c y) = some (if c > 0 then some c else none, y) := by
  by_cases h0 : c > 0
  · have hv : oxLegacySerializeV c y = v155 c y := (oxLegacySerializeV_eq hy).1 h0
    rw [hv, oxLegacyDecodeV_complete (legacyChainId_v155 hy (by omega))
      (by unfold v155; omega) (by unfold v155; omega), legacyYParity_v155 hy]
    simp [h0]
  · have h0' : c = 0 := by omega
    obtain ⟨h1, h2⟩ := (oxLegacySerializeV_eq hy).2 h0'
    rw [oxLegacyDecodeV_complete h1 (by subst h0'; unfold oxLegacySerializeV; simp; omega)
      (by subst h0'; unfold oxLegacySerializeV; simp; omega), h2]
    simp [h0]

/-! ## Authorization tuples -/

/-- `Authorization.toTuple` of a signed authorization whose `r` and `s` are
hex strings with `kr`/`ks` leading zero digits: `chainId` and `nonce` through
`Hex.fromNumber` (`0x` for zero), `yParity` through
`Hex.fromNumber(yParity, { size: 1 })` (`0x` for zero), `r` and `s` through
`Hex.trimLeft`. -/
def oxAuthorizationItem (a : Authorization) (kr ks : Nat) : Item :=
  .list [.bytes (oxQuantity a.chainId), .bytes a.address, .bytes (oxQuantity a.nonce),
    .bytes (if a.yParity = 0 then [] else [UInt8.ofNat a.yParity]),
    .bytes (packNibbles (trimLeftNibbles (List.replicate kr 0 ++ nibbles a.r))),
    .bytes (packNibbles (trimLeftNibbles (List.replicate ks 0 ++ nibbles a.s)))]

/-- **Ox writes the EIP-7702 authorization tuple the spec defines.** -/
theorem oxAuthorizationItem_eq {a : Authorization} (kr ks : Nat) (hy : a.yParity < 256) :
    oxAuthorizationItem a kr ks = a.item := by
  have hy' : (if a.yParity = 0 then [] else [UInt8.ofNat a.yParity]) = toBE a.yParity := by
    split
    · rename_i h; rw [h, toBE_zero]
    · rename_i h; rw [toBE_pos h, show a.yParity / 256 = 0 by omega, toBE_zero]
      simp only [List.nil_append, List.cons.injEq, and_true]
      congr 1; omega
  simp only [oxAuthorizationItem, Authorization.item, ofNat, trimLeft_padded, hy',
    ← oxQuantity_eq_toBE]
  rfl

/-- `Authorization.getSignPayload` hashes
`0x05 ‖ rlp([chainId, address, nonce])` with the fields written as above:
the EIP-7702 keccak input. -/
theorem oxAuthorization_signingPreimage (a : Authorization) :
    (0x05 :: Rlp.encode (.list [.bytes (oxQuantity a.chainId), .bytes a.address,
      .bytes (oxQuantity a.nonce)])) = a.signingPreimage := by
  simp only [Authorization.signingPreimage, ofNat, oxQuantity_eq_toBE]

end OxProofs.Tx
