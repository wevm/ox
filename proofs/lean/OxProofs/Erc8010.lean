import OxProofs.Abi.OxSound

/-!
# ERC-8010 wrapped signatures

ERC-8010 (Draft, <https://eips.ethereum.org/EIPS/eip-8010>, "Pre-delegated
Signature Verification"), "Signer Side":

  `wrapped_signature = signature ‖ context ‖ context.length ‖ MAGIC`,
  `MAGIC = 0x8010…8010` (32 bytes),

and "Verifier Side": check that the signature ends with `MAGIC`, read
`context_length = wrapped_signature[length-64:length-32]`, take
`signature = wrapped_signature[0:length-64-context_length]`, and decode the
context `wrapped_signature[length-64-context_length:length-64]`.

The draft's text is inconsistent about the context: the signer side writes
`abi.encode(authorization, init_to, init_data)` with
`authorization = abi.encode(chain_id, address, nonce, y_parity, r, s)` (a
`bytes`), while the verifier side decodes `(bytes, bytes, address)`. Ox
(`src/erc8010/SignatureErc8010.ts`) encodes the context as
`((uint256 chainId, address delegation, uint256 nonce, uint8 yParity,
uint256 r, uint256 s), address to, bytes data)`: the signer side's order with
the authorization as an inline tuple. The model uses Ox's context types (see
`contextOx`) and states the difference from the signer side's literal
encoding (`contextErcText`) in `context_differs`.

Theorems:
* `validate_iff`: Ox's `validate`/`assert` accept exactly the inputs ending in
  `MAGIC`, the spec's detection rule.
* `unwrap_wrap`: the verifier's parse of a wrapped signature returns the
  signature and the context's values.
* `unwrapOx_sound`: whenever Ox's parse succeeds, the spec decoder reads the
  same values from the same context.
-/

namespace OxProofs.Erc8010

open OxProofs.Abi

def magic : Bytes := (List.range 16).flatMap fun _ => [0x80, 0x10]

/-- Ox's `suffixParameters`. -/
def contextOx : List Ty :=
  [.tuple [.uint 256, .address, .uint 256, .uint 8, .uint 256, .uint 256], .address, .bytes]

/-- The signer side's literal `abi.encode(authorization, init_to, init_data)`
with `authorization` the `bytes` of `abi.encode(chain_id, address, nonce,
y_parity, r, s)`. -/
def contextErcText : List Ty := [.bytes, .address, .bytes]

