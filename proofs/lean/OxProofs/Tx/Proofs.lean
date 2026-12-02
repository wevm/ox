import OxProofs.Tx.Spec

/-!
# Properties of the transaction-envelope spec

Every theorem here is about the spec in `OxProofs.Tx.Spec`. The ones that need
RLP's own round trip take it as the hypothesis `RlpRoundTrip`, the statement
`decode (encode x) = some x` that `OxProofs/Rlp/` proves separately, so these
proofs hold for any RLP decoder that satisfies it.
-/

namespace OxProofs.Tx

open OxProofs.Rlp

/-- RLP round trip on the Yellow Paper's domain (proved in `OxProofs/Rlp/`). -/
def RlpRoundTrip : Prop := ∀ x, Rlp.WF x → Rlp.decode (Rlp.encode x) = some x

theorem two_pow_256 : (2 : Nat) ^ 256 = 256 ^ 32 := by rfl
theorem two_pow_64 : (2 : Nat) ^ 64 = 256 ^ 8 := by rfl

/-! ## Integer fields -/

/-- An integer field written as `BE(n)` reads back as `n` (bounded form). -/
theorem readUint_ofNat_some {n k : Nat} (h : n < 256 ^ k) :
    readUint (some k) (ofNat n) = some n := by
  have hc := canonical_toBE n
  have hl := length_toBE_le h
  simp only [Canonical] at hc
  simp [readUint, ofNat, hc, hl, fromBE_toBE]

/-- An integer field written as `BE(n)` reads back as `n` (`Uint`). -/
theorem readUint_ofNat_none (n : Nat) : readUint none (ofNat n) = some n := by
  have hc := canonical_toBE n
  simp only [Canonical] at hc
  simp [readUint, ofNat, hc, fromBE_toBE]

theorem readU256_ofNat {n : Nat} (h : n < 2 ^ 256) : readU256 (ofNat n) = some n :=
  readUint_ofNat_some (by rw [two_pow_256] at h; exact h)

theorem readU64_ofNat {n : Nat} (h : n < 2 ^ 64) : readU64 (ofNat n) = some n :=
  readUint_ofNat_some (by rw [two_pow_64] at h; exact h)

theorem readU8_ofNat {n : Nat} (h : n < 256) : readU8 (ofNat n) = some n :=
  readUint_ofNat_some (by simpa using h)

/-- Canonicality: an accepted integer field is exactly `BE` of its value, so
two different byte strings never decode to the same integer. -/
theorem readUint_eq_toBE {m : Option Nat} {b : Bytes} {n : Nat}
    (h : readUint m (.bytes b) = some n) : b = toBE n := by
  simp only [readUint] at h
  by_cases hz : b.head? = some 0
  · simp [hz] at h
  · have hc : Canonical b := hz
    simp only [hz, ite_false] at h
    cases m with
    | none => simp at h; subst h; exact (toBE_fromBE hc).symm
    | some k =>
      simp only at h
      split at h
      · simp at h; subst h; exact (toBE_fromBE hc).symm
      · contradiction

/-- A leading zero byte is rejected, whatever follows. -/
theorem readUint_leading_zero (m : Option Nat) (b : Bytes) :
    readUint m (.bytes (0 :: b)) = none := by
  simp [readUint]

/-- A `U256` field longer than 32 bytes is rejected. -/
theorem readU256_too_long {b : Bytes} (h : 32 < b.length) : readU256 (.bytes b) = none := by
  simp only [readU256, readUint]
  split <;> simp_all <;> omega

/-! ## Lists -/

theorem mapM_map_some {α β : Type} (f : α → β) (g : β → Option α) :
    ∀ (xs : List α), (∀ x ∈ xs, g (f x) = some x) → (xs.map f).mapM g = some xs
  | [], _ => rfl
  | x :: xs, h => by
    simp only [List.map_cons, List.mapM_cons, h x (by simp),
      mapM_map_some f g xs (fun y hy => h y (by simp [hy]))]
    rfl

theorem readFixed_bytes {b : Bytes} {k : Nat} (h : b.length = k) :
    readFixed k (.bytes b) = some b := by simp [readFixed, h]

