import OxProofs.Rlp.BigEndian

/-!
# RLP: the specified decoder inverts the specified encoder

Theorems about the standard itself (`OxProofs/Rlp/Spec.lean`), which the model
of Ox's decoder in `OxProofs/Rlp/Ox.lean` is then checked against:

* `decode_encode`: decoding inverts encoding on the Yellow Paper's domain.
* `encode_decode`: every accepted input is the encoding of what it decodes to,
  so the decoder accepts only canonical encodings.
* `encoding_unique`: two accepted inputs that decode to the same item are equal.
* `decode_size`: a decoded item's payload bytes and node count never exceed the
  input length, so decoding cannot allocate more than its input.
-/

namespace OxProofs.Rlp

mutual
/-- Fuel that `decodeItem` needs to decode an item. -/
def fuelOf : Item → Nat
  | .bytes _ => 1
  | .list items => 1 + fuelOfList items

/-- Fuel that `decodeList` needs to decode a list body. -/
def fuelOfList : List Item → Nat
  | [] => 1
  | x :: xs => 1 + max (fuelOf x) (fuelOfList xs)
end

theorem length_prefixFor_short {offset len : Nat} (h : len < 56) :
    prefixFor offset len = [UInt8.ofNat (offset + len)] := by
  simp [prefixFor, h]

theorem prefixFor_long {offset len : Nat} (h : ¬ len < 56) :
    prefixFor offset len = UInt8.ofNat (offset + 55 + (toBE len).length) :: toBE len := by
  simp [prefixFor, h]

/-- A long length takes one to eight bytes. -/
theorem lol_bounds {len : Nat} (h56 : 56 ≤ len) (h64 : len < 2 ^ 64) :
    1 ≤ (toBE len).length ∧ (toBE len).length ≤ 8 :=
  ⟨length_toBE_pos (by omega), length_toBE_le (k := 8) (by simpa using h64)⟩

theorem length_encode_pos (x : Item) : 1 ≤ (encode x).length := by
  cases x with
  | bytes b =>
    unfold encode
    split
    · split <;> simp [prefixFor]
    · unfold prefixFor; split <;> simp
  | list items => unfold encode prefixFor; split <;> simp

/-- Decoding a long-form length: the `lol` bytes after the prefix are `BE(len)`. -/
theorem decode_long_length {len : Nat} (rest : List UInt8) (h56 : 56 ≤ len) :
    (toBE len ++ rest).take (toBE len).length = toBE len ∧
    (toBE len ++ rest).drop (toBE len).length = rest ∧
    (((toBE len ++ rest).headD 0).toNat ≠ 0) ∧
    fromBE (toBE len) = len := by
  refine ⟨List.take_left' rfl, List.drop_left' rfl, ?_, fromBE_toBE len⟩
  have hne := toBE_ne_nil (n := len) (by omega)
  have hh := toBE_headD (n := len) (by omega)
  match hl : toBE len, hne with
  | c :: cs, _ => rw [hl] at hh; simpa using hh

