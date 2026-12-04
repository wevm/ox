import OxProofs.LeanSphincs.Layout

/-!
# leanSPHINCS: properties of the layout
-/

namespace OxProofs.LeanSphincs

variable [Params]

open Concrete


omit [Params] in
theorem bytesLE_length (n : Nat) (x : BitVec (8 * n)) : (bytesLE n x).length = n := by
  simp [bytesLE]

omit [Params] in
theorem bytesBE_length (n : Nat) (x : BitVec (8 * n)) : (bytesBE n x).length = n := by
  simp [bytesBE, bytesLE_length]

/-- `bytesLE 16` of a digest: `Digest` is `BitVec digestBits`, which `simp` does not
unfold to `BitVec (8 * 16)` by itself. -/
theorem digest_bytes_length (x : Digest) : (bytesLE 16 x).length = 16 := bytesLE_length 16 x

theorem counter_bytes_length (x : Counter) : (bytesBE 4 x).length = 4 := bytesBE_length 4 x

theorem digest_vector_length {n : Nat} (values : Fin n → Digest) :
    ((List.ofFn values).flatMap (bytesLE 16)).length = 16 * n := by
  induction n with
  | zero => simp
  | succ n ih =>
    simp only [List.ofFn_succ, List.flatMap_cons, List.length_append, digest_bytes_length]
    rw [ih (fun i => values i.succ)]
    omega

theorem serializeTree_length (opening : TreeOpening) :
    (serializeTree opening).length = 16 * (forsHeight + 1) := by
  simp only [serializeTree, List.length_append, digest_bytes_length, digest_vector_length]
  omega

theorem serializeLayer_length {lay : Layer} (part : LayerSignature lay) :
    (serializeLayer part).length = 4 + 16 * numChains + 16 * layerHeight lay := by
  simp only [serializeLayer, List.length_append, counter_bytes_length, digest_vector_length]

omit [Params] in
theorem length_flatten_ofFn {n : Nat} (f : Fin n → List UInt8) :
    (List.ofFn f).flatten.length = finSum fun i => (f i).length := by
  induction n with
  | zero => simp [finSum]
  | succ n ih =>
    simp only [List.ofFn_succ, List.flatten_cons, List.length_append, finSum, List.sum_cons] at ih ⊢
    rw [ih]

omit [Params] in
theorem finSum_const {n : Nat} (c : Nat) : (finSum fun _ : Fin n => c) = n * c := by
  induction n with
  | zero => simp [finSum]
  | succ n ih =>
    simp only [finSum, List.ofFn_succ, List.sum_cons] at ih ⊢
    rw [ih, Nat.succ_mul]; omega

omit [Params] in
theorem finSum_affine {n : Nat} (a b : Nat) (g : Fin n → Nat) :
    (finSum fun k => a + b * g k) = n * a + b * finSum g := by
  induction n with
  | zero => simp [finSum]
  | succ n ih =>
    simp only [finSum, List.ofFn_succ, List.sum_cons] at ih ⊢
    rw [ih (fun k => g k.succ), Nat.succ_mul, Nat.mul_add]
    omega

omit [Params] in
/-- `n` terms of which only the one at `d - 1` is `M`, the others `L`. -/
theorem finSum_top (d M L : Nat) :
    ∀ n, n ≤ d → (finSum fun k : Fin n => if k.val = d - 1 then M else L) =
      if n = d ∧ 0 < d then (n - 1) * L + M else n * L
  | 0, _ => by simp [finSum]; omega
  | n + 1, hn => by
    have ih := finSum_top d M L n (by omega)
    simp only [finSum, List.ofFn_succ_last, List.sum_append, List.sum_cons, List.sum_nil,
      Fin.val_castSucc, Fin.val_last] at ih ⊢
    rw [ih]
    by_cases h : n + 1 = d
    · rw [if_neg (by omega), if_pos (by omega), if_pos (by omega)]
      simp only [Nat.add_sub_cancel]
      omega
    · rw [if_neg (by omega), if_neg (by omega), if_neg (by omega), Nat.succ_mul]
      omega

