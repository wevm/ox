import OxProofs.Rlp.Proofs

/-!
# RLP: Ox's decoder agrees with the specification

`oxDecode` transcribes Ox's byte decoder, `Rlp.to(value, 'Bytes')` in
`src/core/Rlp.ts`: `decodeRlpCursor`, `readLength`, `readList`, the cursor's
bounds checks, the depth limit, the trailing-bytes check, and the empty-input
case. Ox does not reuse the specification's checks: it detects a non-canonical
long length by comparing it with the largest value that fits in fewer length
bytes rather than by looking for a leading zero, and it decodes list items from
the whole input and then compares how much they consumed with the declared
length rather than decoding a sliced body.

`oxDecode_iff` proves that these checks accept exactly what the specification
accepts, with three stated differences:

* Ox decodes the empty input to the empty byte string; the specification
  rejects it (`decode_nil`). `src/core/_test/Rlp.test.ts` asserts this, so it is
  deliberate.
* Ox reads at most four length bytes, so it rejects payloads of `2^32` bytes or
  more, which the Yellow Paper allows up to `2^64`.
* Ox rejects items nested more than 1024 deep (`depthLimit`).

The model is tied to the TypeScript by the vectors in
`test/vectors/lean/rlp.json`, which `src/core/_test/Rlp.lean.vectors.test.ts`
checks against both of Ox's decoders (bytes and hex input).
-/

namespace OxProofs.Rlp

/-- `cursor.readUint8/16/24/32` followed by `readLength`'s minimality check:
reads `n` big-endian bytes and rejects a value of at most `max`, which would
fit in fewer bytes. -/
def readChecked (n max : Nat) (r : List UInt8) : Option (Nat × List UInt8) :=
  if r.length < n then none
  else if fromBE (r.take n) ≤ max then none
  else some (fromBE (r.take n), r.drop n)

/-- `readLength(cursor, prefix, offset)` for a prefix at or above `offset`. -/
def oxReadLength (p offset : Nat) (r : List UInt8) : Option (Nat × List UInt8) :=
  if p ≤ offset + 55 then some (p - offset, r)
  else if p = offset + 55 + 1 then readChecked 1 55 r
  else if p = offset + 55 + 2 then readChecked 2 0xff r
  else if p = offset + 55 + 3 then readChecked 3 0xffff r
  else if p = offset + 55 + 4 then readChecked 4 0xffffff r
  else none

/-- `depthLimit` in `src/core/Rlp.ts`. -/
def depthLimit : Nat := 1024

mutual
/-- `decodeRlpCursor(cursor, 'Bytes', depth)`. -/
def oxItem : Nat → Nat → List UInt8 → Option (Item × List UInt8)
  | 0, _, _ => none
  | fuel + 1, depth, input =>
    if depthLimit ≤ depth then none
    else match input with
      | [] => none
      | p :: r =>
        if p.toNat < 0x80 then some (.bytes [p], r)
        else if p.toNat < 0xc0 then
          match oxReadLength p.toNat 0x80 r with
          | none => none
          | some (len, r) =>
            if r.length < len then none
            else if len = 1 ∧ (r.headD 0).toNat < 0x80 then none
            else some (.bytes (r.take len), r.drop len)
        else
          match oxReadLength p.toNat 0xc0 r with
          | none => none
          | some (len, r) => (oxList fuel (depth + 1) len r).map fun (items, r) => (.list items, r)

/-- `readList(cursor, length, 'Bytes', depth)`: decodes items from the whole
remaining input while fewer than `remaining` bytes are consumed, and fails when
an item ends past the declared length. -/
def oxList : Nat → Nat → Nat → List UInt8 → Option (List Item × List UInt8)
  | 0, _, _, _ => none
  | fuel + 1, depth, remaining, input =>
    if remaining = 0 then some ([], input)
    else match oxItem fuel depth input with
      | none => none
      | some (x, rest) =>
        if remaining < input.length - rest.length then none
        else (oxList fuel depth (remaining - (input.length - rest.length)) rest).map
          fun (xs, r) => (x :: xs, r)
end

/-- `Rlp.toBytes`: the empty input decodes to the empty byte string, anything
else must be one item with no trailing bytes. -/
def oxDecode (input : List UInt8) : Option Item :=
  if input = [] then some (.bytes [])
  else match oxItem (2 * input.length + 1) 0 input with
    | some (x, []) => some x
    | _ => none

