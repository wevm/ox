import Std.Tactic.BVDecide
import OxProofs.Json

/-!
# Hex and Bytes: base16 byte strings and fixed-width integers

The spec is RFC 4648 §8 (base16: one byte is two digits, high nibble first,
decoding case-insensitive) with Ethereum's `0x` prefix, and two's complement for
signed integers as Solidity and the Yellow Paper (Appendix H, `SIGNEXTEND`) use
it: a `w`-byte word `v` denotes `v` if `v < 2^(8w−1)` and `v − 2^(8w)` otherwise.
Unsized integers use the execution-apis `QUANTITY` encoding: minimal digits,
`0x0` for zero.

Ox's code modelled here:
* `src/core/internal/codec/hex.ts`: `hexes` (encoding table), `nibbleTable`
  (decoding table with the `0xff` sentinel), and `hexToBytesLoop`'s
  branch-free validity check (`invalid |= hi | lo`, then `invalid & 0x80`).
  `oxDecode_eq` proves the loop decodes exactly the strings the spec accepts,
  to the spec's bytes.
* `Hex.fromNumber` / `Bytes.fromNumber` range checks and `Hex.toBigInt` /
  `Bytes.toBigInt` with `signed`: specified by `fromNumber` and `toBigInt`
  below; the vectors probe both sides of every range boundary.
-/

namespace OxProofs.Primitives.Hex

/-- RFC 4648 §8 digit for a nibble, in the lowercase form Ox emits. -/
def digit (n : Nat) : Char :=
  if n < 10 then Char.ofNat (48 + n) else Char.ofNat (87 + n)

/-- RFC 4648 §8 decoding of one digit, case-insensitive; `none` outside the
alphabet. Works on the UTF-16 code unit, as `charCodeAt` does. -/
def digitValue (c : Nat) : Option Nat :=
  if 48 ≤ c ∧ c ≤ 57 then some (c - 48)
  else if 97 ≤ c ∧ c ≤ 102 then some (c - 87)
  else if 65 ≤ c ∧ c ≤ 70 then some (c - 55)
  else none

/-- Every nibble round-trips through its digit. -/
theorem digitValue_digit : ∀ n : Fin 16, digitValue (digit n.val).toNat = some n.val := by
  decide +kernel

/-- Every code unit the decoder accepts is a digit, up to case. -/
theorem digit_digitValue : ∀ c : Fin 256, ∀ v, digitValue c.val = some v →
    v < 16 ∧ (digit v).toNat = (if 65 ≤ c.val ∧ c.val ≤ 70 then c.val + 32 else c.val) := by
  decide +kernel

theorem digitValue_lt {c v : Nat} (h : digitValue c = some v) : v < 16 := by
  unfold digitValue at h
  split at h
  · cases h; omega
  · split at h
    · cases h; omega
    · split at h
      · cases h; omega
      · cases h

/-- Code units above Latin-1 are never digits. -/
theorem digitValue_wide (c : Nat) (h : 256 ≤ c) : digitValue c = none := by
  simp only [digitValue]
  repeat (rw [ite_eq_right_of_eq_false _ _ (by simp; omega)])

/-- The spec encoding: `0x` and two digits per byte. -/
def encode (bs : List UInt8) : List Char :=
  ['0', 'x'] ++ bs.flatMap fun b => [digit (b.toNat / 16), digit (b.toNat % 16)]

/-- The spec decoding of the digits after `0x`: pairs of digits, high first. -/
def decodeDigits : List Nat → Option (List UInt8)
  | [] => some []
  | [_] => none
  | hi :: lo :: rest => do
    let h ← digitValue hi
    let l ← digitValue lo
    let tail ← decodeDigits rest
    pure ((16 * h + l).toUInt8 :: tail)

/-- The spec decoding: a `0x` prefix (lowercase `x`), then an even number of
digits. -/
def decode (s : List Char) : Option (List UInt8) :=
  match s with
  | '0' :: 'x' :: rest => decodeDigits (rest.map Char.toNat)
  | _ => none

theorem decodeByte : ∀ b : UInt8,
    (do let h ← digitValue (digit (b.toNat / 16)).toNat
        let l ← digitValue (digit (b.toNat % 16)).toNat
        pure (16 * h + l).toUInt8) = some b := by
  decide +kernel

/-- Decoding inverts encoding. -/
theorem decode_encode (bs : List UInt8) : decode (encode bs) = some bs := by
  simp only [decode, encode, List.cons_append, List.nil_append]
  induction bs with
  | nil => rfl
  | cons b bs ih =>
    have h := decodeByte b
    simp only [List.flatMap_cons, List.cons_append, List.nil_append, List.map_cons, decodeDigits]
    revert h ih
    cases digitValue (digit (b.toNat / 16)).toNat <;>
      cases digitValue (digit (b.toNat % 16)).toNat <;> simp_all