def AccessEntry.Valid (e : AccessEntry) : Prop :=
  e.address.length = 20 ∧ ∀ k ∈ e.storageKeys, k.length = 32

theorem readAccessEntry_item {e : AccessEntry} (h : e.Valid) :
    readAccessEntry e.item = some e := by
  obtain ⟨ha, hk⟩ := h
  have : (e.storageKeys.map Item.bytes).mapM (readFixed 32) = some e.storageKeys :=
    mapM_map_some _ _ _ (fun k hk' => readFixed_bytes (hk k hk'))
  simp [readAccessEntry, AccessEntry.item, readFixed_bytes ha, readBytesList, this]

theorem readAccessList_item {al : List AccessEntry} (h : ∀ e ∈ al, e.Valid) :
    readAccessList (accessListItem al) = some al := by
  simp only [readAccessList, accessListItem]
  exact mapM_map_some _ _ _ (fun e he => readAccessEntry_item (h e he))

def Authorization.Valid (a : Authorization) : Prop :=
  a.chainId < 2 ^ 256 ∧ a.address.length = 20 ∧ a.nonce < 2 ^ 64 ∧ a.yParity < 256 ∧
    a.r < 2 ^ 256 ∧ a.s < 2 ^ 256

theorem readAuthorization_item {a : Authorization} (h : a.Valid) :
    readAuthorization a.item = some a := by
  obtain ⟨hc, ha, hn, hy, hr, hs⟩ := h
  simp [readAuthorization, Authorization.item, readU256_ofNat hc, readFixed_bytes ha,
    readU64_ofNat hn, readU8_ofNat hy, readU256_ofNat hr, readU256_ofNat hs]

theorem readAuthorizationList_item {as : List Authorization} (h : ∀ a ∈ as, a.Valid) :
    readAuthorizationList (.list (as.map Authorization.item)) = some as := by
  simp only [readAuthorizationList]
  exact mapM_map_some _ _ _ (fun a ha => readAuthorization_item (h a ha))

/-! ## Field ranges each type's decoder accepts -/

def Sig.Valid (s : Sig) : Prop := s.yParity < 2 ^ 256 ∧ s.r < 2 ^ 256 ∧ s.s < 2 ^ 256

def LegacySig.Valid (s : LegacySig) : Prop := s.v < 2 ^ 256 ∧ s.r < 2 ^ 256 ∧ s.s < 2 ^ 256

def Legacy.Valid (t : Legacy) : Prop :=
  t.nonce < 2 ^ 256 ∧ (t.to.length = 0 ∨ t.to.length = 20) ∧ t.value < 2 ^ 256

def Eip2930.Valid (t : Eip2930) : Prop :=
  t.chainId < 2 ^ 64 ∧ t.nonce < 2 ^ 256 ∧ (t.to.length = 0 ∨ t.to.length = 20) ∧
    t.value < 2 ^ 256 ∧ ∀ e ∈ t.accessList, e.Valid

def Eip1559.Valid (t : Eip1559) : Prop :=
  t.chainId < 2 ^ 64 ∧ t.nonce < 2 ^ 256 ∧ (t.to.length = 0 ∨ t.to.length = 20) ∧
    t.value < 2 ^ 256 ∧ ∀ e ∈ t.accessList, e.Valid

def Eip4844.Valid (t : Eip4844) : Prop :=
  t.chainId < 2 ^ 64 ∧ t.nonce < 2 ^ 256 ∧ t.to.length = 20 ∧ t.value < 2 ^ 256 ∧
    (∀ e ∈ t.accessList, e.Valid) ∧ t.maxFeePerBlobGas < 2 ^ 256 ∧
    ∀ h ∈ t.blobVersionedHashes, h.length = 32

def Eip7702.Valid (t : Eip7702) : Prop :=
  t.chainId < 2 ^ 64 ∧ t.nonce < 2 ^ 64 ∧ t.to.length = 20 ∧ t.value < 2 ^ 256 ∧
    (∀ e ∈ t.accessList, e.Valid) ∧ ∀ a ∈ t.authorizationList, a.Valid

