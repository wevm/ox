import OxProofs.Abi.Lemmas

/-!
# ABI encoding: sizes and the round trip

Properties of the spec's `enc` (Solidity ABI spec, "Formal Specification of
the Encoding"):

* `enc_length_static`: a static type's encoding is exactly `headSize` bytes,
  so "`len(enc(X))` depends on the value of `X` if and only if the type of `X`
  is dynamic" holds for the static half.
* `enc_length_mod32`: every encoding is a whole number of 32-byte words.
* `dec_enc` / `decode_encode`: decoding an encoding returns the value, for every
  well-typed value, wherever the encoding sits in a larger input (this is what
  makes the head/tail offsets work for nested tuples and arrays).
-/

namespace OxProofs.Abi

theorem headSize_dynamic {t : Ty} (h : t.dynamic = true) : t.headSize = 32 := by
  cases t with
  | array t k => simp_all [Ty.headSize, Ty.dynamic]
  | tuple ts => simp_all [Ty.headSize, Ty.dynamic]
  | _ => rfl

theorem anyDynamic_replicate_false {t : Ty} (h : t.dynamic = false) (k : Nat) :
    Ty.anyDynamic (List.replicate k t) = false := by
  induction k with
  | zero => rfl
  | succ k ih => simp [List.replicate, Ty.anyDynamic, h, ih]

theorem headSizes_replicate (t : Ty) (k : Nat) :
    Ty.headSizes (List.replicate k t) = k * t.headSize := by
  induction k with
  | zero => simp [Ty.headSizes]
  | succ k ih => simp [List.replicate, Ty.headSizes, ih, Nat.succ_mul]; omega

theorem WTs.length : ∀ {ts : List Ty} {vs : List Val}, WTs ts vs → vs.length = ts.length
  | _, _, .nil => rfl
  | _, _, .cons _ h => by simp [WTs.length h]

mutual
theorem enc_length_static : ∀ {t : Ty} {v : Val}, WT t v → t.dynamic = false →
    (enc t v).length = t.headSize
  | _, _, .uint .., _ => by simp [enc, Ty.headSize, word_length]
  | _, _, .int .., _ => by simp [enc, Ty.headSize, word_length]
  | _, _, .address _, _ => by simp [enc, Ty.headSize, word_length]
  | _, _, .bool, _ => by simp [enc, Ty.headSize, word_length]
  | _, _, .fixedBytes h0 h32 hl, _ => by
    simp only [enc, Ty.headSize, padRight_length, hl]
    rcases Nat.lt_or_eq_of_le h32 with h | h
    · rw [Nat.mod_eq_of_lt h, Nat.mod_eq_of_lt (show 32 - _ < 32 by omega)]; omega
    · subst h; rfl
  | _, _, .bytes, hd => by simp [Ty.dynamic] at hd
  | _, _, .string, hd => by simp [Ty.dynamic] at hd
  | _, _, .dynArray .., hd => by simp [Ty.dynamic] at hd
  | _, _, .array (t := t) (k := k) h, hd => by
    simp only [Ty.dynamic] at hd
    simp only [enc, Ty.headSize, hd, List.length_append, encParts_length h,
      encParts_tail_static h (anyDynamic_replicate_false hd k), headSizes_replicate]
    simp
  | _, _, .tuple (ts := ts) h, hd => by
    simp only [Ty.dynamic] at hd
    simp only [enc, Ty.headSize, hd, List.length_append, encParts_length h,
      encParts_tail_static h hd]
    simp

theorem encParts_length : ∀ {ts : List Ty} {vs : List Val}, WTs ts vs → ∀ {off : Nat},
    (encParts ts vs off).1.length = Ty.headSizes ts
  | _, _, .nil, _ => by simp [encParts, Ty.headSizes]
  | _, _, .cons (t := t) hv hvs, off => by
    by_cases hd : t.dynamic = true
    · simp [encParts, hd, Ty.headSizes, word_length, encParts_length hvs, headSize_dynamic hd]
    · have hd' : t.dynamic = false := by simpa using hd
      simp [encParts, hd', Ty.headSizes, encParts_length hvs, enc_length_static hv hd']