mutual
/-- Every payload is shorter than `2^32` bytes, what four length bytes hold. -/
def Fits32 : Item → Prop
  | .bytes b => b.length < 2 ^ 32
  | .list items => (encodeList items).length < 2 ^ 32 ∧ Fits32List items

/-- Every item of a list `Fits32`. -/
def Fits32List : List Item → Prop
  | [] => True
  | x :: xs => Fits32 x ∧ Fits32List xs
end

mutual
/-- Nesting height: a byte string or an empty list is 1. -/
def height : Item → Nat
  | .bytes _ => 1
  | .list items => 1 + heightList items

/-- The largest height among a list's items, 0 for none. -/
def heightList : List Item → Nat
  | [] => 0
  | x :: xs => max (height x) (heightList xs)
end

mutual
theorem Fits32.wf : ∀ x : Item, Fits32 x → WF x
  | .bytes _, h => by simp only [Fits32, WF] at *; omega
  | .list items, h => by
    simp only [Fits32, WF] at *
    exact ⟨by omega, Fits32List.wf items h.2⟩

theorem Fits32List.wf : ∀ items : List Item, Fits32List items → WFList items
  | [], _ => trivial
  | x :: xs, h => ⟨Fits32.wf x h.1, Fits32List.wf xs h.2⟩
end

/-- A value above the largest that fits in one fewer byte has no leading zero. -/
theorem headD_ne_zero_of_ge {bs : List UInt8} (hne : bs ≠ [])
    (h : 256 ^ (bs.length - 1) ≤ fromBE bs) : (bs.headD 0).toNat ≠ 0 := by
  match bs, hne with
  | b :: cs, _ =>
    intro hz
    have hb : b = 0 := UInt8.toNat_inj.mp (by simpa using hz)
    subst hb
    have := fromBE_lt cs
    simp [fromBE_cons] at h
    simp [fromBE] at this
    omega

theorem le_of_length_toBE {n : Nat} (h : n ≠ 0) : 256 ^ ((toBE n).length - 1) ≤ n := by
  have hpos := length_toBE_pos h
  apply Nat.le_of_not_lt
  intro hlt
  have := length_toBE_le hlt
  omega