/-- The layer heights, listed from the bottom up, add up to the height. -/
theorem sum_layerHeight :
    (finSum fun k : Fin numLayers => layerHeight (layerUp k.val)) = totalHeight := by
  have hpos := Params.numLayers_pos
  have hle := Params.lower_le
  have hheight : (fun k : Fin numLayers => layerHeight (layerUp k.val)) =
      fun k => if k.val = numLayers - 1 then maxLayerHeight else lowerHeight := by
    funext k
    unfold layerHeight layerUp
    have := k.isLt
    by_cases hk : k.val = numLayers - 1
    · rw [if_pos (by simp; omega), if_pos hk]
    · rw [if_neg (by simp; omega), if_neg hk]
  rw [hheight, finSum_top numLayers maxLayerHeight lowerHeight numLayers (Nat.le_refl _),
    if_pos ⟨rfl, hpos⟩]
  unfold maxLayerHeight
  have : lowerHeight * numLayers = lowerHeight * (numLayers - 1) + lowerHeight := by
    rw [← Nat.mul_succ]; congr 1; omega
  rw [Nat.mul_comm (numLayers - 1) lowerHeight]
  omega

/-- **Serialized size** (upstream `Layout.signature_size`). Every signature serializes to
`16 + 16 k (a + 1) + (4 + 16 v) d + 16 h` bytes. -/
theorem signature_size (signature : Signature) :
    (serializeSignature signature).length = signatureSize := by
  simp only [serializeSignature, List.length_append, digest_bytes_length, length_flatten_ofFn,
    serializeTree_length, finSum_const, serializeLayer_length]
  rw [finSum_affine, sum_layerHeight]
  unfold signatureSize
  simp only [Nat.mul_comm, Nat.mul_left_comm, Nat.mul_assoc]
  omega

/-- The reader accepts exactly the inputs of the configuration's length. -/
theorem deserializeSignature_isSome (bytes : List UInt8) :
    (deserializeSignature bytes).isSome ↔ bytes.length = signatureSize := by
  unfold deserializeSignature
  split <;> simp_all

/-- A signature of another length never verifies. -/
theorem verifyBytes_length {m : Type → Type} [Monad m] [HashQuery m]
    (publicKey : PublicKey) (message : Message) (bytes : List UInt8)
    (h : bytes.length ≠ signatureSize) :
    verifyBytes (m := m) publicKey message bytes = pure false := by
  unfold verifyBytes deserializeSignature
  rw [if_neg h]

/-- The inputs without an address have lengths no tweakable input has (`48 + payload`
with payloads of 16, 20, 32, `16 k` and `16 v` bytes): 44, 93 and 84 bytes. -/
theorem seedHashInput_length (seed : MasterSeed) (domain : UInt8) :
    (seedHashInput seed domain).length = 44 := by
  simp [seedHashInput, seedTag, bytesLE_length]

theorem randomizerHashInput_length (prf : HashOutput) (parameter : PublicParameter) (message : Message) :
    (randomizerHashInput prf parameter message).length = 93 := by
  simp [randomizerHashInput, framedMessage, seedTag, bytesLE_length]

theorem messageDigestInput_length (parameter : PublicParameter) (root : Digest) (message : Message)
    (randomness : Randomness) (call : DigestCall) :
    (messageDigestInput parameter root message randomness call).length = 84 := by
  simp [messageDigestInput, bytesLE_length, bytesBE_length]

theorem fieldBytes_length (fields : TweakFields) : (fieldBytes fields).length = 32 := by
  simp [fieldBytes, bytesBE_length]

theorem tweakableHashInput_length (parameter : PublicParameter) (domain : HashDomain)
    (message : HashInput) :
    (tweakableHashInput parameter domain message).length = 48 + message.length := by
  simp [tweakableHashInput, tweakBytes, bytesLE_length, fieldBytes_length]
  omega

theorem keygenHashInput_length (parameter : PublicParameter) (domain : KeygenDomain)
    (seed : MasterSeed) : (keygenHashInput parameter domain seed).length = 80 := by
  simp [keygenHashInput, bytesLE_length, fieldBytes_length]

end OxProofs.LeanSphincs