mutual
theorem decodeItem_encode : ∀ (x : Item) (fuel : Nat) (rest : List UInt8),
    WF x → fuelOf x ≤ fuel → decodeItem fuel (encode x ++ rest) = some (x, rest)
  | .bytes b, fuel, rest, hwf, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOf] at hfuel; omega⟩
    simp only [WF] at hwf
    unfold encode
    split
    · rename_i x
      split
      · rename_i hx
        simp [decodeItem, hx]
      · rename_i hx
        rw [length_prefixFor_short (by omega)]
        simp [decodeItem, hx]
    · rename_i hb
      by_cases hl : b.length < 56
      · rw [length_prefixFor_short hl]
        have h1 : b.length ≠ 1 := by
          intro h; match b, h with | [y], _ => exact hb y rfl
        simp [decodeItem, h1, Nat.mod_eq_of_lt (show 128 + b.length < 256 by omega),
          show ¬ 128 + b.length < 128 by omega, show 128 + b.length ≤ 183 by omega]
      · rw [prefixFor_long hl]
        obtain ⟨hlo, hhi⟩ := lol_bounds (len := b.length) (by omega) hwf
        obtain ⟨ht, hd, hh, hf⟩ := decode_long_length (b ++ rest) (len := b.length) (by omega)
        simp only [List.cons_append, List.append_assoc]
        simp only [decodeItem, toNat_ofNat_of_lt (show 128 + 55 + (toBE b.length).length < 256 by omega)]
        simp only [show ¬ (128 + 55 + (toBE b.length).length < 0x80) by omega, ite_false,
          show ¬ (128 + 55 + (toBE b.length).length ≤ 0xb7) by omega,
          show 128 + 55 + (toBE b.length).length ≤ 0xbf by omega, ite_true,
          show 128 + 55 + (toBE b.length).length - 0xb7 = (toBE b.length).length by omega,
          ht, hd, hf, hh]
        simp [hl]
  | .list items, fuel, rest, hwf, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOf] at hfuel; omega⟩
    simp only [WF] at hwf
    obtain ⟨hlen, hwfl⟩ := hwf
    have ih := decodeList_encodeList items fuel hwfl (by simp [fuelOf] at hfuel; omega)
    unfold encode
    by_cases hl : (encodeList items).length < 56
    · rw [length_prefixFor_short hl]
      simp [decodeItem, ih, Nat.mod_eq_of_lt (show 192 + (encodeList items).length < 256 by omega),
        show ¬ 192 + (encodeList items).length < 128 by omega,
        show ¬ 192 + (encodeList items).length ≤ 183 by omega,
        show ¬ 192 + (encodeList items).length ≤ 191 by omega,
        show 192 + (encodeList items).length ≤ 247 by omega]
    · rw [prefixFor_long hl]
      obtain ⟨hlo, hhi⟩ := lol_bounds (len := (encodeList items).length) (by omega) hlen
      obtain ⟨ht, hd, hh, hf⟩ :=
        decode_long_length (encodeList items ++ rest) (len := (encodeList items).length) (by omega)
      simp only [List.cons_append, List.append_assoc]
      simp only [decodeItem, toNat_ofNat_of_lt (show 192 + 55 + (toBE (encodeList items).length).length < 256 by omega)]
      simp only [show ¬ (192 + 55 + (toBE (encodeList items).length).length < 0x80) by omega, ite_false,
        show ¬ (192 + 55 + (toBE (encodeList items).length).length ≤ 0xb7) by omega,
        show ¬ (192 + 55 + (toBE (encodeList items).length).length ≤ 0xbf) by omega,
        show ¬ (192 + 55 + (toBE (encodeList items).length).length ≤ 0xf7) by omega,
        show 192 + 55 + (toBE (encodeList items).length).length - 0xf7 = (toBE (encodeList items).length).length by omega,
        ht, hd, hf, hh]
      simp [hl, ih]

theorem decodeList_encodeList : ∀ (items : List Item) (fuel : Nat),
    WFList items → fuelOfList items ≤ fuel → decodeList fuel (encodeList items) = some items
  | [], fuel, _, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOfList] at hfuel; omega⟩
    simp [encodeList, decodeList]
  | x :: xs, fuel, hwf, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOfList] at hfuel; omega⟩
    simp only [WFList] at hwf
    simp only [fuelOfList] at hfuel
    have h1 := decodeItem_encode x fuel (encodeList xs) hwf.1 (by omega)
    have h2 := decodeList_encodeList xs fuel hwf.2 (by omega)
    obtain ⟨c, cs, hc⟩ : ∃ c cs, encode x = c :: cs := by
      have := length_encode_pos x
      match h : encode x with
      | c :: cs => exact ⟨c, cs, rfl⟩
      | [] => simp [h] at this
    simp only [encodeList]
    rw [hc] at h1 ⊢
    simp only [List.cons_append] at h1
    simp [decodeList, h1, h2]