theorem readChecked_sound {n max l : Nat} {r r' : List UInt8} (hn : 1 ≤ n)
    (hmax : 256 ^ (n - 1) ≤ max + 1)
    (h : readChecked n max r = some (l, r')) :
    n ≤ r.length ∧ toBE l = r.take n ∧ r' = r.drop n ∧ max < l := by
  unfold readChecked at h
  split at h
  · cases h
  split at h
  · cases h
  rename_i hr hm
  cases h
  have hne : r.take n ≠ [] := List.ne_nil_of_length_pos (by rw [List.length_take]; omega)
  have hlen : (r.take n).length = n := by simp; omega
  refine ⟨by omega, (toBE_fromBE hne (headD_ne_zero_of_ge hne (by rw [hlen]; omega))), rfl, by omega⟩

theorem oxReadLength_long {p offset l : Nat} {r r' : List UInt8} (hp : offset + 55 < p)
    (h : oxReadLength p offset r = some (l, r')) :
    let n := p - offset - 55
    1 ≤ n ∧ n ≤ 4 ∧ n ≤ r.length ∧ toBE l = r.take n ∧ r' = r.drop n ∧ 56 ≤ l ∧ l < 2 ^ 32 := by
  intro n
  unfold oxReadLength at h
  simp only [show ¬ p ≤ offset + 55 by omega, ite_false] at h
  have hbound : ∀ k, k ≤ 4 → toBE l = r.take k → k ≤ r.length → l < 2 ^ 32 := by
    intro k hk ht hr
    have hlt : l < 256 ^ (toBE l).length := by
      have := fromBE_lt (toBE l); rwa [fromBE_toBE] at this
    have h1 : (toBE l).length ≤ 4 := by rw [ht]; simp; omega
    have h2 := Nat.pow_le_pow_right (show 0 < 256 by omega) h1
    have : (256 : Nat) ^ 4 = 2 ^ 32 := by decide
    omega
  split at h
  · obtain ⟨h1, h2, h3, h4⟩ := readChecked_sound (by omega) (by decide) h
    exact ⟨by omega, by omega, by omega, by rw [h2]; congr 1; omega, by rw [h3]; congr 1; omega,
      by omega, hbound 1 (by omega) h2 h1⟩
  split at h
  · obtain ⟨h1, h2, h3, h4⟩ := readChecked_sound (by omega) (by decide) h
    exact ⟨by omega, by omega, by omega, by rw [h2]; congr 1; omega, by rw [h3]; congr 1; omega,
      by omega, hbound 2 (by omega) h2 h1⟩
  split at h
  · obtain ⟨h1, h2, h3, h4⟩ := readChecked_sound (by omega) (by decide) h
    exact ⟨by omega, by omega, by omega, by rw [h2]; congr 1; omega, by rw [h3]; congr 1; omega,
      by omega, hbound 3 (by omega) h2 h1⟩
  split at h
  · obtain ⟨h1, h2, h3, h4⟩ := readChecked_sound (by omega) (by decide) h
    exact ⟨by omega, by omega, by omega, by rw [h2]; congr 1; omega, by rw [h3]; congr 1; omega,
      by omega, hbound 4 (by omega) h2 h1⟩
  · cases h

theorem oxReadLength_complete {offset len : Nat} (s : List UInt8) (h56 : 56 ≤ len)
    (h32 : len < 2 ^ 32) :
    oxReadLength (offset + 55 + (toBE len).length) offset (toBE len ++ s) = some (len, s) := by
  have hlo := length_toBE_pos (n := len) (by omega)
  have hhi := length_toBE_le (n := len) (k := 4) (by simpa using h32)
  have hge := le_of_length_toBE (n := len) (by omega)
  have ht : (toBE len ++ s).take (toBE len).length = toBE len := List.take_left' rfl
  have hd : (toBE len ++ s).drop (toBE len).length = s := List.drop_left' rfl
  have hf := fromBE_toBE len
  have hl : (toBE len ++ s).length = (toBE len).length + s.length := by simp
  unfold oxReadLength readChecked
  have : (toBE len).length = 1 ∨ (toBE len).length = 2 ∨ (toBE len).length = 3 ∨
      (toBE len).length = 4 := by omega
  rcases this with h | h | h | h <;> rw [h] at ht hd hge hl ⊢ <;>
    simp only [ht, hd, hf, hl] <;> simp at hge ⊢ <;> omega

mutual
theorem oxItem_encode : ∀ (x : Item) (fuel depth : Nat) (rest : List UInt8),
    Fits32 x → depth + height x ≤ depthLimit → fuelOf x ≤ fuel →
    oxItem fuel depth (encode x ++ rest) = some (x, rest)
  | .bytes b, fuel, depth, rest, hfit, hdepth, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOf] at hfuel; omega⟩
    simp only [Fits32] at hfit
    simp only [height, depthLimit] at hdepth
    unfold encode
    split
    · rename_i y
      split
      · rename_i hy
        simp [oxItem, depthLimit, hy]
        omega
      · rename_i hy
        rw [length_prefixFor_short (by omega)]
        simp [oxItem, depthLimit, oxReadLength, hy]; omega
    · rename_i hb
      by_cases hl : b.length < 56
      · rw [length_prefixFor_short hl]
        have h1 : b.length ≠ 1 := by
          intro h; match b, h with | [y], _ => exact hb y rfl
        simp [oxItem, oxReadLength, depthLimit, h1,
          Nat.mod_eq_of_lt (show 128 + b.length < 256 by omega),
          show ¬ 128 + b.length < 128 by omega, show 128 + b.length < 192 by omega,
          show 128 + b.length ≤ 183 by omega, show depth < 1024 by omega]
      · rw [prefixFor_long hl]
        have hlol := length_toBE_le (n := b.length) (k := 4) (by simpa using hfit)
        have hrl := oxReadLength_complete (offset := 0x80) (b ++ rest) (by omega) hfit
        simp only [List.cons_append, List.append_assoc]
        simp only [oxItem, depthLimit, toNat_ofNat_of_lt (show 128 + 55 + (toBE b.length).length < 256 by omega)]
        simp only [show ¬ (1024 ≤ depth) by omega, ite_false,
          show ¬ (128 + 55 + (toBE b.length).length < 0x80) by omega,
          show 128 + 55 + (toBE b.length).length < 0xc0 by omega, ite_true, hrl]
        simp
        omega
  | .list items, fuel, depth, rest, hfit, hdepth, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOf] at hfuel; omega⟩
    simp only [Fits32] at hfit
    simp only [height, depthLimit] at hdepth
    obtain ⟨hlen, hfitl⟩ := hfit
    have ih := oxList_encodeList items fuel (depth + 1) rest hfitl
      (by simp only [depthLimit]; omega) (by simp [fuelOf] at hfuel; omega)
    unfold encode
    by_cases hl : (encodeList items).length < 56
    · rw [length_prefixFor_short hl]
      simp [oxItem, oxReadLength, depthLimit, ih,
        Nat.mod_eq_of_lt (show 192 + (encodeList items).length < 256 by omega),
        show ¬ 192 + (encodeList items).length < 128 by omega,
        show ¬ 192 + (encodeList items).length < 192 by omega,
        show 192 + (encodeList items).length ≤ 247 by omega, show depth < 1024 by omega]
    · rw [prefixFor_long hl]
      have hlol := length_toBE_le (n := (encodeList items).length) (k := 4) (by simpa using hlen)
      have hrl := oxReadLength_complete (offset := 0xc0) (encodeList items ++ rest) (by omega) hlen
      simp only [List.cons_append, List.append_assoc]
      simp only [oxItem, depthLimit,
        toNat_ofNat_of_lt (show 192 + 55 + (toBE (encodeList items).length).length < 256 by omega)]
      simp only [show ¬ (1024 ≤ depth) by omega, ite_false,
        show ¬ (192 + 55 + (toBE (encodeList items).length).length < 0x80) by omega,
        show ¬ (192 + 55 + (toBE (encodeList items).length).length < 0xc0) by omega, hrl]
      simp [ih]

theorem oxList_encodeList : ∀ (items : List Item) (fuel depth : Nat) (rest : List UInt8),
    Fits32List items → depth + heightList items ≤ depthLimit → fuelOfList items ≤ fuel →
    oxList fuel depth (encodeList items).length (encodeList items ++ rest) = some (items, rest)
  | [], fuel, depth, rest, _, _, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOfList] at hfuel; omega⟩
    simp [encodeList, oxList]
  | x :: xs, fuel, depth, rest, hfit, hdepth, hfuel => by
    obtain ⟨fuel, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [fuelOfList] at hfuel; omega⟩
    simp only [Fits32List] at hfit
    simp only [fuelOfList] at hfuel
    simp only [heightList] at hdepth
    have h1 := oxItem_encode x fuel depth (encodeList xs ++ rest) hfit.1 (by omega) (by omega)
    have h2 := oxList_encodeList xs fuel depth rest hfit.2 (by omega) (by omega)
    have hpos := length_encode_pos x
    simp only [encodeList, List.append_assoc, oxList, List.length_append]
    split
    · omega
    rw [h1]
    dsimp only
    simp only [List.length_append]
    split
    · omega
    rw [show (encode x).length + (encodeList xs).length -
        ((encode x).length + ((encodeList xs).length + rest.length) -
          ((encodeList xs).length + rest.length)) = (encodeList xs).length by omega, h2]
    rfl
end

end OxProofs.Rlp

namespace OxProofs.Rlp

theorem oxReadLength_short {p offset : Nat} (r : List UInt8) (h : p ≤ offset + 55) :
    oxReadLength p offset r = some (p - offset, r) := by
  simp [oxReadLength, h]

theorem oxDecode_sound : ∀ fuel,
    (∀ depth bs x rest, oxItem fuel depth bs = some (x, rest) →
      bs = encode x ++ rest ∧ Fits32 x ∧ depth + height x ≤ depthLimit) ∧
    (∀ depth rem bs xs rest, oxList fuel depth rem bs = some (xs, rest) →
      bs = encodeList xs ++ rest ∧ (encodeList xs).length = rem ∧ Fits32List xs ∧
      (heightList xs = 0 ∨ depth + heightList xs ≤ depthLimit))
  | 0 => by simp [oxItem, oxList]
  | fuel + 1 => by
    obtain ⟨ihI, ihL⟩ := oxDecode_sound fuel
    constructor
    · intro depth bs x rest h
      simp only [oxItem] at h
      split at h
      · cases h
      rename_i hdepth
      simp only [depthLimit] at hdepth
      match bs with
      | [] => simp at h
      | p :: r =>
        have hp := UInt8.toNat_lt p
        simp only at h
        split at h
        · rename_i hp1
          cases h
          simp [encode_bytes_single_lt hp1, Fits32, height, depthLimit]; omega
        split at h
        · rename_i hp1 hp2
          split at h
          · cases h
          rename_i len r' hrl
          split at h
          · cases h
          split at h
          · cases h
          rename_i hr h1
          cases h
          refine ⟨?_, ?_, by simp [height, depthLimit]; omega⟩
          · by_cases hs : p.toNat ≤ 0x80 + 55
            · rw [oxReadLength_short r hs] at hrl
              simp only [Option.some.injEq, Prod.mk.injEq] at hrl
              obtain ⟨rfl, rfl⟩ := hrl
              by_cases hl1 : p.toNat - 0x80 = 1
              · cases r with
                | nil => simp at hr; omega
                | cons c cs =>
                  rw [hl1] at h1 ⊢
                  simp at h1 ⊢
                  rw [encode_bytes_single_ge (by omega), ofNat_toNat_eq (p := p) (by omega)]
                  simp
              · have hlen : (r.take (p.toNat - 0x80)).length = p.toNat - 0x80 := by simp; omega
                rw [encode_bytes_ne_one (by rw [hlen]; omega), hlen,
                  length_prefixFor_short (by omega), ofNat_toNat_eq (p := p) (by omega)]
                simp
            · obtain ⟨hn1, hn4, hnr, ht, hr', h56, h32⟩ := oxReadLength_long (by omega) hrl
              have hlen : (r'.take len).length = len := by
                simp only [List.length_take]; omega
              have htl : (toBE len).length = p.toNat - 0x80 - 55 := by
                rw [ht]; simp; omega
              rw [encode_bytes_ne_one (by rw [hlen]; omega), hlen, prefixFor_long (by omega), htl,
                ofNat_toNat_eq (p := p) (by omega), ht, hr']
              simp only [List.cons_append, List.append_assoc, List.take_append_drop]
          · simp only [Fits32]
            by_cases hs : p.toNat ≤ 0x80 + 55
            · rw [oxReadLength_short r hs] at hrl
              simp only [Option.some.injEq, Prod.mk.injEq] at hrl
              obtain ⟨rfl, rfl⟩ := hrl; simp; omega
            · obtain ⟨-, -, -, -, hr', -, h32⟩ := oxReadLength_long (by omega) hrl
              simp; omega
        · rename_i hp1 hp2
          split at h
          · cases h
          rename_i len r' hrl
          obtain ⟨⟨items', rest'⟩, hdec, hx⟩ := Option.map_eq_some_iff.mp h
          simp only [Prod.mk.injEq] at hx
          obtain ⟨rfl, rfl⟩ := hx
          obtain ⟨hbody, hlen, hfit, hh⟩ := ihL _ _ _ _ _ hdec
          refine ⟨?_, ?_, ?_⟩
          · by_cases hs : p.toNat ≤ 0xc0 + 55
            · rw [oxReadLength_short r hs] at hrl
              simp only [Option.some.injEq, Prod.mk.injEq] at hrl
              obtain ⟨rfl, rfl⟩ := hrl
              rw [encode_list, hlen, length_prefixFor_short (by omega),
                ofNat_toNat_eq (p := p) (by omega), hbody]
              simp
            · obtain ⟨hn1, hn4, hnr, ht, hr', h56, h32⟩ := oxReadLength_long (by omega) hrl
              have htl : (toBE len).length = p.toNat - 0xc0 - 55 := by
                rw [ht]; simp; omega
              rw [encode_list, hlen, prefixFor_long (by omega), htl,
                ofNat_toNat_eq (p := p) (by omega), ht]
              simp only [List.cons_append, List.append_assoc, ← hbody, hr', List.take_append_drop]
          · simp only [Fits32]
            refine ⟨?_, hfit⟩
            by_cases hs : p.toNat ≤ 0xc0 + 55
            · rw [oxReadLength_short r hs] at hrl
              simp only [Option.some.injEq, Prod.mk.injEq] at hrl
              obtain ⟨rfl, rfl⟩ := hrl; omega
            · obtain ⟨-, -, -, -, -, -, h32⟩ := oxReadLength_long (by omega) hrl
              omega
          · simp only [height, depthLimit] at hh ⊢; omega
    · intro depth rem bs xs rest h
      simp only [oxList] at h
      split at h
      · rename_i h0
        cases h
        simp [encodeList, Fits32List, heightList, h0]
      split at h
      · cases h
      rename_i y r1 hy
      split at h
      · cases h
      rename_i hc
      obtain ⟨⟨ys', rest'⟩, hys, hx⟩ := Option.map_eq_some_iff.mp h
      simp only [Prod.mk.injEq] at hx
      obtain ⟨rfl, rfl⟩ := hx
      obtain ⟨h1, hf1, hd1⟩ := ihI _ _ _ _ hy
      obtain ⟨h2, hl2, hf2, hd2⟩ := ihL _ _ _ _ _ hys
      subst h1
      simp only [List.length_append] at hc hl2
      refine ⟨by rw [h2]; simp [encodeList], ?_, ⟨hf1, hf2⟩, ?_⟩
      · simp only [encodeList, List.length_append]; omega
      · simp only [heightList, depthLimit] at hd1 hd2 ⊢; omega

/-- Ox's decoder accepts exactly what the specification accepts, apart from
the empty input (which Ox decodes to the empty byte string), payloads of
`2^32` bytes or more, and nesting deeper than 1024. -/
theorem oxDecode_iff {bs : List UInt8} {x : Item} :
    oxDecode bs = some x ↔
      (bs = [] ∧ x = .bytes []) ∨ (decode bs = some x ∧ Fits32 x ∧ height x ≤ depthLimit) := by
  constructor
  · intro h
    unfold oxDecode at h
    split at h
    · rename_i hbs; cases h; exact .inl ⟨hbs, rfl⟩
    · split at h
      · rename_i y hy
        cases h
        obtain ⟨he, hf, hd⟩ := (oxDecode_sound _).1 _ _ _ _ hy
        simp only [List.append_nil] at he
        refine .inr ⟨?_, hf, by omega⟩
        rw [he]; exact decode_encode (Fits32.wf _ hf)
      · cases h
  · rintro (⟨rfl, rfl⟩ | ⟨h, hf, hd⟩)
    · simp [oxDecode]
    · have he := (encode_decode h).1
      have hne : bs ≠ [] := by rintro rfl; simp [decode_nil] at h
      unfold oxDecode
      simp only [hne, ite_false]
      have := oxItem_encode x (2 * bs.length + 1) 0 [] hf (by omega)
        (by have := fuelOf_le x; rw [he] at this; omega)
      rw [List.append_nil, he] at this
      rw [this]

/-- Apart from the empty input, Ox accepts only canonical encodings: two inputs
it decodes to the same item are the same bytes. -/
theorem oxDecode_unique {bs bs' : List UInt8} {x : Item} (hne : bs ≠ []) (hne' : bs' ≠ [])
    (h : oxDecode bs = some x) (h' : oxDecode bs' = some x) : bs = bs' := by
  rcases oxDecode_iff.mp h with ⟨rfl, -⟩ | ⟨h, -⟩
  · exact absurd rfl hne
  rcases oxDecode_iff.mp h' with ⟨rfl, -⟩ | ⟨h', -⟩
  · exact absurd rfl hne'
  exact encoding_unique h h'

/-- Ox's decoder never holds more than its input. -/
theorem oxDecode_cost {bs : List UInt8} {x : Item} (h : oxDecode bs = some x) :
    cost x ≤ max 1 bs.length := by
  rcases oxDecode_iff.mp h with ⟨rfl, rfl⟩ | ⟨h, -⟩
  · simp [cost]
  · have := decode_cost h; omega

/-- Ox decodes what it encodes: on items within its limits, `Rlp.toBytes`
inverts the specification's encoding. -/
theorem oxDecode_encode {x : Item} (hf : Fits32 x) (hd : height x ≤ depthLimit) :
    oxDecode (encode x) = some x :=
  oxDecode_iff.mpr (.inr ⟨decode_encode (Fits32.wf _ hf), hf, hd⟩)

end OxProofs.Rlp
