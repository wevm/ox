import Std.Tactic.BVDecide
import Plausible

/-!
# Base64 (RFC 4648 §4, §5)

The spec: RFC 4648 §4 (alphabet of Table 1, 24-bit groups as four 6-bit
groups, `=` padding to a multiple of four characters, §3.2), §5 (the
URL-and-filename-safe alphabet of Table 2, `-` and `_` for 62 and 63), §3.3
(non-alphabet characters are rejected), and §3.5 (canonical encoding: the pad
bits of a final partial group are zero; "decoders MAY chose to reject an
encoding if the pad bits have not been set to zero"). `decode` below is the
strict reading that rejects anything §3.2–§3.5 does not produce.

Ox's code (`src/core/internal/codec/base64.ts`) is modelled by the
`oxEncode_*` lemmas (`fromBytesLoop`'s 24-bit arithmetic) and `oxDecode` (`toBytes` +
`toBytesLoop`'s 6-bit accumulator). Ox's decoder is deliberately lenient:
it accepts either alphabet (even mixed), padding or none, too little padding,
and non-zero pad bits. The vectors record both verdicts.

Proved: `decode_encode` (strict round-trip for both alphabets, padded and not);
`oxEncode_group`/`oxEncode_tail1`/`oxEncode_tail2` (`bv_decide`: Ox's shifts and
masks compute the spec's 6-bit groups); `oxDecode_group` (`bv_decide`: four
sextets through Ox's accumulator, from any accumulator with no pending bits,
give the spec's three bytes and leave no pending bits). Not proved: that the
whole `oxDecode` agrees with `decode` on every strictly valid input; that is a
`plausible` property at the end of this file and is checked on the vectors.
-/

namespace OxProofs.Primitives.Base64

/-- RFC 4648 Table 1 (§4), or Table 2 (§5) when `url`. -/
def alphabet (url : Bool) : List Char :=
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".toList ++
    (if url then ['-', '_'] else ['+', '/'])

/-- The character for a 6-bit value. -/
def char (url : Bool) (v : Nat) : Char := (alphabet url).getD v 'A'

/-- The 6-bit value of a character in the given alphabet. -/
def value (url : Bool) (c : Char) : Option Nat := (alphabet url).idxOf? c

theorem value_char : ∀ url : Bool, ∀ v : Fin 64, value url (char url v.val) = some v.val := by
  decide +kernel

theorem value_ne_pad : ∀ url : Bool, value url '=' = none := by decide

/-- §4: each 24-bit group (three bytes, first byte most significant) is four
6-bit groups; a final 8-bit group is padded with four zero bits to two 6-bit
groups, a final 16-bit group with two zero bits to three. -/
def sextets : List Nat → List Nat
  | b0 :: b1 :: b2 :: rest =>
    let n := 65536 * b0 + 256 * b1 + b2
    [n / 262144, n / 4096 % 64, n / 64 % 64, n % 64] ++ sextets rest
  | [b0] => [b0 / 4, b0 % 4 * 16]
  | [b0, b1] => [b0 / 4, b0 % 4 * 16 + b1 / 16, b1 % 16 * 4]
  | [] => []

/-- The inverse of `sextets` on canonical input (§3.5: pad bits zero). -/
def unsextets : List Nat → Option (List Nat)
  | s0 :: s1 :: s2 :: s3 :: rest => do
    let n := 262144 * s0 + 4096 * s1 + 64 * s2 + s3
    let tail ← unsextets rest
    pure ([n / 65536, n / 256 % 256, n % 256] ++ tail)
  | [s0, s1] => if s1 % 16 = 0 then some [4 * s0 + s1 / 16] else none
  | [s0, s1, s2] =>
    if s2 % 4 = 0 then some [4 * s0 + s1 / 16, s1 % 16 * 16 + s2 / 4] else none
  | [_] => none
  | [] => some []

/-- §3.2: the number of `=` that make the length a multiple of four. -/
def padCount (n : Nat) : Nat := (4 - n % 4) % 4

/-- Encoding: the 6-bit groups as characters, then `=` padding if `pad`. -/
def encode (url pad : Bool) (bs : List UInt8) : List Char :=
  let body := (sextets (bs.map UInt8.toNat)).map (char url)
  body ++ (if pad then List.replicate (padCount body.length) '=' else [])

/-- Strict decoding: with `pad`, the input is a multiple of four characters
ending in exactly the padding §3.2 prescribes; without, it has no `=`. Every
other character must be in the alphabet (§3.3), and the pad bits zero (§3.5). -/
def decode (url pad : Bool) (s : List Char) : Option (List UInt8) := do
  let k := (s.reverse.takeWhile (· = '=')).length
  let body := s.take (s.length - k)
  if pad then
    if s.length % 4 ≠ 0 ∨ k ≠ padCount body.length then none
  else if k ≠ 0 then none
  let vs ← body.mapM (value url)
  let bytes ← unsextets vs
  pure (bytes.map Nat.toUInt8)

theorem unsextets_sextets (bs : List Nat) (h : ∀ b ∈ bs, b < 256) :
    unsextets (sextets bs) = some bs := by
  induction bs using sextets.induct with
  | case1 b0 b1 b2 rest ih =>
    have h0 := h b0 (by simp)
    have h1 := h b1 (by simp)
    have h2 := h b2 (by simp)
    simp only [sextets, List.cons_append, List.nil_append, unsextets]
    rw [ih (fun b hb => h b (by simp [hb]))]
    simp only [Option.bind_eq_bind, Option.bind_some, Option.pure_def, Option.some.injEq,
      List.cons_append, List.nil_append, List.cons.injEq, and_true]
    omega
  | case2 b0 =>
    have := h b0 (by simp)
    simp only [sextets, unsextets]
    split
    · simp only [Option.some.injEq, List.cons.injEq, and_true]; omega
    · omega
  | case3 b0 b1 =>
    have := h b0 (by simp)
    have := h b1 (by simp)
    simp only [sextets, unsextets]
    split
    · simp only [Option.some.injEq, List.cons.injEq, and_true]; omega
    · omega
  | case4 => rfl

theorem sextets_lt (bs : List Nat) (h : ∀ b ∈ bs, b < 256) : ∀ s ∈ sextets bs, s < 64 := by
  induction bs using sextets.induct with
  | case1 b0 b1 b2 rest ih =>
    have h0 := h b0 (by simp)
    have h1 := h b1 (by simp)
    have h2 := h b2 (by simp)
    intro s hs
    simp only [sextets, List.cons_append, List.nil_append, List.mem_cons] at hs
    rcases hs with rfl | rfl | rfl | rfl | hs
    · omega
    · omega
    · omega
    · omega
    · exact ih (fun b hb => h b (by simp [hb])) s hs
  | case2 b0 =>
    have := h b0 (by simp)
    intro s hs; simp [sextets] at hs; omega
  | case3 b0 b1 =>
    have := h b0 (by simp)
    have := h b1 (by simp)
    intro s hs; simp [sextets] at hs; omega
  | case4 => simp [sextets]

private theorem mapM_value_char (url : Bool) (l : List Nat) (h : ∀ s ∈ l, s < 64) :
    (l.map (char url)).mapM (value url) = some l := by
  induction l with
  | nil => rfl
  | cons s l ih =>
    have hs := h s (by simp)
    simp only [List.map_cons, List.mapM_cons, value_char url ⟨s, hs⟩,
      ih (fun t ht => h t (by simp [ht]))]
    rfl

private theorem char_ne_pad (url : Bool) (v : Nat) (h : v < 64) : char url v ≠ '=' := by
  intro e
  have := value_char url ⟨v, h⟩
  simp only at this
  rw [e, value_ne_pad] at this
  cases this

private theorem takeWhile_pad (body : List Char) (k : Nat) (h : ∀ c ∈ body, c ≠ '=') :
    ((body ++ List.replicate k '=').reverse.takeWhile (· = '=')).length = k := by
  rw [List.reverse_append, List.reverse_replicate, List.takeWhile_append]
  have h1 : List.takeWhile (fun c => decide (c = '=')) (List.replicate k '=') =
      List.replicate k '=' := by
    induction k with
    | zero => rfl
    | succ k ih => simp [List.replicate_succ, List.takeWhile_cons, ih]
  rw [h1]
  simp only [List.length_replicate, ite_true, List.length_append]
  cases hb : body.reverse with
  | nil => simp
  | cons c t =>
    have : c ≠ '=' := h c (by rw [← List.mem_reverse, hb]; simp)
    simp [List.takeWhile_cons, this]

private theorem padCount_sextets (bs : List Nat) :
    (sextets bs).length % 4 ≠ 1 := by
  induction bs using sextets.induct with
  | case1 b0 b1 b2 rest ih => simp only [sextets, List.length_append]; simp; omega
  | case2 => simp [sextets]
  | case3 => simp [sextets]
  | case4 => simp [sextets]

/-- Strict decoding inverts encoding, for both alphabets, with and without
padding. -/
theorem decode_encode (url pad : Bool) (bs : List UInt8) :
    decode url pad (encode url pad bs) = some bs := by
  have hb : ∀ b ∈ bs.map UInt8.toNat, b < 256 := by
    intro b hb; simp only [List.mem_map] at hb; obtain ⟨x, _, rfl⟩ := hb; exact x.toNat_lt
  have hs := sextets_lt _ hb
  have hne : ∀ c ∈ (sextets (bs.map UInt8.toNat)).map (char url), c ≠ '=' := by
    intro c hc
    simp only [List.mem_map] at hc
    obtain ⟨v, hv, rfl⟩ := hc
    exact char_ne_pad url v (hs v hv)
  have hmod := padCount_sextets (bs.map UInt8.toNat)
  have hround : (bs.map UInt8.toNat).map Nat.toUInt8 = bs := by
    simp only [List.map_map]
    conv => rhs; rw [← List.map_id bs]
    apply List.map_congr_left
    intro b _
    simp
  unfold decode encode
  cases pad with
  | true =>
    simp only [ite_true, takeWhile_pad _ _ hne, List.length_append, List.length_replicate,
      Nat.add_sub_cancel, List.take_left' rfl, List.length_map]
    have : ((sextets (bs.map UInt8.toNat)).length + padCount (sextets (bs.map UInt8.toNat)).length)
        % 4 = 0 := by unfold padCount; omega
    simp only [this, ne_eq, not_true_eq_false, false_or, ite_false]
    simp [mapM_value_char url _ hs, unsextets_sextets _ hb, hround]
  | false =>
    have h0 := takeWhile_pad ((sextets (bs.map UInt8.toNat)).map (char url)) 0 hne
    simp only [List.replicate_zero, List.append_nil] at h0
    simp only [Bool.false_eq_true, ite_false, List.append_nil, h0, Nat.sub_zero, ne_eq,
      not_true_eq_false]
    rw [List.take_of_length_le (Nat.le_refl _)]
    simp [mapM_value_char url _ hs, unsextets_sextets _ hb, hround]

/-- `fromBytesLoop`, one full group:
`y = (v[j] << 16) + (v[j+1] << 8) + (v[j+2] | 0)`, then `y >> 18`,
`(y >> 12) & 0x3f`, `(y >> 6) & 0x3f`, `y & 0x3f`. -/
theorem oxEncode_group (b0 b1 b2 : UInt8) :
    let y := (b0.toUInt32 <<< 16) + (b1.toUInt32 <<< 8) + b2.toUInt32
    let n := 65536 * b0.toUInt32 + 256 * b1.toUInt32 + b2.toUInt32
    [y >>> 18, (y >>> 12) &&& 0x3f, (y >>> 6) &&& 0x3f, y &&& 0x3f]
      = [n / 262144, n / 4096 % 64, n / 64 % 64, n % 64] := by
  simp only [List.cons.injEq, and_true]
  bv_decide

/-- A final single byte: JS reads `v[j+1]` and `v[j+2]` as `undefined`, which
`<< 8` and `| 0` turn into 0; Ox keeps the first `k + 1 = 2` characters. -/
theorem oxEncode_tail1 (b0 : UInt8) :
    let y := b0.toUInt32 <<< 16
    [y >>> 18, (y >>> 12) &&& 0x3f] = [b0.toUInt32 / 4, b0.toUInt32 % 4 * 16] := by
  simp only [List.cons.injEq, and_true]
  bv_decide

/-- A final pair of bytes: Ox keeps the first 3 characters. -/
theorem oxEncode_tail2 (b0 b1 : UInt8) :
    let y := (b0.toUInt32 <<< 16) + (b1.toUInt32 <<< 8)
    [y >>> 18, (y >>> 12) &&& 0x3f, (y >>> 6) &&& 0x3f]
      = [b0.toUInt32 / 4, b0.toUInt32 % 4 * 16 + b1.toUInt32 / 16, b1.toUInt32 % 16 * 4] := by
  simp only [List.cons.injEq, and_true]
  bv_decide

/-- One character of `toBytesLoop`: `acc = (acc << 6) | v; bits += 6;` and,
once eight bits are pending, `bits -= 8; out = (acc >>> bits) & 0xff`. -/
def oxStep (st : UInt32 × Nat × List UInt8) (v : UInt32) : UInt32 × Nat × List UInt8 :=
  let (acc, bits, out) := st
  let acc := (acc <<< 6) ||| v
  let bits := bits + 6
  if bits ≥ 8 then (acc, bits - 8, out ++ [((acc >>> (bits - 8).toUInt32) &&& 0xff).toUInt8])
  else (acc, bits, out)

/-- Four sextets through Ox's accumulator, from any accumulator with no bits
pending, emit the spec's three bytes and leave none pending. -/
theorem oxDecode_group (acc s0 s1 s2 s3 : UInt32)
    (h0 : s0 < 64) (h1 : s1 < 64) (h2 : s2 < 64) (h3 : s3 < 64) :
    let n := 262144 * s0 + 4096 * s1 + 64 * s2 + s3
    [s0, s1, s2, s3].foldl oxStep (acc, 0, []) =
      (((((acc <<< 6 ||| s0) <<< 6 ||| s1) <<< 6 ||| s2) <<< 6 ||| s3), 0,
        [(n / 65536).toUInt8, (n / 256 % 256).toUInt8, (n % 256).toUInt8]) := by
  have e0 : (0 : Nat).toUInt32 = 0 := rfl
  have e2 : (2 : Nat).toUInt32 = 2 := rfl
  have e4 : (4 : Nat).toUInt32 = 4 := rfl
  simp only [List.foldl, oxStep]
  simp only [Nat.reduceAdd, ge_iff_le, Nat.reduceLeDiff, ite_false, Nat.le_refl, ite_true,
    Nat.reduceSub, Nat.lt_irrefl, Nat.not_le, Nat.reduceLT, List.nil_append, List.cons_append,
    Prod.mk.injEq, true_and, List.cons.injEq, and_true, e0, e2, e4]
  refine ⟨?_, ?_, ?_⟩ <;> (apply UInt8.toBitVec_inj.mp; simp only [UInt32.toBitVec_toUInt8]) <;>
    bv_decide

/-- `characterToInteger`: both alphabets' characters (Ox's decoders are
alphabet-agnostic), everything else invalid. -/
def oxValue (c : Char) : Option Nat :=
  match value false c with
  | some v => some v
  | none => if c = '-' then some 62 else if c = '_' then some 63 else none

/-- `toBytes`: strip every trailing `=`; reject a body of length `≡ 1 (mod 4)`
and more than two `=`; then `toBytesLoop`, which rejects `=` and non-alphabet
characters and emits a byte whenever eight bits are pending. -/
def oxDecode (s : List Char) : Option (List UInt8) := do
  let k := (s.reverse.takeWhile (· = '=')).length
  let body := s.take (s.length - k)
  if body.length % 4 = 1 ∨ k > 2 then none
  let vs ← body.mapM oxValue
  let (_, _, out) := vs.foldl (fun st v => oxStep st v.toUInt32) ((0 : UInt32), 0, [])
  pure out

/-
Not proved: Ox's lenient decoder returns the spec's bytes on every strict
encoding (both alphabets, padded or not). Property-tested here on each build;
`Plausible` reports a counterexample as an error.
-/
#eval Plausible.Testable.check
  (∀ (url pad : Bool) (bs : List UInt8), oxDecode (encode url pad bs) = some bs)

end OxProofs.Primitives.Base64