theorem encParts_tail_static : ∀ {ts : List Ty} {vs : List Val}, WTs ts vs →
    Ty.anyDynamic ts = false → ∀ {off : Nat}, (encParts ts vs off).2 = []
  | _, _, .nil, _, _ => by simp [encParts]
  | _, _, .cons (t := t) _ hvs, hd, off => by
    simp only [Ty.anyDynamic, Bool.or_eq_false_iff] at hd
    simp [encParts, hd.1, encParts_tail_static hvs hd.2]
end

mutual
theorem enc_length_mod32 : ∀ {t : Ty} {v : Val}, WT t v → (enc t v).length % 32 = 0
  | _, _, .uint .. => by simp [enc, word_length]
  | _, _, .int .. => by simp [enc, word_length]
  | _, _, .address _ => by simp [enc, word_length]
  | _, _, .bool => by simp [enc, word_length]
  | _, _, .fixedBytes .. => by simp [enc, padRight_length_mod]
  | _, _, .bytes => by have := padRight_length_mod ‹_›; simp [enc, word_length]; omega
  | _, _, .string => by have := padRight_length_mod ‹_›; simp [enc, word_length]; omega
  | _, _, .array (t := t) (k := k) h => by
    have := encParts_mod32 h (off := Ty.headSizes (List.replicate k t))
    simp only [enc, List.length_append]; omega
  | _, _, .dynArray (t := t) (vs := vs) _ h => by
    have := encParts_mod32 h (off := Ty.headSizes (List.replicate vs.length t))
    simp only [enc, List.length_append, word_length]; omega
  | _, _, .tuple (ts := ts) h => by
    have := encParts_mod32 h (off := Ty.headSizes ts)
    simp only [enc, List.length_append]; omega

theorem encParts_mod32 : ∀ {ts : List Ty} {vs : List Val}, WTs ts vs → ∀ {off : Nat},
    (encParts ts vs off).1.length % 32 = 0 ∧ (encParts ts vs off).2.length % 32 = 0
  | _, _, .nil, _ => by simp [encParts]
  | _, _, .cons (t := t) (v := v) hv hvs, off => by
    have h1 := enc_length_mod32 hv
    by_cases hd : t.dynamic = true
    · have := encParts_mod32 hvs (off := off + (enc t v).length)
      simp [encParts, hd, word_length]; omega
    · have := encParts_mod32 hvs (off := off)
      simp [encParts, hd]; omega
end

theorem depth_le_of_mem_replicate {t t' : Ty} {k : Nat} (h : t' ∈ List.replicate k t) :
    t' = t := (List.mem_replicate.mp h).2

theorem depths_mem {ts : List Ty} {t : Ty} (h : t ∈ ts) : t.depth ≤ Ty.depths ts := by
  induction ts with
  | nil => cases h
  | cons t' ts ih =>
    simp only [Ty.depths]
    rcases List.mem_cons.mp h with rfl | h
    · omega
    · have := ih h; omega