end

end OxProofs.Rlp

namespace OxProofs.Rlp

theorem encode_bytes_ne_one {b : List UInt8} (h : b.length ≠ 1) :
    encode (.bytes b) = prefixFor 0x80 b.length ++ b := by
  unfold encode
  split
  · simp at h
  · rfl

theorem encode_bytes_single_lt {x : UInt8} (h : x.toNat < 128) : encode (.bytes [x]) = [x] := by
  simp [encode, h]

theorem encode_bytes_single_ge {x : UInt8} (h : ¬ x.toNat < 128) :
    encode (.bytes [x]) = [UInt8.ofNat 129, x] := by
  simp [encode, h, prefixFor]

theorem encode_list (items : List Item) :
    encode (.list items) = prefixFor 0xc0 (encodeList items).length ++ encodeList items := by
  simp [encode]

theorem ofNat_toNat_eq {p : UInt8} {k : Nat} (h : p.toNat = k) : UInt8.ofNat k = p := by
  subst h; apply UInt8.toNat_inj.mp; simp

/-- Reading a long-form length that passed the decoder's checks recovers a
canonical `BE(len)` of `lol` bytes with `56 ≤ len < 2^64`. -/
theorem long_length {r : List UInt8} {lol : Nat} (h1 : 1 ≤ lol) (h8 : lol ≤ 8)
    (hlen : lol ≤ r.length) (hz : (r.headD 0).toNat ≠ 0) :
    toBE (fromBE (r.take lol)) = r.take lol ∧
    (toBE (fromBE (r.take lol))).length = lol ∧
    fromBE (r.take lol) < 2 ^ 64 := by
  have hne : r.take lol ≠ [] := List.ne_nil_of_length_pos (by rw [List.length_take]; omega)
  have hhead : ((r.take lol).headD 0).toNat ≠ 0 := by
    cases r with
    | nil => simp at hlen; omega
    | cons c cs =>
      obtain ⟨k, rfl⟩ : ∃ k, lol = k + 1 := ⟨lol - 1, by omega⟩
      simpa using hz
  have ht := toBE_fromBE hne hhead
  refine ⟨ht, by rw [ht]; simp; omega, ?_⟩
  have := fromBE_lt (r.take lol)
  have hl : (r.take lol).length ≤ 8 := by simp; omega
  have : 256 ^ (r.take lol).length ≤ 256 ^ 8 := Nat.pow_le_pow_right (by omega) hl
  have : (256 : Nat) ^ 8 = 2 ^ 64 := by decide
  omega

