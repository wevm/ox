import OxProofs.Abi.OxSound

/-!
# ERC-6492 wrapped signatures

ERC-6492 (<https://eips.ethereum.org/EIPS/eip-6492>), "Specification": a
signature for a not-yet-deployed contract is wrapped as
`concat(abi.encode((create2Factory, factoryCalldata, originalERC1271Signature),
(address, bytes, bytes)), magicBytes)` with
`magicBytes = 0x6492649264926492649264926492649264926492649264926492649264926492`,
and a verifier detects it by checking "if the signature ends with
`magicBytes`". The ERC's reference `UniversalSigValidator` then decodes
`_signature[0:_signature.length-32]` as `(address, bytes, bytes)`.

The validator bytecode Ox ships (`universalSignatureValidatorBytecode`, built
from `contracts/src/UniversalSigValidator.sol`, an older AmbireTech version)
instead runs `abi.decode(_signature, (address, bytes, bytes))` on the whole
signature, suffix included (Solidity's decoder ignores trailing bytes), so its
offsets may point into the magic bytes.

Ox (`src/erc6492/SignatureErc6492.ts`): `wrap` appends the magic bytes to
`AbiParameters.encode`; `validate` and `assert` check only the suffix; `unwrap`
checks the suffix, drops it, and decodes the rest with `AbiParameters.decode`.

Theorems:
* `validate_iff`: Ox's `validate` accepts exactly the inputs ending in the magic
  bytes, which is the spec's detection rule.
* `unwrap_wrap`: unwrapping a wrapped signature returns its parts, both the
  ERC's way (decoding the body, as Ox's `unwrap` does) and the shipped
  validator's way (decoding the whole signature).
* `unwrapOx_sound`: whenever Ox unwraps, the input ends in the magic bytes and
  the spec decoder decodes its body to the same parts.
-/

namespace OxProofs.Erc6492

open OxProofs.Abi

def magic : Bytes := (List.range 16).flatMap fun _ => [0x64, 0x92]

def params : List Ty := [.address, .bytes, .bytes]

/-- `SignatureErc6492.wrap`. -/
def wrap (to : Nat) (data signature : Bytes) : Bytes :=
  encode params [.nat to, .bytes data, .bytes signature] ++ magic

/-- The spec's detection, which is Ox's `validate`: "ends with `magicBytes`".
Ox checks `value.length >= 66 && value.slice(-64) === magicDigits` on the hex
string, that is at least 32 bytes whose last 32 are the magic bytes. -/
def validate (w : Bytes) : Bool :=
  decide (32 ≤ w.length) && w.drop (w.length - 32) == magic

/-- Ox's shipped validator contract: detect, then decode the whole signature. -/
def unwrapValidator (w : Bytes) : Option (List Val) :=
  if validate w then decode params w else none

/-- Ox's `unwrap`: detect (`assert`), drop the suffix, decode the body. -/
def unwrapOx (w : Bytes) : Option (List Val) :=
  if validate w then Ox.decode params (w.take (w.length - 32)) else none

/-- The ERC's reference: detect, drop the suffix, decode the body with the spec
decoder. -/
def unwrapSpec (w : Bytes) : Option (List Val) :=
  if validate w then decode params (w.take (w.length - 32)) else none

theorem magic_length : magic.length = 32 := by decide

theorem validate_iff (w : Bytes) : validate w = true ↔ ∃ pre, w = pre ++ magic := by
  constructor
  · intro h
    simp only [validate, Bool.and_eq_true, decide_eq_true_eq, beq_iff_eq] at h
    exact ⟨w.take (w.length - 32), by rw [← h.2]; simp⟩
  · rintro ⟨pre, rfl⟩
    simp [validate, magic_length]

theorem validate_wrap (to : Nat) (data signature : Bytes) :
    validate (wrap to data signature) = true :=
  (validate_iff _).mpr ⟨_, rfl⟩

theorem wts {to : Nat} {data signature : Bytes} (hto : to < 2 ^ 160) :
    WTs params [.nat to, .bytes data, .bytes signature] :=
  .cons (.address hto) (.cons .bytes (.cons .bytes .nil))

theorem body_wrap (to : Nat) (data signature : Bytes) :
    (wrap to data signature).take ((wrap to data signature).length - 32) =
      encode params [.nat to, .bytes data, .bytes signature] := by
  simp [wrap, magic_length]

/-- `unwrap(wrap(x)) = x`, whether the body or the whole signature is decoded. -/
theorem unwrap_wrap {to : Nat} {data signature : Bytes} (hto : to < 2 ^ 160)
    (hlen : (wrap to data signature).length < 2 ^ 256) :
    unwrapSpec (wrap to data signature) = some [.nat to, .bytes data, .bytes signature] ∧
      unwrapValidator (wrap to data signature) = some [.nat to, .bytes data, .bytes signature] := by
  have hb : (encode params [.nat to, .bytes data, .bytes signature]).length < 2 ^ 256 := by
    simp [wrap] at hlen; omega
  refine ⟨?_, ?_⟩
  · simp only [unwrapSpec, validate_wrap, ↓reduceIte]
    rw [body_wrap]
    exact decode_encode (wts hto) hb
  · simp only [unwrapValidator, validate_wrap, ↓reduceIte]
    have hl : Loc (wrap to data signature) 0 (encode params [.nat to, .bytes data, .bytes signature]) :=
      ⟨[], magic, by simp [wrap], rfl⟩
    unfold decode
    unfold encode encTuple at hl
    exact decList_enc (wts hto) _ _ 0 0 _ (fun t ht => depths_mem ht) hlen hl.left
      (hl.right.congr (by rw [encParts_length (wts hto)]))

/-- Ox unwraps only inputs that end in the magic bytes, to the parts the spec
decoder reads from the body. -/
theorem unwrapOx_sound {w : Bytes} {vs : List Val} (h : unwrapOx w = some vs) :
    (∃ pre, w = pre ++ magic) ∧ unwrapSpec w = some vs := by
  unfold unwrapOx at h
  split at h
  · rename_i hv
    exact ⟨(validate_iff w).mp hv, by simp only [unwrapSpec, hv, ↓reduceIte]; exact Ox.decode_sound h⟩
  · cases h

end OxProofs.Erc6492