/-- Two's complement of an in-range `int<M>`: the encoded word reads back as
the value (spec: "`int<M>`: `enc(X)` is the big-endian two's complement encoding
of `X`, padded on the higher-order (left) side with `0xff` bytes for negative
`X` and with zero-bytes for non-negative `X`"). -/
theorem toSigned_word {m : Nat} {i : Int} (hm : 0 < m) (hm' : m ≤ 256)
    (h1 : -(2 ^ (m - 1) : Int) ≤ i) (h2 : i < 2 ^ (m - 1)) :
    (i % 2 ^ 256).toNat < 2 ^ 256 ∧ toSigned (i % 2 ^ 256).toNat = i := by
  have hp : (2 : Int) ^ (m - 1) ≤ 2 ^ 255 := by
    have := Nat.pow_le_pow_right (show 0 < 2 by decide) (show m - 1 ≤ 255 by omega)
    exact_mod_cast this
  generalize (2 : Int) ^ (m - 1) = A at *
  unfold toSigned
  refine ⟨by omega, ?_⟩
  split <;> omega

theorem decRep_eq (d : Ty → Bytes → Nat → Option Val) (t : Ty) (n : Nat) (buf : Bytes)
    (p h : Nat) : decRep d t n buf p h = decList d (List.replicate n t) buf p h := by
  induction n generalizing h with
  | zero => rfl
  | succ n ih => simp [decRep, decList, List.replicate, ih]

theorem Loc.congr {buf : Bytes} {p q : Nat} {xs : Bytes} (h : Loc buf p xs) (e : p = q) :
    Loc buf q xs := e ▸ h

theorem pow_le_256 {m : Nat} (h : m ≤ 256) : 2 ^ m ≤ 2 ^ 256 :=
  Nat.pow_le_pow_right (by decide) h

mutual
/-- Decoding the encoding of a well-typed value returns the value, wherever the
encoding sits in the input, as long as the input is shorter than `2^256` bytes
(so that every offset fits a word) and the fuel covers the type's depth. -/
theorem dec_enc : ∀ {t : Ty} {v : Val}, WT t v → ∀ (fuel : Nat) (buf : Bytes) (p : Nat),
    t.depth ≤ fuel → buf.length < 2 ^ 256 → Loc buf p (enc t v) → dec fuel t buf p = some v
  | _, _, .uint (m := m) (n := n) _ hm _ hn, fuel, buf, p, hf, _, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    have h256 : n < 2 ^ 256 := Nat.lt_of_lt_of_le hn (pow_le_256 hm)
    simp [dec, Loc.wordAt hl h256, decWord, hn]
  | _, _, .address (n := n) hn, fuel, buf, p, hf, _, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    have h256 : n < 2 ^ 256 := Nat.lt_of_lt_of_le hn (pow_le_256 (by decide))
    simp [dec, Loc.wordAt hl h256, decWord, hn]
  | _, _, .bool (b := b), fuel, buf, p, hf, _, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    cases b
    · simp [dec, Loc.wordAt hl (show 0 < 2 ^ 256 by decide), decWord]
    · simp [dec, Loc.wordAt hl (show 1 < 2 ^ 256 by decide), decWord]
  | _, _, .int (m := m) (i := i) hm hm' _ h1 h2, fuel, buf, p, hf, _, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    obtain ⟨hlt, hs⟩ := toSigned_word hm hm' h1 h2
    simp only [enc] at hl
    simp only [dec, Loc.wordAt hl hlt, Option.bind_eq_bind, Option.bind_some, decWord, hs]
    simp [h1, h2]
  | _, _, .fixedBytes (m := m) (bs := bs) h0 h32 hlen, fuel, buf, p, hf, _, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hr := hl.readN
    have hplen : (padRight bs).length = 32 := by
      rw [padRight_length, hlen]
      rcases Nat.lt_or_eq_of_le h32 with h | h
      · rw [Nat.mod_eq_of_lt h, Nat.mod_eq_of_lt (show 32 - _ < 32 by omega)]; omega
      · subst h; rfl
    rw [hplen] at hr
    simp only [dec, hr, Option.bind_eq_bind, Option.bind_some]
    have hd : (padRight bs).drop m = List.replicate ((32 - bs.length % 32) % 32) 0 := by
      simp [padRight, ← hlen]
    have ht : (padRight bs).take m = bs := by simp [padRight, ← hlen]
    rw [hd, ht]
    simp
  | _, _, .bytes (bs := bs), fuel, buf, p, hf, hb, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hle := hl.le
    have hlt : bs.length < 2 ^ 256 := by simp [padRight_length] at hle; omega
    have hw := Loc.wordAt hl.left hlt
    have hr := (Loc.left (hl.right.congr (by simp [word_length]) : Loc buf (p + 32) (bs ++ _))).readN
    simp [dec, hw, hr]
  | _, _, .string (bs := bs), fuel, buf, p, hf, hb, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hle := hl.le
    have hlt : bs.length < 2 ^ 256 := by simp [padRight_length] at hle; omega
    have hw := Loc.wordAt hl.left hlt
    have hr := (Loc.left (hl.right.congr (by simp [word_length]) : Loc buf (p + 32) (bs ++ _))).readN
    simp [dec, hw, hr]
  | _, _, .array (t := t) (k := k) (vs := vs) h, fuel, buf, p, hf, hb, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hdl := decList_enc h f buf p 0 (Ty.headSizes (List.replicate k t))
      (fun t' ht' => by
        rw [depth_le_of_mem_replicate ht']; simp [Ty.depth] at hf; omega) hb
      (hl.left.congr (by simp))
      (hl.right.congr (by rw [encParts_length h]))
    simp [dec, decRep_eq, hdl]
  | _, _, .dynArray (t := t) (vs := vs) hlen h, fuel, buf, p, hf, hb, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hw := Loc.wordAt hl.left hlen
    have hr := hl.right
    have hdl := decList_enc h f buf (p + 32) 0 (Ty.headSizes (List.replicate vs.length t))
      (fun t' ht' => by
        rw [depth_le_of_mem_replicate ht']; simp [Ty.depth] at hf; omega) hb
      (hr.left.congr (by simp [word_length]))
      (hr.right.congr (by rw [encParts_length h, word_length]))
    simp [dec, decRep_eq, hw, hdl]
  | _, _, .tuple (ts := ts) (vs := vs) h, fuel, buf, p, hf, hb, hl => by
    obtain ⟨f, rfl⟩ : ∃ f, fuel = f + 1 := ⟨fuel - 1, by simp [Ty.depth] at hf; omega⟩
    simp only [enc] at hl
    have hdl := decList_enc h f buf p 0 (Ty.headSizes ts)
      (fun t' ht' => by have := depths_mem ht'; simp [Ty.depth] at hf; omega) hb
      (hl.left.congr (by simp))
      (hl.right.congr (by rw [encParts_length h]))
    simp [dec, hdl]

/-- The tuple case of `dec_enc`: the components from head offset `h` on decode
from their heads and tails. -/
theorem decList_enc : ∀ {ts : List Ty} {vs : List Val}, WTs ts vs →
    ∀ (fuel : Nat) (buf : Bytes) (p h off : Nat), (∀ t ∈ ts, t.depth ≤ fuel) →
    buf.length < 2 ^ 256 → Loc buf (p + h) (encParts ts vs off).1 →
    Loc buf (p + off) (encParts ts vs off).2 → decList (dec fuel) ts buf p h = some vs
  | _, _, .nil, _, _, _, _, _, _, _, _, _ => by simp [decList]
  | _, _, .cons (t := t) (v := v) (ts := ts) hv hvs, fuel, buf, p, h, off, hf, hb, hH, hT => by
    have hft : t.depth ≤ fuel := hf t (by simp)
    have hfs : ∀ t' ∈ ts, t'.depth ≤ fuel := fun t' ht' => hf t' (by simp [ht'])
    by_cases hd : t.dynamic = true
    · simp only [encParts, hd, ite_true] at hH hT
      have hoff : off < 2 ^ 256 := by have := hT.le; omega
      have hw := Loc.wordAt hH.left hoff
      have hv' := dec_enc hv fuel buf (p + off) hft hb hT.left
      have hrest := decList_enc hvs fuel buf p (h + t.headSize) (off + (enc t v).length) hfs hb
        (hH.right.congr (by rw [word_length, headSize_dynamic hd]; omega))
        (hT.right.congr (by omega))
      simp [decList, hd, hw, hv', hrest]
    · have hd' : t.dynamic = false := by simpa using hd
      simp only [encParts, hd', Bool.false_eq_true, ite_false] at hH hT
      have hv' := dec_enc hv fuel buf (p + h) hft hb hH.left
      have hrest := decList_enc hvs fuel buf p (h + t.headSize) off hfs hb
        (hH.right.congr (by rw [enc_length_static hv hd']; omega)) hT
      simp [decList, hd', hv', hrest]
end

/-- `decode (encode v) = some v` for every well-typed parameter list whose
encoding is shorter than `2^256` bytes. -/
theorem decode_encode {ts : List Ty} {vs : List Val} (h : WTs ts vs)
    (hb : (encode ts vs).length < 2 ^ 256) : decode ts (encode ts vs) = some vs := by
  unfold decode
  have hl : Loc (encode ts vs) 0 (encode ts vs) := ⟨[], [], by simp, rfl⟩
  unfold encode encTuple at *
  exact decList_enc h _ _ 0 0 (Ty.headSizes ts) (fun t ht => depths_mem ht) hb
    hl.left (hl.right.congr (by rw [encParts_length h]))

end OxProofs.Abi