/-- `nibbleTable` of `codec/hex.ts`: `0xff` everywhere, then `'0'–'9'`, then
`'A'–'F'` and `'a'–'f'`; read with `?? 0xff` beyond its 256 entries. -/
def nibbleTable (c : Nat) : UInt8 :=
  if c < 256 then
    if 48 ≤ c ∧ c < 58 then (c - 48).toUInt8
    else if 65 ≤ c ∧ c < 71 then (c - 55).toUInt8
    else if 97 ≤ c ∧ c < 103 then (c - 87).toUInt8
    else 0xff
  else 0xff

/-- The table is the spec's digit decoding, with `0xff` for `none`. -/
theorem nibbleTable_spec (c : Nat) :
    nibbleTable c = match digitValue c with | some v => v.toUInt8 | none => 0xff := by
  by_cases h : c < 256
  · have : ∀ c : Fin 256, nibbleTable c.val =
        match digitValue c.val with | some v => v.toUInt8 | none => 0xff := by decide +kernel
    exact this ⟨c, h⟩
  · simp [nibbleTable, h, digitValue_wide c (by omega)]

/-- The fixed-width facts `hexToBytesLoop` relies on: bit 7 of
`hi | lo | invalid` is clear exactly when it is clear in all three, the
sentinel `0xff` sets it, a nibble does not, and for two nibbles
`(hi << 4) | lo` is `16·hi + lo`. Exhaustive over `UInt8` (`decide`), so
`oxDecode_eq` rests on no bit-blasting axiom. -/
theorem bit7_or2 : ∀ a b : UInt8, (a ||| b) &&& 0x80 = 0 ↔ a &&& 0x80 = 0 ∧ b &&& 0x80 = 0 := by
  decide +kernel

theorem bit7_or (a b c : UInt8) :
    (a ||| b ||| c) &&& 0x80 = 0 ↔ a &&& 0x80 = 0 ∧ b &&& 0x80 = 0 ∧ c &&& 0x80 = 0 := by
  rw [bit7_or2, bit7_or2, and_assoc]

theorem bit7_sentinel : (0xff : UInt8) &&& 0x80 ≠ 0 := by decide

theorem bit7_nibble : ∀ a : UInt8, a ≤ 0x0f → a &&& 0x80 = 0 := by decide +kernel

theorem nibble_combine : ∀ hi lo : UInt8, hi ≤ 0x0f → lo ≤ 0x0f →
    (hi <<< 4) ||| lo = 16 * hi + lo := by
  decide +kernel

/-- `hexToBytesLoop(value, length)` over the code units after `0x`, for an
even count of them: returns the accumulated `invalid` byte and the output
bytes. -/
def oxLoop : List Nat → UInt8 × List UInt8
  | hi :: lo :: rest =>
    let h := nibbleTable hi
    let l := nibbleTable lo
    let (invalid, out) := oxLoop rest
    (h ||| l ||| invalid, ((h <<< 4) ||| l) :: out)
  | _ => (0, [])

/-- `hexToBytes`: prefix check, odd-length check, then the loop and
`if (invalid & 0x80) throw`. -/
def oxDecode (s : List Char) : Option (List UInt8) :=
  match s with
  | '0' :: 'x' :: rest =>
    if rest.length % 2 = 1 then none
    else
      let (invalid, out) := oxLoop (rest.map Char.toNat)
      if invalid &&& 0x80 = 0 then some out else none
  | _ => none

private theorem small_toUInt8 {v : Nat} (h : v < 16) : v.toUInt8 ≤ 0x0f := by
  simp only [UInt8.le_iff_toNat_le]
  simp [Nat.mod_eq_of_lt (show v < 256 by omega)]
  omega

private theorem oxLoop_spec (l : List Nat) (h : l.length % 2 = 0) :
    (if (oxLoop l).1 &&& 0x80 = 0 then some (oxLoop l).2 else none) = decodeDigits l := by
  induction l using decodeDigits.induct with
  | case1 => rfl
  | case2 => simp at h
  | case3 hi lo rest ih =>
    have hr : rest.length % 2 = 0 := by simp at h; omega
    specialize ih hr
    simp only [oxLoop, decodeDigits, bit7_or, nibbleTable_spec hi, nibbleTable_spec lo]
    cases dh : digitValue hi with
    | none => simp
    | some vh =>
      cases dl : digitValue lo with
      | none => simp
      | some vl =>
        have c1 := small_toUInt8 (digitValue_lt dh)
        have c2 := small_toUInt8 (digitValue_lt dl)
        have e : 16 * vh.toUInt8 + vl.toUInt8 = (16 * vh + vl).toUInt8 := by
          have := digitValue_lt dh
          have := digitValue_lt dl
          apply UInt8.toNat_inj.mp; simp <;> omega
        simp only [bit7_nibble _ c1, bit7_nibble _ c2, true_and, nibble_combine _ _ c1 c2, e,
          Option.bind_eq_bind, Option.bind_some]
        rw [← ih]
        split <;> simp

