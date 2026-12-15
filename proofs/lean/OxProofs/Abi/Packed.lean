import OxProofs.Abi.Roundtrip

/-!
# Non-standard packed mode, event topics, selectors

Transcribes the Solidity ABI spec sections "Non-standard Packed Mode",
"Events" and "Encoding of Indexed Event Parameters", and "Function Selector".
Keccak-256 is a parameter (`keccak`), so the theorems here are about structure;
the concrete hashes are checked against an independent Keccak implementation in
the vitest suite.

Theorems:
* `enc_int_signExtend`: the `int<M>` clause of `enc`: the word is the `M`-bit
  two's complement value padded on the left with `0xff` bytes when negative and
  zero bytes otherwise; the low `M/8` bytes are exactly `packed`'s encoding.
* `packed_not_injective`: packed mode is ambiguous ("the encoding is ambiguous
  as soon as there are two dynamically-sized elements").
-/

namespace OxProofs.Abi

/-- A value type: 32 bytes or fewer, encoded in place. -/
def Ty.isValue : Ty → Bool
  | .uint _ | .int _ | .address | .bool | .fixedBytes _ => true
  | _ => false

/-- `abi.encodePacked` of one direct argument: "types shorter than 32 bytes are
concatenated directly, without padding or sign extension", "dynamic types are
encoded in-place and without the length", and "the encoding of an array is the
concatenation of the encoding of its elements with padding". "Structs as well
as nested arrays are not supported" (`none`). Array elements of type `bytes`
or `string` are "padded to a multiple of 32 bytes". -/
def packed : Ty → Val → Option Bytes
  | .uint m, .nat n => some (be (m / 8) n)
  | .int m, .int i => some (be (m / 8) (i % 2 ^ m).toNat)
  | .address, .nat n => some (be 20 n)
  | .bool, .bool b => some [if b then 1 else 0]
  | .fixedBytes _, .bytes bs => some bs
  | .bytes, .bytes bs | .string, .bytes bs => some bs
  | .array t _, .list vs | .dynArray t, .list vs =>
    if t.isValue then some (vs.flatMap (enc t))
    else match t with
      | .bytes | .string => some (vs.flatMap fun
          | .bytes bs => padRight bs
          | _ => [])
      | _ => none
  | _, _ => none

/-- `abi.encodePacked(a_1, ..., a_n)`: the concatenation of the arguments. -/
def encodePacked : List Ty → List Val → Option Bytes
  | [], [] => some []
  | t :: ts, v :: vs => do
    let x ← packed t v
    let xs ← encodePacked ts vs
    pure (x ++ xs)
  | _, _ => none

/-- Packed mode is not injective: `("a", "bc")` and `("ab", "c")` collide. -/
theorem packed_not_injective :
    encodePacked [.string, .string] [.bytes [0x61], .bytes [0x62, 0x63]] =
      encodePacked [.string, .string] [.bytes [0x61, 0x62], .bytes [0x63]] ∧
    [Val.bytes [0x61], .bytes [0x62, 0x63]] ≠ [Val.bytes [0x61, 0x62], .bytes [0x63]] :=
  ⟨rfl, by simp⟩

theorem be_split (a b n : Nat) : be (a + b) n = be a (n / 256 ^ b) ++ be b n := by
  induction b generalizing n with
  | zero => simp [be]
  | succ b ih =>
    rw [← Nat.add_assoc, be, ih, be, Nat.pow_succ, Nat.div_div_eq_div_mul, Nat.mul_comm (256 ^ b)]
    simp

theorem be_mod (k n : Nat) : be k (n % 256 ^ k) = be k n := by
  induction k generalizing n with
  | zero => rfl
  | succ k ih =>
    simp only [be]
    rw [Nat.pow_succ, Nat.mul_comm (256 ^ k) 256, Nat.mod_mul_right_div_self, ih,
      Nat.mod_mul_right_mod]

theorem be_zero (k : Nat) : be k 0 = List.replicate k 0 := by
  induction k with
  | zero => rfl
  | succ k ih => simp [be, ih, List.replicate_succ']

theorem be_max (k : Nat) : be k (256 ^ k - 1) = List.replicate k 0xff := by
  induction k with
  | zero => rfl
  | succ k ih =>
    have hpos : 0 < 256 ^ k := Nat.pow_pos (by decide)
    have h1 : (256 ^ (k + 1) - 1) / 256 = 256 ^ k - 1 := by rw [Nat.pow_succ]; omega
    have h2 : (256 ^ (k + 1) - 1) % 256 = 255 := by rw [Nat.pow_succ]; omega
    simp only [be, h1, h2, ih, List.replicate_succ']
    rfl

theorem split_nonneg {i : Int} {A B : Nat} (hA : 0 < A) (hB : 0 < B) (h0 : 0 ≤ i)
    (h1 : i < A) :
    (i % ((A * B : Nat) : Int)).toNat / A = 0 ∧
      (i % ((A * B : Nat) : Int)).toNat % A = (i % (A : Int)).toNat := by
  have hAB : A ≤ A * B := Nat.le_mul_of_pos_right A hB
  have e1 : i % ((A * B : Nat) : Int) = i := Int.emod_eq_of_lt h0 (by omega)
  have e2 : i % (A : Int) = i := Int.emod_eq_of_lt h0 h1
  rw [e1, e2]
  exact ⟨Nat.div_eq_of_lt (by omega), Nat.mod_eq_of_lt (by omega)⟩

theorem split_neg {i : Int} {A B : Nat} (hA : 0 < A) (hB : 0 < B) (h0 : i < 0)
    (h1 : -(A : Int) ≤ i) :
    (i % ((A * B : Nat) : Int)).toNat / A = B - 1 ∧
      (i % ((A * B : Nat) : Int)).toNat % A = (i % (A : Int)).toNat := by
  have hD : A * B = A * (B - 1) + A := by
    rw [Nat.mul_sub_one]; have := Nat.le_mul_of_pos_right A hB; omega
  have e1 : i % ((A * B : Nat) : Int) = i + ((A * (B - 1) : Nat) : Int) + A := by
    rw [← Int.emod_eq_of_lt (a := i + ((A * (B - 1) : Nat) : Int) + A) (b := ((A * B : Nat) : Int))
      (by omega) (by omega)]
    rw [show i + ((A * (B - 1) : Nat) : Int) + A = i + ((A * B : Nat) : Int) * 1 by
      rw [hD]; push_cast; omega]
    rw [Int.add_mul_emod_self_left]
  have e2 : i % (A : Int) = i + A := by
    rw [← Int.emod_eq_of_lt (a := i + A) (b := (A : Int)) (by omega) (by omega)]
    rw [show i + (A : Int) = i + (A : Int) * 1 by omega, Int.add_mul_emod_self_left]
  rw [e1, e2]
  have e3 : (i + ((A * (B - 1) : Nat) : Int) + A).toNat = (i + A).toNat + A * (B - 1) := by
    omega
  rw [e3, Nat.add_mul_div_left _ _ hA, Nat.add_mul_mod_self_left,
    Nat.div_eq_of_lt (by omega), Nat.mod_eq_of_lt (by omega)]
  simp

/-- The `int<M>` clause of the spec's `enc`: "the big-endian two's complement
encoding of `X`, padded on the higher-order (left) side with `0xff` bytes for
negative `X` and with zero-bytes for non-negative `X` such that the length is
32 bytes". The low `M/8` bytes are `packed`'s unpadded encoding. -/
theorem enc_int_signExtend {k : Nat} {i : Int} (hk : 0 < k) (hk' : k ≤ 32)
    (h1 : -(2 ^ (8 * k - 1) : Int) ≤ i) (h2 : i < 2 ^ (8 * k - 1)) :
    enc (.int (8 * k)) (.int i) =
      List.replicate (32 - k) (if i < 0 then 0xff else 0) ++ be k (i % 2 ^ (8 * k)).toNat := by
  simp only [enc, word]
  have hsplit := be_split (32 - k) k ((i % 2 ^ 256).toNat)
  rw [show 32 - k + k = 32 by omega] at hsplit
  rw [hsplit]
  have hA : (256 : Nat) ^ k = 2 ^ (8 * k) := by rw [Nat.pow_mul]
  have hAB : (2 : Nat) ^ 256 = 2 ^ (8 * k) * 256 ^ (32 - k) := by
    rw [← hA, ← Nat.pow_add, show k + (32 - k) = 32 by omega, pow256]
  have hhalf : (2 : Int) ^ (8 * k) = 2 * 2 ^ (8 * k - 1) := by
    rw [← Int.pow_succ', show 8 * k - 1 + 1 = 8 * k by omega]
  have hApos : 0 < (2 : Nat) ^ (8 * k) := Nat.pow_pos (by decide)
  have hBpos : 0 < (256 : Nat) ^ (32 - k) := Nat.pow_pos (by decide)
  have cast256 : ((2 : Int) ^ 256) = (((2 ^ (8 * k) * 256 ^ (32 - k) : Nat)) : Int) := by
    rw [← hAB]; exact (Int.natCast_pow 2 256).symm
  have castA : ((2 : Int) ^ (8 * k)) = ((2 ^ (8 * k) : Nat) : Int) := (Int.natCast_pow 2 _).symm
  rw [cast256, castA, hA, ← be_mod k, hA]
  rw [castA] at hhalf
  have hlo : -((2 ^ (8 * k) : Nat) : Int) ≤ i := by omega
  have hhi : i < ((2 ^ (8 * k) : Nat) : Int) := by omega
  by_cases hi : i < 0
  · obtain ⟨d, m⟩ := split_neg hApos hBpos hi hlo
    simp only [d, m, hi, ↓reduceIte, ← be_max]
  · obtain ⟨d, m⟩ := split_nonneg hApos hBpos (by omega) hhi
    simp only [d, m, hi, ↓reduceIte, ← be_zero]

mutual
/-- The in-place encoding of a member of an indexed array or struct ("Encoding
of Indexed Event Parameters"): "the encoding of a `bytes` and `string` value is
just the string contents without any padding or length prefix", except that
inside arrays and structs it is "padded to a multiple of 32 bytes"; value types
use their regular encoding; arrays (including `T[]`, "without the length") and
structs are "the concatenation of the encoding of their members, always padded
to a multiple of 32 bytes (even `bytes` and `string`)". -/
def inPlaceMember : Ty → Val → Bytes
  | .bytes, .bytes bs | .string, .bytes bs => padRight bs
  | .array t _, .list vs | .dynArray t, .list vs => inPlaceElems t vs
  | .tuple ts, .list vs => inPlaceMembers ts vs
  | t, v => enc t v

/-- The concatenated in-place encodings of array elements of type `t`. -/
def inPlaceElems (t : Ty) : List Val → Bytes
  | v :: vs => inPlaceMember t v ++ inPlaceElems t vs
  | [] => []

/-- The concatenated in-place encodings of struct members. -/
def inPlaceMembers : List Ty → List Val → Bytes
  | t :: ts, v :: vs => inPlaceMember t v ++ inPlaceMembers ts vs
  | _, _ => []
end

/-- The spec's in-place encoding of an indexed event parameter whose topic is a
hash ("Encoding of Indexed Event Parameters"): top-level `bytes` and `string`
are "just the string contents without any padding or length prefix"; arrays and
structs concatenate their members via `inPlaceMember`. Ox's `encode` rejects
arrays and structs as filter values (`FilterTypeNotSupportedError`), while
`extractLogs` and `assertArgs` match them against this encoding. -/
def inPlace : Ty → Val → Option Bytes
  | .bytes, .bytes bs | .string, .bytes bs => some bs
  | t@(.array _ _), v | t@(.dynArray _), v | t@(.tuple _), v => some (inPlaceMember t v)
  | _, _ => none

/-- `topics[n]` for an indexed parameter: value types appear directly, "padded
or sign-extended to 32 bytes, just as for regular ABI encoding"; `bytes` and
`string`, arrays, and structs are the Keccak hash of their in-place encoding. -/
def topic (keccak : Bytes → Bytes) (t : Ty) (v : Val) : Option Bytes :=
  if t.isValue then some (enc t v) else (inPlace t v).map keccak

/-- `function_selector(f)`: "the first four bytes of the Keccak-256 hash of the
signature of the function" (and `topics[0]` of an event is the whole hash). -/
def selector (keccak : Bytes → Bytes) (signature : Bytes) : Bytes :=
  (keccak signature).take 4

end OxProofs.Abi