/-- The field ranges of execution-specs' dataclasses. -/
def Tx.Valid : Tx → Prop
  | .legacy t s => t.Valid ∧ s.Valid
  | .eip2930 t s => t.Valid ∧ s.Valid
  | .eip1559 t s => t.Valid ∧ s.Valid
  | .eip4844 t s => t.Valid ∧ s.Valid
  | .eip7702 t s => t.Valid ∧ s.Valid

theorem readTo_bytes {b : Bytes} (h : b.length = 0 ∨ b.length = 20) :
    readTo (.bytes b) = some b := by simp only [readTo, ite_eq_left_iff.mpr (fun h' => absurd h h')]

theorem readSig_items {s : Sig} (h : s.Valid) :
    readSig (ofNat s.yParity) (ofNat s.r) (ofNat s.s) = some s := by
  obtain ⟨hy, hr, hs⟩ := h
  simp [readSig, readU256_ofNat hy, readU256_ofNat hr, readU256_ofNat hs]

/-! ## Decoding the canonical encoding gives the transaction back -/

theorem decodeLegacy_items {t : Legacy} {s : LegacySig} (ht : t.Valid) (hs : s.Valid) :
    decodeLegacy (t.body ++ s.items) = some (.legacy t s) := by
  obtain ⟨hn, hto, hv⟩ := ht
  obtain ⟨hsv, hr, hss⟩ := hs
  simp [decodeLegacy, Legacy.body, LegacySig.items, readU256_ofNat hn, readUint_ofNat_none,
    readTo_bytes hto, readU256_ofNat hv, readBytes, readU256_ofNat hsv, readU256_ofNat hr,
    readU256_ofNat hss]

theorem decode2930_items {t : Eip2930} {s : Sig} (ht : t.Valid) (hs : s.Valid) :
    decode2930 (t.body ++ s.items) = some (.eip2930 t s) := by
  obtain ⟨hc, hn, hto, hv, hal⟩ := ht
  simp [decode2930, Eip2930.body, Sig.items, readU64_ofNat hc, readU256_ofNat hn,
    readUint_ofNat_none, readTo_bytes hto, readU256_ofNat hv, readBytes,
    readAccessList_item hal, readSig_items hs]

theorem decode1559_items {t : Eip1559} {s : Sig} (ht : t.Valid) (hs : s.Valid) :
    decode1559 (t.body ++ s.items) = some (.eip1559 t s) := by
  obtain ⟨hc, hn, hto, hv, hal⟩ := ht
  simp [decode1559, Eip1559.body, Sig.items, readU64_ofNat hc, readU256_ofNat hn,
    readUint_ofNat_none, readTo_bytes hto, readU256_ofNat hv, readBytes,
    readAccessList_item hal, readSig_items hs]

theorem decode4844_items {t : Eip4844} {s : Sig} (ht : t.Valid) (hs : s.Valid) :
    decode4844 (t.body ++ s.items) = some (.eip4844 t s) := by
  obtain ⟨hc, hn, hto, hv, hal, hbf, hbh⟩ := ht
  have hh : readBytesList 32 (.list (t.blobVersionedHashes.map .bytes)) =
      some t.blobVersionedHashes :=
    mapM_map_some _ _ _ (fun h hh => readFixed_bytes (hbh h hh))
  simp [decode4844, Eip4844.body, Sig.items, readU64_ofNat hc, readU256_ofNat hn,
    readUint_ofNat_none, readFixed_bytes hto, readU256_ofNat hv, readBytes,
    readAccessList_item hal, readU256_ofNat hbf, hh, readSig_items hs]

theorem decode7702_items {t : Eip7702} {s : Sig} (ht : t.Valid) (hs : s.Valid) :
    decode7702 (t.body ++ s.items) = some (.eip7702 t s) := by
  obtain ⟨hc, hn, hto, hv, hal, hau⟩ := ht
  simp [decode7702, Eip7702.body, Sig.items, readU64_ofNat hc, readU64_ofNat hn,
    readUint_ofNat_none, readFixed_bytes hto, readU256_ofNat hv, readBytes,
    readAccessList_item hal, readAuthorizationList_item hau, readSig_items hs]