theorem decode_sound : ∀ fuel,
    (∀ bs x rest, decodeItem fuel bs = some (x, rest) → bs = encode x ++ rest ∧ WF x) ∧
    (∀ bs xs, decodeList fuel bs = some xs → bs = encodeList xs ∧ WFList xs)
  | 0 => by simp [decodeItem, decodeList]
  | fuel + 1 => by
    obtain ⟨ihI, ihL⟩ := decode_sound fuel
    constructor
    · intro bs x rest h
      match bs with
      | [] => simp [decodeItem] at h
      | p :: r =>
        have hp := UInt8.toNat_lt p
        simp only [decodeItem] at h
        split at h
        · rename_i hp1
          cases h
          simp [encode_bytes_single_lt hp1, WF]
        split at h
        · rename_i hp1 hp2
          split at h
          · cases h
          split at h
          · cases h
          rename_i hr h1
          cases h
          by_cases hl1 : p.toNat - 0x80 = 1
          · cases r with
            | nil => simp at hr; omega
            | cons c cs =>
              rw [hl1] at h1 ⊢
              simp at h1 ⊢
              rw [encode_bytes_single_ge (by omega), ofNat_toNat_eq (show p.toNat = 129 by omega)]
              simp [WF]
          · have hlen : (r.take (p.toNat - 0x80)).length = p.toNat - 0x80 := by simp; omega
            rw [encode_bytes_ne_one (by rw [hlen]; omega), hlen,
              length_prefixFor_short (by omega), ofNat_toNat_eq (p := p) (by omega)]
            simp [WF]; omega
        split at h
        · rename_i hp1 hp2 hp3
          split at h
          · cases h
          split at h
          · cases h
          rename_i hr hz
          obtain ⟨ht, hlol, h64⟩ := long_length (r := r) (lol := p.toNat - 0xb7)
            (by omega) (by omega) (by omega) (by omega)
          try simp only at h
          split at h
          · cases h
          split at h
          · cases h
          rename_i h56 hr'
          cases h
          have hlen : ((r.drop (p.toNat - 0xb7)).take (fromBE (r.take (p.toNat - 0xb7)))).length =
              fromBE (r.take (p.toNat - 0xb7)) := by
            simp only [List.length_take, List.length_drop] at hr' ⊢; omega
          rw [encode_bytes_ne_one (by rw [hlen]; omega), hlen, prefixFor_long h56, hlol, ht,
            ofNat_toNat_eq (p := p) (by omega)]
          refine ⟨?_, ?_⟩
          · simp only [List.cons_append, List.append_assoc, List.take_append_drop]
          · simp only [WF]; rw [hlen]; exact h64
        split at h
        · rename_i hp1 hp2 hp3 hp4
          split at h
          · cases h
          rename_i hr
          obtain ⟨items, hdec, hx⟩ := Option.map_eq_some_iff.mp h
          cases hx
          obtain ⟨hbody, hwf⟩ := ihL _ _ hdec
          have hlen : (encodeList items).length = p.toNat - 0xc0 := by
            rw [← hbody]; simp; omega
          rw [encode_list, hlen, length_prefixFor_short (by omega), ofNat_toNat_eq (p := p) (by omega),
            ← hbody]
          refine ⟨by simp, ?_⟩
          simp only [WF]; exact ⟨by omega, hwf⟩
        · rename_i hp1 hp2 hp3 hp4
          split at h
          · cases h
          split at h
          · cases h
          rename_i hr hz
          obtain ⟨ht, hlol, h64⟩ := long_length (r := r) (lol := p.toNat - 0xf7)
            (by omega) (by omega) (by omega) (by omega)
          try simp only at h
          split at h
          · cases h
          split at h
          · cases h
          rename_i h56 hr'
          obtain ⟨items, hdec, hx⟩ := Option.map_eq_some_iff.mp h
          cases hx
          obtain ⟨hbody, hwf⟩ := ihL _ _ hdec
          have hlen : (encodeList items).length = fromBE (r.take (p.toNat - 0xf7)) := by
            rw [← hbody]; simp only [List.length_take, List.length_drop] at hr' ⊢; omega
          rw [encode_list, hlen, prefixFor_long h56, hlol, ht, ofNat_toNat_eq (p := p) (by omega), ← hbody]
          refine ⟨?_, ?_⟩
          · simp only [List.cons_append, List.append_assoc, List.take_append_drop]
          · simp only [WF]; rw [← hlen] at h64; exact ⟨h64, hwf⟩
    · intro bs xs h
      match bs with
      | [] => simp [decodeList] at h; subst h; simp [encodeList, WFList]
      | c :: cs =>
        simp only [decodeList] at h
        split at h
        · cases h
        rename_i y rest hy
        obtain ⟨ys, hys, hx⟩ := Option.map_eq_some_iff.mp h
        subst hx
        obtain ⟨h1, hw1⟩ := ihI _ _ _ hy
        obtain ⟨h2, hw2⟩ := ihL _ _ hys
        rw [h1, h2]
        exact ⟨rfl, hw1, hw2⟩

end OxProofs.Rlp

namespace OxProofs.Rlp

theorem length_prefixFor_pos (offset len : Nat) : 1 ≤ (prefixFor offset len).length := by
  unfold prefixFor; split <;> simp