/-- `SignatureErc8010.wrap` with `to` given (Ox recovers it from the
authorization's signature otherwise). -/
def wrap (signature : Bytes) (auth : List Val) (to : Nat) (data : Bytes) : Bytes :=
  let context := encode contextOx [.list auth, .nat to, .bytes data]
  signature ++ context ++ word context.length ++ magic

/-- Detection: "Check if `wrapped_signature` ends with `MAGIC`" (Ox: `assert`,
`validate`). -/
def validate (w : Bytes) : Bool :=
  decide (32 ≤ w.length) && w.drop (w.length - 32) == magic

/-- The verifier's parse: the signature and the context bytes. Ox rejects a
`context_length` larger than `length - 64`. -/
def parse (w : Bytes) : Option (Bytes × Bytes) :=
  if validate w ∧ 64 ≤ w.length then
    let n := fromBE ((w.drop (w.length - 64)).take 32)
    if n ≤ w.length - 64 then
      some (w.take (w.length - 64 - n), (w.drop (w.length - 64 - n)).take n)
    else none
  else none

/-- `unwrap` with the spec decoder. -/
def unwrapSpec (w : Bytes) : Option (Bytes × List Val) := do
  let (sig, ctx) ← parse w
  let vs ← decode contextOx ctx
  pure (sig, vs)

/-- Ox's `unwrap` (before it rebuilds the `Authorization`). -/
def unwrapOx (w : Bytes) : Option (Bytes × List Val) := do
  let (sig, ctx) ← parse w
  let vs ← Ox.decode contextOx ctx
  pure (sig, vs)

theorem magic_length : magic.length = 32 := by decide

theorem validate_iff (w : Bytes) : validate w = true ↔ ∃ pre, w = pre ++ magic := by
  constructor
  · intro h
    simp only [validate, Bool.and_eq_true, decide_eq_true_eq, beq_iff_eq] at h
    exact ⟨w.take (w.length - 32), by rw [← h.2]; simp⟩
  · rintro ⟨pre, rfl⟩
    simp [validate, magic_length]

/-- An authorization tuple in range. -/
def AuthOk (auth : List Val) : Prop :=
  WT (.tuple [.uint 256, .address, .uint 256, .uint 8, .uint 256, .uint 256]) (.list auth)

theorem parse_wrap {signature : Bytes} {auth : List Val} {to : Nat} {data : Bytes}
    (hlen : (encode contextOx [.list auth, .nat to, .bytes data]).length < 2 ^ 256) :
    parse (wrap signature auth to data) =
      some (signature, encode contextOx [.list auth, .nat to, .bytes data]) := by
  generalize hc : encode contextOx [.list auth, .nat to, .bytes data] = ctx at *
  have hv : validate (signature ++ ctx ++ word ctx.length ++ magic) = true :=
    (validate_iff _).mpr ⟨_, rfl⟩
  have hw : (signature ++ ctx ++ word ctx.length ++ magic).length =
      signature.length + ctx.length + 64 := by
    simp [word_length, magic_length]; omega
  have hn : fromBE (((signature ++ ctx ++ word ctx.length ++ magic).drop
      ((signature ++ ctx ++ word ctx.length ++ magic).length - 64)).take 32) = ctx.length := by
    rw [hw, show signature.length + ctx.length + 64 - 64 = (signature ++ ctx).length by simp]
    rw [List.append_assoc (signature ++ ctx), List.drop_left]
    rw [List.take_append_of_le_length (by simp [word_length]), List.take_of_length_le
      (by simp [word_length])]
    exact fromBE_word_of_lt hlen
  unfold wrap
  simp only [hc]
  unfold parse
  rw [ite_eq_left_of_eq_true _ _ (eq_true ⟨hv, by omega⟩)]
  simp only [hn]
  rw [ite_eq_left_of_eq_true _ _ (eq_true (by omega)), hw]
  congr 2
  · rw [show signature.length + ctx.length + 64 - 64 - ctx.length = signature.length by omega]
    simp
  · rw [show signature.length + ctx.length + 64 - 64 - ctx.length = signature.length by omega]
    simp

/-- The verifier's parse of a wrapped signature returns its parts. -/
theorem unwrap_wrap {signature : Bytes} {auth : List Val} {to : Nat} {data : Bytes}
    (hauth : AuthOk auth) (hto : to < 2 ^ 160)
    (hlen : (encode contextOx [.list auth, .nat to, .bytes data]).length < 2 ^ 256) :
    unwrapSpec (wrap signature auth to data) = some (signature, [.list auth, .nat to, .bytes data]) := by
  have hwt : WTs contextOx [.list auth, .nat to, .bytes data] :=
    .cons hauth (.cons (.address hto) (.cons .bytes .nil))
  simp [unwrapSpec, parse_wrap hlen, decode_encode hwt hlen]

/-- Ox unwraps only inputs that end in `MAGIC`, to what the spec decoder reads. -/
theorem unwrapOx_sound {w : Bytes} {r : Bytes × List Val} (h : unwrapOx w = some r) :
    (∃ pre, w = pre ++ magic) ∧ unwrapSpec w = some r := by
  simp only [unwrapOx, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
  obtain ⟨⟨sig, ctx⟩, hp, vs, hd, hr⟩ := h
  have hv : validate w = true := by
    unfold parse at hp
    split at hp
    · rename_i hc; exact hc.1
    · cases hp
  refine ⟨(validate_iff w).mp hv, ?_⟩
  simp only [unwrapSpec, Option.bind_eq_bind, hp, Option.bind_some, Ox.decode_sound hd]
  exact hr

/-- Ox's context is not the signer side's literal encoding (with an example
authorization): a verifier following the ERC text would not parse it. -/
theorem context_differs :
    encode contextOx [.list [.nat 1, .nat 2, .nat 3, .nat 0, .nat 4, .nat 5], .nat 6, .bytes []] ≠
      encode contextErcText [.bytes (encode [.uint 256, .address, .uint 256, .uint 8, .uint 256,
        .uint 256] [.nat 1, .nat 2, .nat 3, .nat 0, .nat 4, .nat 5]), .nat 6, .bytes []] := by
  intro h
  have := congrArg List.length h
  simp [contextOx, contextErcText, encode, encTuple, encParts, enc, Ty.headSizes, Ty.headSize,
    Ty.dynamic, Ty.anyDynamic, word_length, padRight] at this

end OxProofs.Erc8010