theorem decodeDigits_odd (l : List Nat) (h : l.length % 2 = 1) : decodeDigits l = none := by
  induction l using decodeDigits.induct with
  | case1 => simp at h
  | case2 => simp [decodeDigits]
  | case3 hi lo rest ih =>
    simp only [List.length_cons] at h
    simp [decodeDigits, ih (by omega)]

/-- Ox's branch-free hex decoder accepts exactly the strings the spec accepts
and returns the spec's bytes. -/
theorem oxDecode_eq (s : List Char) : oxDecode s = decode s := by
  unfold oxDecode decode
  split
  · rename_i rest
    by_cases h : rest.length % 2 = 1
    · simp only [h, ite_true]
      exact (decodeDigits_odd _ (by simpa using h)).symm
    · simp only [h, ite_false]
      exact oxLoop_spec _ (by simp; omega)
  · rfl

/-- Big-endian `w`-byte encoding of `n mod 256^w`. -/
def toBE : Nat → Nat → List UInt8
  | 0, _ => []
  | w + 1, n => toBE w (n / 256) ++ [(n % 256).toUInt8]

/-- Big-endian decoding. -/
def fromBE (bs : List UInt8) : Nat := bs.foldl (fun acc b => 256 * acc + b.toNat) 0

theorem fromBE_append (bs : List UInt8) (b : UInt8) :
    fromBE (bs ++ [b]) = 256 * fromBE bs + b.toNat := by
  simp [fromBE, List.foldl_append]

theorem length_toBE (w n : Nat) : (toBE w n).length = w := by
  induction w generalizing n with
  | zero => rfl
  | succ w ih => simp [toBE, ih]

/-- Fixed-width unsigned round-trip: a value below `256^w` survives `w`-byte
encoding. -/
theorem fromBE_toBE (w n : Nat) (h : n < 256 ^ w) : fromBE (toBE w n) = n := by
  induction w generalizing n with
  | zero => simp at h; subst h; rfl
  | succ w ih =>
    rw [toBE, fromBE_append, ih (n / 256) (by rw [Nat.pow_succ] at h; omega)]
    simp [Nat.mod_eq_of_lt (Nat.mod_lt n (by decide : 256 > 0))]
    omega

/-- Two's complement encoding into a word with half-range `m = 2^(8w−1)`. -/
def fromSigned (m : Nat) (n : Int) : Nat := if n < 0 then (n + 2 * m).toNat else n.toNat

/-- Two's complement decoding of a word with half-range `m`. -/
def toSigned (m : Nat) (v : Nat) : Int := if v < m then v else (v : Int) - 2 * m

/-- Signed round-trip on the representable range `−m ≤ n < m`. -/
theorem toSigned_fromSigned (m : Nat) (n : Int) (h1 : -(m : Int) ≤ n) (h2 : n < m) :
    toSigned m (fromSigned m n) = n := by
  unfold toSigned fromSigned
  split <;> split <;> omega

/-- And the other way: every word decodes to a value that encodes back to it. -/
theorem fromSigned_toSigned (m v : Nat) (h : v < 2 * m) :
    fromSigned m (toSigned m v) = v ∧ -(m : Int) ≤ toSigned m v ∧ toSigned m v < m := by
  unfold toSigned fromSigned
  split <;> split <;> omega

/-- Unsigned analogue: the identity on `0 ≤ n < 2m`. -/
theorem unsigned_roundtrip (m : Nat) (n : Int) (h1 : 0 ≤ n) (h2 : n < 2 * m) :
    ((n.toNat : Nat) : Int) = n ∧ n.toNat < 2 * m := by
  omega

/-- `Hex.fromNumber(value, { signed, size })` by the spec: with a size `w`,
`w`-byte two's complement (signed) or unsigned, rejecting values outside the
range; without one, `QUANTITY` digits of a non-negative value. -/
def fromNumber (v : Int) (size : Option Nat) (signed : Bool) : Option (List Char) :=
  match size with
  | none => if v < 0 then none else some (['0', 'x'] ++ Nat.toDigits 16 v.toNat)
  | some w =>
    let m : Nat := 2 ^ (8 * w - 1)
    if signed then
      if -(m : Int) ≤ v ∧ v < m then some (encode (toBE w (fromSigned m v))) else none
    else if 0 ≤ v ∧ v < 2 * m then some (encode (toBE w v.toNat)) else none

/-- `Hex.toBigInt(hex, { signed })` by the spec, for `0x` and digits: an odd
digit count is read as if left-padded with `0` to whole bytes, and `signed`
reads the bytes as two's complement at that width. -/
def toBigInt (digits : List Nat) (signed : Bool) : Int :=
  let v := digits.foldl (fun acc d => 16 * acc + d) 0
  let w := (digits.length + 1) / 2
  if signed ∧ 0 < w then toSigned (2 ^ (8 * w - 1)) v else v

end OxProofs.Primitives.Hex