mutual
theorem fuelOf_le : ∀ x : Item, fuelOf x ≤ 2 * (encode x).length
  | .bytes b => by have := length_encode_pos (.bytes b); simp [fuelOf]; omega
  | .list items => by
    have := fuelOfList_le items
    have := length_prefixFor_pos 0xc0 (encodeList items).length
    rw [encode_list]; simp [fuelOf]; omega

theorem fuelOfList_le : ∀ items : List Item, fuelOfList items ≤ 2 * (encodeList items).length + 1
  | [] => by simp [fuelOfList, encodeList]
  | x :: xs => by
    have := fuelOf_le x
    have := fuelOfList_le xs
    have := length_encode_pos x
    simp only [fuelOfList, encodeList, List.length_append]; omega
end

/-- Decoding inverts encoding on the Yellow Paper's domain. -/
theorem decode_encode {x : Item} (h : WF x) : decode (encode x) = some x := by
  unfold decode
  have := decodeItem_encode x (2 * (encode x).length + 1) [] h (by have := fuelOf_le x; omega)
  simp only [List.append_nil] at this
  rw [this]

/-- Every input the decoder accepts is exactly the encoding of the item it
decodes to: the decoder accepts canonical encodings only. -/
theorem encode_decode {bs : List UInt8} {x : Item} (h : decode bs = some x) :
    encode x = bs ∧ WF x := by
  unfold decode at h
  split at h
  · rename_i y hy
    cases h
    have := (decode_sound _).1 _ _ _ hy
    simp only [List.append_nil] at this
    exact ⟨this.1.symm, this.2⟩
  · cases h

/-- Encoding is injective on the domain. -/
theorem encode_injective {x y : Item} (hx : WF x) (hy : WF y) (h : encode x = encode y) :
    x = y := by
  have h1 := decode_encode hx
  rw [h, decode_encode hy] at h1
  exact (Option.some.inj h1).symm

/-- Encodings are unique: two accepted inputs that decode to the same item are
the same bytes, so no item has a second, non-canonical encoding. -/
theorem encoding_unique {bs bs' : List UInt8} {x : Item}
    (h : decode bs = some x) (h' : decode bs' = some x) : bs = bs' := by
  rw [← (encode_decode h).1, ← (encode_decode h').1]

mutual
/-- What a decoded item costs to hold: its payload bytes, with at least one per
leaf, plus one per list. -/
def cost : Item → Nat
  | .bytes b => max 1 b.length
  | .list items => 1 + costList items

/-- `cost` summed over a list's items. -/
def costList : List Item → Nat
  | [] => 0
  | x :: xs => cost x + costList xs
end

mutual
theorem cost_le : ∀ x : Item, cost x ≤ (encode x).length
  | .bytes b => by
    by_cases h : b.length = 1
    · match b, h with
      | [c], _ =>
        by_cases hc : c.toNat < 128
        · simp [cost, encode_bytes_single_lt hc]
        · simp [cost, encode_bytes_single_ge hc]
    · rw [encode_bytes_ne_one h]
      have := length_prefixFor_pos 0x80 b.length
      simp [cost]; omega
  | .list items => by
    have := costList_le items
    have := length_prefixFor_pos 0xc0 (encodeList items).length
    rw [encode_list]; simp [cost]; omega

theorem costList_le : ∀ items : List Item, costList items ≤ (encodeList items).length
  | [] => by simp [costList, encodeList]
  | x :: xs => by
    have := cost_le x
    have := costList_le xs
    simp [costList, encodeList]; omega
end

/-- Decoding never holds more than its input: payload bytes plus list nodes are
bounded by the input length, so hostile input cannot make it over-allocate. -/
theorem decode_cost {bs : List UInt8} {x : Item} (h : decode bs = some x) :
    cost x ≤ bs.length := by
  rw [← (encode_decode h).1]; exact cost_le x

/-- The empty input is not an RLP encoding. -/
theorem decode_nil : decode [] = none := by
  simp [decode, decodeItem]

end OxProofs.Rlp