/-- The first byte of an RLP list encoding is at least `0xc0` (EIP-2718: this
is what tells a legacy transaction from a typed one). -/
theorem encode_list_head (items : List Item) (h : (encodeList items).length < 2 ^ 64) :
    ∃ b rest, Rlp.encode (.list items) = b :: rest ∧ 0xc0 ≤ b.toNat := by
  simp only [Rlp.encode, prefixFor]
  split
  · rename_i hl
    refine ⟨_, _, rfl, ?_⟩
    simp only [UInt8.toNat_ofNat']
    omega
  · have hl : (toBE (encodeList items).length).length ≤ 8 :=
      length_toBE_le (by rw [two_pow_64] at h; exact h)
    refine ⟨_, _, rfl, ?_⟩
    simp only [UInt8.toNat_ofNat']
    omega

theorem wf_list_length {items : List Item} (h : Rlp.WF (.list items)) :
    (encodeList items).length < 2 ^ 64 := by
  simp only [Rlp.WF] at h; exact h.1

/-- **Round trip**: decoding the canonical encoding of a transaction whose
fields are in range gives the transaction back. -/
theorem decode_encode (hrt : RlpRoundTrip) {tx : Tx} (hv : tx.Valid) (hwf : Rlp.WF tx.item) :
    decode tx.encode = some tx := by
  cases tx with
  | legacy t s =>
    obtain ⟨b, rest, he, hb⟩ := encode_list_head _ (wf_list_length hwf)
    have hd := hrt _ hwf
    simp only [Tx.item] at hd he
    simp only [Tx.encode, Tx.typeByte, Tx.item, he, decode, hb, ite_true, decodeListWith]
    rw [← he, hd]
    exact decodeLegacy_items hv.1 hv.2
  | eip2930 t s =>
    have hd := hrt _ hwf
    simp only [Tx.item] at hd
    simp [Tx.encode, Tx.typeByte, Tx.item, decode, decodeListWith, hd, decode2930_items hv.1 hv.2]
  | eip1559 t s =>
    have hd := hrt _ hwf
    simp only [Tx.item] at hd
    simp [Tx.encode, Tx.typeByte, Tx.item, decode, decodeListWith, hd, decode1559_items hv.1 hv.2]
  | eip4844 t s =>
    have hd := hrt _ hwf
    simp only [Tx.item] at hd
    simp [Tx.encode, Tx.typeByte, Tx.item, decode, decodeListWith, hd, decode4844_items hv.1 hv.2]
  | eip7702 t s =>
    have hd := hrt _ hwf
    simp only [Tx.item] at hd
    simp [Tx.encode, Tx.typeByte, Tx.item, decode, decodeListWith, hd, decode7702_items hv.1 hv.2]

/-- **Injectivity of the envelope**: two in-range transactions with the same
encoding are equal, across all five types (so the hash commits to the type). -/
theorem encode_injective (hrt : RlpRoundTrip) {a b : Tx} (ha : a.Valid) (hb : b.Valid)
    (hwa : Rlp.WF a.item) (hwb : Rlp.WF b.item) (h : a.encode = b.encode) : a = b := by
  have h1 := decode_encode hrt ha hwa
  have h2 := decode_encode hrt hb hwb
  rw [h] at h1
  rw [h1] at h2
  exact Option.some.inj h2

/-- EIP-2718: every typed transaction starts with its type byte, which is
below `0x80`, so it never collides with a legacy list (first byte
`≥ 0xc0`). -/
theorem typed_encode_head {tx : Tx} {b : UInt8} (h : tx.typeByte = some b) :
    tx.encode = b :: Rlp.encode tx.item ∧ 1 ≤ b.toNat ∧ b.toNat ≤ 4 := by
  cases tx <;> simp_all [Tx.typeByte, Tx.encode] <;> (subst h; decide)

theorem legacy_encode_head {t : Legacy} {s : LegacySig} (hwf : Rlp.WF (Tx.legacy t s).item) :
    ∃ b rest, (Tx.legacy t s).encode = b :: rest ∧ 0xc0 ≤ b.toNat :=
  encode_list_head _ (wf_list_length hwf)

/-- Field order: the canonical encoding of each type is the RLP list of its
fields in the order of the EIP (and of the execution-specs dataclass). -/
theorem encode_eip1559 (t : Eip1559) (s : Sig) :
    (Tx.eip1559 t s).encode = 0x02 :: Rlp.encode (.list
      [ofNat t.chainId, ofNat t.nonce, ofNat t.maxPriorityFeePerGas, ofNat t.maxFeePerGas,
       ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data, accessListItem t.accessList,
       ofNat s.yParity, ofNat s.r, ofNat s.s]) := rfl

theorem encode_eip7702 (t : Eip7702) (s : Sig) :
    (Tx.eip7702 t s).encode = 0x04 :: Rlp.encode (.list
      [ofNat t.chainId, ofNat t.nonce, ofNat t.maxPriorityFeePerGas, ofNat t.maxFeePerGas,
       ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data, accessListItem t.accessList,
       .list (t.authorizationList.map Authorization.item),
       ofNat s.yParity, ofNat s.r, ofNat s.s]) := rfl

/-! ## EIP-155 -/

theorem v155_chainId {c y : Nat} (hy : y ≤ 1) : (v155 c y - 35) / 2 = c := by
  unfold v155; omega

theorem v155_yParity {c y : Nat} (hy : y ≤ 1) : (v155 c y - 35) % 2 = y := by
  unfold v155; omega

/-- `v = chainId * 2 + 35 + yParity` determines `(chainId, yParity)`. -/
theorem v155_injective {c₁ y₁ c₂ y₂ : Nat} (h₁ : y₁ ≤ 1) (h₂ : y₂ ≤ 1)
    (h : v155 c₁ y₁ = v155 c₂ y₂) : c₁ = c₂ ∧ y₁ = y₂ := by
  unfold v155 at h; omega

/-- An EIP-155 `v` is never a pre-EIP-155 `v ∈ {27, 28}`. -/
theorem v155_ne_pre155 (c y : Nat) : v155 c y ≠ 27 ∧ v155 c y ≠ 28 := by
  unfold v155; omega

/-- execution-specs `chain_id` recovers the chain ID from an EIP-155 `v`. -/
theorem legacyChainId_v155 {c y : Nat} (hy : y ≤ 1) (hc : c ≤ 2 ^ 64 - 1) :
    legacyChainId (v155 c y) = some (some c) := by
  have h1 := v155_ne_pre155 c y
  have h2 : ¬ v155 c y < 35 := by unfold v155; omega
  simp only [legacyChainId, h1.1, h1.2, or_self, ite_false, h2, v155_chainId hy]
  simp [Nat.not_lt.mpr hc]

theorem legacyYParity_v155 {c y : Nat} (hy : y ≤ 1) : legacyYParity (v155 c y) = y := by
  have h1 := v155_ne_pre155 c y
  simp [legacyYParity, h1.1, h1.2, v155_yParity hy]

theorem legacyChainId_pre155 {v : Nat} (h : v = 27 ∨ v = 28) : legacyChainId v = some none := by
  simp [legacyChainId, h]

/-- The `v` values `chain_id` rejects: below 35 and not 27 or 28. -/
theorem legacyChainId_none_of_lt {v : Nat} (h : v < 35) (h' : v ≠ 27 ∧ v ≠ 28) :
    legacyChainId v = none := by
  simp [legacyChainId, h, h'.1, h'.2]

/-! ## Signing payloads -/

/-- The keccak input of an EIP-155 signature is the 9-field list
`[nonce, gasPrice, gas, to, value, data, chainId, 0, 0]`, which `v` selects. -/
theorem signingPreimage_v155 (t : Legacy) {c y : Nat} (hy : y ≤ 1) (hc : c ≤ 2 ^ 64 - 1) :
    t.signingPreimage (v155 c y) = some (Rlp.encode (.list
      [ofNat t.nonce, ofNat t.gasPrice, ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data,
       ofNat c, .bytes [], .bytes []])) := by
  simp [Legacy.signingPreimage, legacyChainId_v155 hy hc, Legacy.signingPreimage155,
    Legacy.body, ofNat, toBE_zero]

/-- The keccak input of a pre-EIP-155 signature is the 6-field list. -/
theorem signingPreimage_pre155 (t : Legacy) {v : Nat} (h : v = 27 ∨ v = 28) :
    t.signingPreimage v = some (Rlp.encode (.list
      [ofNat t.nonce, ofNat t.gasPrice, ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data])) := by
  simp [Legacy.signingPreimage, legacyChainId_pre155 h, Legacy.signingPreimagePre155,
    Legacy.body]

theorem rlp_encode_injective (hrt : RlpRoundTrip) {x y : Item} (hx : Rlp.WF x) (hy : Rlp.WF y)
    (h : Rlp.encode x = Rlp.encode y) : x = y := by
  have h1 := hrt x hx
  have h2 := hrt y hy
  rw [h] at h1
  rw [h1] at h2
  exact Option.some.inj h2

theorem ofNat_injective {m n : Nat} (h : ofNat m = ofNat n) : m = n := by
  simp only [ofNat, Item.bytes.injEq] at h
  exact toBE_injective h

theorem map_injective {α β : Type} {f : α → β} (hf : ∀ x y, f x = f y → x = y) :
    ∀ {a b : List α}, a.map f = b.map f → a = b
  | [], [], _ => rfl
  | [], _ :: _, h => by simp at h
  | _ :: _, [], h => by simp at h
  | x :: xs, y :: ys, h => by
    simp only [List.map_cons, List.cons.injEq] at h
    rw [hf x y h.1, map_injective hf h.2]

theorem accessListItem_injective {a b : List AccessEntry}
    (h : accessListItem a = accessListItem b) : a = b := by
  simp only [accessListItem, Item.list.injEq] at h
  refine map_injective ?_ h
  intro x y hxy
  simp only [AccessEntry.item, Item.list.injEq, List.cons.injEq, Item.bytes.injEq, and_true] at hxy
  obtain ⟨h1, h2⟩ := hxy
  have h3 : x.storageKeys = y.storageKeys :=
    map_injective (fun _ _ h => by simpa using h) h2
  cases x; cases y; simp_all

/-- **Replay protection (legacy)**: an EIP-155 keccak input determines the
transaction and its chain ID, so a signature over chain A's payload is never a
signature over chain B's payload for `A ≠ B`. -/
theorem signingPreimage155_injective (hrt : RlpRoundTrip) {t₁ t₂ : Legacy} {c₁ c₂ : Nat}
    (hw₁ : Rlp.WF (.list (t₁.body ++ [ofNat c₁, ofNat 0, ofNat 0])))
    (hw₂ : Rlp.WF (.list (t₂.body ++ [ofNat c₂, ofNat 0, ofNat 0])))
    (h : t₁.signingPreimage155 c₁ = t₂.signingPreimage155 c₂) : t₁ = t₂ ∧ c₁ = c₂ := by
  have := rlp_encode_injective hrt hw₁ hw₂ h
  simp only [Legacy.body, List.cons_append, List.nil_append, Item.list.injEq, List.cons.injEq,
    Item.bytes.injEq, and_true] at this
  obtain ⟨h1, h2, h3, h4, h5, h6, h7⟩ := this
  refine ⟨?_, ofNat_injective h7⟩
  have e1 := ofNat_injective h1; have e2 := ofNat_injective h2
  have e3 := ofNat_injective h3; have e5 := ofNat_injective h5
  cases t₁; cases t₂
  dsimp only at e1 e2 e3 e5 h4 h6
  subst e1 e2 e3 e5 h4 h6; rfl

/-- A pre-EIP-155 keccak input (6 fields) never equals an EIP-155 one
(9 fields). -/
theorem signingPreimagePre155_ne_155 (hrt : RlpRoundTrip) {t₁ t₂ : Legacy} {c : Nat}
    (hw₁ : Rlp.WF (.list t₁.body))
    (hw₂ : Rlp.WF (.list (t₂.body ++ [ofNat c, ofNat 0, ofNat 0]))) :
    t₁.signingPreimagePre155 ≠ t₂.signingPreimage155 c := by
  intro h
  have := congrArg (fun | Item.list xs => xs.length | _ => 0) (rlp_encode_injective hrt hw₁ hw₂ h)
  simp [Legacy.body] at this

/-- **Replay protection (EIP-1559)**: the keccak input determines every field,
in particular the chain ID. The same proof shape holds for every typed
transaction; this file proves it for 2930, 1559 and 7702. -/
theorem eip1559_signingPreimage_injective (hrt : RlpRoundTrip) {t₁ t₂ : Eip1559}
    (hw₁ : Rlp.WF (.list t₁.body)) (hw₂ : Rlp.WF (.list t₂.body))
    (h : t₁.signingPreimage = t₂.signingPreimage) : t₁ = t₂ := by
  simp only [Eip1559.signingPreimage, List.cons.injEq, true_and] at h
  have := rlp_encode_injective hrt hw₁ hw₂ h
  simp only [Eip1559.body, Item.list.injEq, List.cons.injEq, Item.bytes.injEq, and_true] at this
  obtain ⟨h1, h2, h3, h4, h5, h6, h7, h8, h9⟩ := this
  have e1 := ofNat_injective h1; have e2 := ofNat_injective h2
  have e3 := ofNat_injective h3; have e4 := ofNat_injective h4
  have e5 := ofNat_injective h5; have e7 := ofNat_injective h7
  have e9 := accessListItem_injective h9
  cases t₁; cases t₂
  dsimp only at e1 e2 e3 e4 e5 e7 e9 h6 h8
  subst e1 e2 e3 e4 e5 e7 e9 h6 h8; rfl

theorem eip2930_signingPreimage_injective (hrt : RlpRoundTrip) {t₁ t₂ : Eip2930}
    (hw₁ : Rlp.WF (.list t₁.body)) (hw₂ : Rlp.WF (.list t₂.body))
    (h : t₁.signingPreimage = t₂.signingPreimage) : t₁ = t₂ := by
  simp only [Eip2930.signingPreimage, List.cons.injEq, true_and] at h
  have := rlp_encode_injective hrt hw₁ hw₂ h
  simp only [Eip2930.body, Item.list.injEq, List.cons.injEq, Item.bytes.injEq, and_true] at this
  obtain ⟨h1, h2, h3, h4, h5, h6, h7, h8⟩ := this
  have e1 := ofNat_injective h1; have e2 := ofNat_injective h2
  have e3 := ofNat_injective h3; have e4 := ofNat_injective h4
  have e6 := ofNat_injective h6; have e8 := accessListItem_injective h8
  cases t₁; cases t₂
  dsimp only at e1 e2 e3 e4 e6 e8 h5 h7
  subst e1 e2 e3 e4 e6 e8 h5 h7; rfl

theorem authorization_item_injective {a b : Authorization} (h : a.item = b.item) : a = b := by
  simp only [Authorization.item, Item.list.injEq, List.cons.injEq, Item.bytes.injEq,
    and_true] at h
  obtain ⟨h1, h2, h3, h4, h5, h6⟩ := h
  have e1 := ofNat_injective h1; have e3 := ofNat_injective h3
  have e4 := ofNat_injective h4; have e5 := ofNat_injective h5
  have e6 := ofNat_injective h6
  cases a; cases b
  dsimp only at e1 e3 e4 e5 e6 h2
  subst e1 e3 e4 e5 e6 h2; rfl

theorem eip7702_signingPreimage_injective (hrt : RlpRoundTrip) {t₁ t₂ : Eip7702}
    (hw₁ : Rlp.WF (.list t₁.body)) (hw₂ : Rlp.WF (.list t₂.body))
    (h : t₁.signingPreimage = t₂.signingPreimage) : t₁ = t₂ := by
  simp only [Eip7702.signingPreimage, List.cons.injEq, true_and] at h
  have := rlp_encode_injective hrt hw₁ hw₂ h
  simp only [Eip7702.body, Item.list.injEq, List.cons.injEq, Item.bytes.injEq, and_true] at this
  obtain ⟨h1, h2, h3, h4, h5, h6, h7, h8, h9, h10⟩ := this
  have h10' : t₁.authorizationList = t₂.authorizationList :=
    map_injective (fun _ _ h => authorization_item_injective h) h10
  have e1 := ofNat_injective h1; have e2 := ofNat_injective h2
  have e3 := ofNat_injective h3; have e4 := ofNat_injective h4
  have e5 := ofNat_injective h5; have e7 := ofNat_injective h7
  have e9 := accessListItem_injective h9
  cases t₁; cases t₂
  dsimp only at e1 e2 e3 e4 e5 e7 e9 h6 h8 h10'
  subst e1 e2 e3 e4 e5 e7 e9 h6 h8 h10'; rfl

/-- Typed signing payloads of different types never collide: the type byte
comes first. -/
theorem signingPreimage_type_disjoint (a : Eip2930) (b : Eip1559) (c : Eip4844) (d : Eip7702) :
    a.signingPreimage.head? = some 0x01 ∧ b.signingPreimage.head? = some 0x02 ∧
    c.signingPreimage.head? = some 0x03 ∧ d.signingPreimage.head? = some 0x04 :=
  ⟨rfl, rfl, rfl, rfl⟩

/-- A legacy signing payload starts with a byte `≥ 0xc0`, so it never equals a
typed one. -/
theorem legacy_signingPreimage_head (t : Legacy) (c : Nat)
    (hw : Rlp.WF (.list (t.body ++ [ofNat c, ofNat 0, ofNat 0]))) :
    ∃ b rest, t.signingPreimage155 c = b :: rest ∧ 0xc0 ≤ b.toNat :=
  encode_list_head _ (wf_list_length hw)

/-- EIP-7702: the authority's keccak input is `0x05 || rlp([chain_id,
address, nonce])` and determines all three. -/
theorem authorization_signingPreimage_injective (hrt : RlpRoundTrip) {a b : Authorization}
    (hwa : Rlp.WF (.list [ofNat a.chainId, .bytes a.address, ofNat a.nonce]))
    (hwb : Rlp.WF (.list [ofNat b.chainId, .bytes b.address, ofNat b.nonce]))
    (h : a.signingPreimage = b.signingPreimage) :
    a.chainId = b.chainId ∧ a.address = b.address ∧ a.nonce = b.nonce := by
  simp only [Authorization.signingPreimage, List.cons.injEq, true_and] at h
  have := rlp_encode_injective hrt hwa hwb h
  simp only [Item.list.injEq, List.cons.injEq, Item.bytes.injEq, and_true] at this
  exact ⟨ofNat_injective this.1, this.2.1, ofNat_injective this.2.2⟩

/-! ## Signature ranges (EIP-2) -/

/-- The EIP-2 low-`s` normalization `s ↦ n - s` for `s > n / 2`. -/
def normalizeS (s : Nat) : Nat := if s > secp256k1n / 2 then secp256k1n - s else s

/-- Normalization maps every `s ∈ [1, n - 1]` into `[1, n / 2]`. -/
theorem normalizeS_low {s : Nat} (h1 : 0 < s) (h2 : s < secp256k1n) :
    0 < normalizeS s ∧ normalizeS s ≤ secp256k1n / 2 := by
  unfold normalizeS secp256k1n at *; split <;> omega

/-- Normalization fixes every low `s`. -/
theorem normalizeS_of_low {s : Nat} (h : s ≤ secp256k1n / 2) : normalizeS s = s := by
  unfold normalizeS; split <;> omega

/-- `recover_sender` accepts exactly `r ∈ [1, n - 1]` and `s ∈ [1, n / 2]`. -/
theorem validRS_iff (r s : Nat) :
    ValidRS r s ↔ (1 ≤ r ∧ r ≤ secp256k1n - 1) ∧ (1 ≤ s ∧ s ≤ secp256k1n / 2) := by
  unfold ValidRS secp256k1n; omega

/-- `s` and `n - s` are never both low, so exactly one of a signature and its
malleated twin passes EIP-2. -/
theorem validRS_malleable {r s : Nat} (h : 0 < s ∧ s < secp256k1n) :
    ValidRS r s → ¬ ValidRS r (secp256k1n - s) := by
  unfold ValidRS secp256k1n at *; omega

end OxProofs.Tx
