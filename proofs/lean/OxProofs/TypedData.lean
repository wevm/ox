/-!
# EIP-712 `encodeType`, as specified and as Ox computes it

EIP-712 (<https://eips.ethereum.org/EIPS/eip-712>), "Definition of
`encodeType`": "The type of a struct is encoded as
`name ‖ "(" ‖ member₁ ‖ "," ‖ member₂ ‖ "," ‖ … ‖ memberₙ ")"` where each member
is written as `type ‖ " " ‖ name`. If the struct type references other struct
types (and these in turn reference even more struct types), then the set of
referenced struct types is collected, sorted by name and appended to the
encoding."

`Reach types a s` is the spec's "referenced struct types": `s` is `a` or the
element type of a member of a struct reachable from `a`, array suffixes
stripped (`Transaction(Person[] to)` references `Person`).

Ox (`TypedData.encodeType` in `src/core/TypedData.ts`) collects the referenced
types with a depth-first search (`findTypeDependencies`) into an
insertion-ordered `Set`, deletes the primary type, sorts the rest with
`Array.prototype.sort` and prepends the primary type. `oxEncodeType` models it;
`oxEncodeType_spec` proves its output is the primary type followed by exactly the
referenced types, each once, in strictly increasing order, and
`eq_of_sorted_mem` that this determines the output.

Abstraction gaps: `types` is a list with distinct keys standing for the JS
object (Ox's `types[name] !== undefined` also sees inherited properties such
as `constructor`; `TypedData.assert` rejects those names before hashing).
Lean's `String` order compares code points, JS's default sort compares UTF-16
code units; they agree on the ASCII names `TypedData.assert` allows.
-/

namespace OxProofs.TypedData

/-- A struct member: `(name, type)`. -/
abbrev Field := String × String

/-- Struct definitions, `types` in EIP-712's JSON schema. -/
abbrev Types := List (String × List Field)

def keys (types : Types) : List String := types.map (·.1)

def fieldsOf (types : Types) (s : String) : List Field := (types.lookup s).getD []

/-- Strips every trailing `[n]` or `[]` (Ox's `/(\[[0-9]*\])+$/`). -/
def baseType (t : String) : String :=
  String.ofList (go t.toList.reverse t.length).reverse
where
  /-- Strips suffixes from the reversed characters. -/
  go : List Char → Nat → List Char
    | ']' :: rest, fuel + 1 =>
      let rest' := rest.dropWhile Char.isDigit
      match rest' with
      | '[' :: rest'' => go rest'' fuel
      | _ => ']' :: rest
    | cs, _ => cs

/-- `name ‖ "(" ‖ type₁ " " name₁ ‖ "," ‖ … ‖ ")"`. -/
def encStruct (types : Types) (s : String) : String :=
  s ++ "(" ++ ",".intercalate ((fieldsOf types s).map fun (n, t) => t ++ " " ++ n) ++ ")"

/-- The struct types a struct's members refer to directly. -/
def edges (types : Types) (s : String) : List String :=
  ((fieldsOf types s).map fun f => baseType f.2).filter (· ∈ keys types)

/-- `s` is `a` or a struct type `a` references, directly or not. -/
inductive Reach (types : Types) (a : String) : String → Prop
  | refl : a ∈ keys types → Reach types a a
  | step {s e : String} : Reach types a s → e ∈ edges types s → Reach types a e

/-- `findTypeDependencies`: if the base type is defined and not yet collected,
collect it and visit each member's type in order. `fuel` bounds the depth;
`oxEncodeType` supplies more than the number of struct types. -/
def fd (types : Types) : Nat → String → List String → List String
  | 0, _, V => V
  | f + 1, x, V =>
    if baseType x ∈ V ∨ baseType x ∉ keys types then V
    else (fieldsOf types (baseType x)).foldl (fun W fld => fd types f fld.2 W) (V ++ [baseType x])

/-- `TypedData.encodeType`. -/
def oxEncodeType (types : Types) (p : String) : String :=
  let deps := (fd types ((keys types).length + 1) p []).erase p
  String.join ((p :: deps.mergeSort (fun a b => decide (a ≤ b))).map (encStruct types))

theorem Reach.defined {types : Types} {a s : String} (h : Reach types a s) : s ∈ keys types := by
  induction h with
  | refl h => exact h
  | step _ he _ => exact (List.mem_filter.mp he).2 |> of_decide_eq_true

theorem Reach.source {types : Types} {a s : String} (h : Reach types a s) : a ∈ keys types := by
  induction h with
  | refl h => exact h
  | step _ _ ih => exact ih

theorem Reach.trans {types : Types} {a b c : String} (h1 : Reach types a b)
    (h2 : Reach types b c) : Reach types a c := by
  induction h2 with
  | refl _ => exact h1
  | step _ he ih => exact .step ih he

theorem nodup_length_le : ∀ {l1 l2 : List String}, l1.Nodup → (∀ x ∈ l1, x ∈ l2) →
    l1.length ≤ l2.length
  | [], _, _, _ => by simp
  | a :: l1, l2, hn, hs => by
    have ha : a ∈ l2 := hs a (by simp)
    obtain ⟨hna, hn1⟩ := List.nodup_cons.mp hn
    have : l1.length ≤ (l2.erase a).length :=
      nodup_length_le hn1 fun x hx =>
        List.mem_erase_of_ne (fun e => hna (by rw [← e]; exact hx)) |>.mpr (hs x (by simp [hx]))
    rw [List.length_erase_of_mem ha] at this
    have : 0 < l2.length := List.length_pos_of_mem ha
    simp; omega

/-- The invariant of the search: collected types are distinct defined structs,
and the fuel exceeds the number of struct types not yet collected. -/
def Inv (types : Types) (f : Nat) (V : List String) : Prop :=
  V.Nodup ∧ (∀ v ∈ V, v ∈ keys types) ∧ (keys types).length < f + V.length

/-- What one search from `x` over `V` guarantees for its result `W`. -/
def Good (types : Types) (x : String) (V W : List String) : Prop :=
  (∀ v ∈ V, v ∈ W) ∧ W.Nodup ∧ (∀ w ∈ W, w ∈ keys types) ∧
  (baseType x ∈ keys types → baseType x ∈ W) ∧
  (∀ s ∈ W, s ∉ V → ∀ e ∈ edges types s, e ∈ W) ∧
  (∀ s ∈ W, s ∉ V → Reach types (baseType x) s)

/-- What a search over a list of members guarantees. -/
def GoodList (types : Types) (fs : List Field) (V W : List String) : Prop :=
  (∀ v ∈ V, v ∈ W) ∧ W.Nodup ∧ (∀ w ∈ W, w ∈ keys types) ∧
  (∀ fld ∈ fs, baseType fld.2 ∈ keys types → baseType fld.2 ∈ W) ∧
  (∀ s ∈ W, s ∉ V → ∀ e ∈ edges types s, e ∈ W) ∧
  (∀ s ∈ W, s ∉ V → ∃ fld ∈ fs, Reach types (baseType fld.2) s)

theorem inv_mono {types : Types} {f : Nat} {V W : List String}
    (hV : Inv types f V) (hsub : ∀ v ∈ V, v ∈ W) (hW : W.Nodup) (hd : ∀ w ∈ W, w ∈ keys types) :
    Inv types f W := by
  refine ⟨hW, hd, ?_⟩
  have := nodup_length_le hV.1 hsub
  have := hV.2.2
  omega

theorem fdList_good {types : Types} {f : Nat} (hk : (keys types).Nodup)
    (ih : ∀ x V, Inv types f V → Good types x V (fd types f x V)) :
    ∀ (fs : List Field) (V : List String), Inv types f V →
      GoodList types fs V (fs.foldl (fun W fld => fd types f fld.2 W) V)
  | [], V, hV => by
    refine ⟨fun v hv => hv, hV.1, hV.2.1, by simp, fun s hs hn => absurd hs hn,
      fun s hs hn => absurd hs hn⟩
  | fld :: fs, V, hV => by
    simp only [List.foldl_cons]
    have g1 := ih fld.2 V hV
    obtain ⟨s1, n1, d1, b1, c1, r1⟩ := g1
    have hV1 := inv_mono hV s1 n1 d1
    obtain ⟨s2, n2, d2, b2, c2, r2⟩ := fdList_good hk ih fs _ hV1
    refine ⟨fun v hv => s2 v (s1 v hv), n2, d2, ?_, ?_, ?_⟩
    · intro g hg hgd
      rcases List.mem_cons.mp hg with rfl | hg
      · exact s2 _ (b1 hgd)
      · exact b2 g hg hgd
    · intro s hs hn e he
      by_cases h1 : s ∈ fd types f fld.2 V
      · exact s2 e (c1 s h1 hn e he)
      · exact c2 s hs h1 e he
    · intro s hs hn
      by_cases h1 : s ∈ fd types f fld.2 V
      · exact ⟨fld, by simp, r1 s h1 hn⟩
      · obtain ⟨g, hg, hr⟩ := r2 s hs h1
        exact ⟨g, by simp [hg], hr⟩

theorem fd_good {types : Types} (hk : (keys types).Nodup) :
    ∀ (f : Nat) (x : String) (V : List String), Inv types f V → Good types x V (fd types f x V)
  | 0, x, V, hV => by
    exfalso
    have := nodup_length_le hV.1 hV.2.1
    have := hV.2.2
    omega
  | f + 1, x, V, hV => by
    unfold fd
    by_cases hc : baseType x ∈ V ∨ baseType x ∉ keys types
    · rw [ite_eq_left_of_eq_true _ _ (eq_true hc)]
      refine ⟨fun v hv => hv, hV.1, hV.2.1, fun hd => ?_, fun s hs hn => absurd hs hn,
        fun s hs hn => absurd hs hn⟩
      rcases hc with h | h
      · exact h
      · exact absurd hd h
    · rw [ite_eq_right_of_eq_false _ _ (eq_false hc)]
      have hnot : baseType x ∉ V := fun h => hc (Or.inl h)
      have hdef : baseType x ∈ keys types :=
        Decidable.byContradiction fun h => hc (Or.inr h)
      have hV' : Inv types f (V ++ [baseType x]) := by
        refine ⟨?_, ?_, ?_⟩
        · exact List.nodup_append.mpr ⟨hV.1, by simp, by simp; intro a ha e; exact hnot (e ▸ ha)⟩
        · intro v hv
          rcases List.mem_append.mp hv with hv | hv
          · exact hV.2.1 v hv
          · simp at hv; exact hv ▸ hdef
        · have := hV.2.2; simp; omega
      obtain ⟨s2, n2, d2, b2, c2, r2⟩ :=
        fdList_good hk (fd_good hk f) (fieldsOf types (baseType x)) _ hV'
      have hp : baseType x ∈ (fieldsOf types (baseType x)).foldl
          (fun W fld => fd types f fld.2 W) (V ++ [baseType x]) := s2 _ (by simp)
      refine ⟨fun v hv => s2 v (by simp [hv]), n2, d2, fun _ => hp, ?_, ?_⟩
      · intro s hs hn e he
        by_cases h1 : s = baseType x
        · subst h1
          simp only [edges, List.mem_filter, List.mem_map] at he
          obtain ⟨⟨g, hg, rfl⟩, hgd⟩ := he
          exact b2 g hg (of_decide_eq_true hgd)
        · exact c2 s hs (by simp [hn, h1]) e he
      · intro s hs hn
        by_cases h1 : s = baseType x
        · subst h1; exact .refl hdef
        · obtain ⟨g, hg, hr⟩ := r2 s hs (by simp [hn, h1])
          have hge : baseType g.2 ∈ edges types (baseType x) := by
            simp only [edges, List.mem_filter, List.mem_map]
            exact ⟨⟨g, hg, rfl⟩, decide_eq_true hr.source⟩
          exact Reach.trans (.step (.refl hdef) hge) hr

/-- The search from the primary type collects exactly the struct types it
references (including itself), each once. -/
theorem fd_spec {types : Types} (hk : (keys types).Nodup) (p : String) :
    let W := fd types ((keys types).length + 1) p []
    W.Nodup ∧ ∀ k, k ∈ W ↔ Reach types (baseType p) k := by
  intro W
  have hI : Inv types ((keys types).length + 1) [] := ⟨List.nodup_nil, by simp, by simp⟩
  obtain ⟨_, n, _, b, c, r⟩ := fd_good hk _ p [] hI
  refine ⟨n, fun k => ⟨fun hk' => r k hk' (by simp), fun hr => ?_⟩⟩
  induction hr with
  | refl h => exact b h
  | step _ he ih => exact c _ ih (by simp) _ he

/-- Ox's `encodeType` is the primary type followed by the struct types it
references, each exactly once, sorted by name. -/
theorem oxEncodeType_spec (types : Types) (p : String) (hk : (keys types).Nodup) :
    ∃ L : List String,
      oxEncodeType types p = String.join ((p :: L).map (encStruct types)) ∧
      L.Pairwise (· < ·) ∧ ∀ k, k ∈ L ↔ Reach types (baseType p) k ∧ k ≠ p := by
  obtain ⟨hn, hmem⟩ := fd_spec hk p
  let deps := (fd types ((keys types).length + 1) p []).erase p
  let L := deps.mergeSort (fun a b => decide (a ≤ b))
  have hperm : L.Perm deps := List.mergeSort_perm _ _
  have hdn : deps.Nodup := hn.erase p
  have hLn : L.Nodup := hperm.nodup_iff.mpr hdn
  have hsorted : L.Pairwise (fun a b => decide (a ≤ b) = true) :=
    List.pairwise_mergeSort (fun a b c h1 h2 => by simp at *; exact Std.le_trans h1 h2)
      (fun a b => by simpa using (Std.le_total : a ≤ b ∨ b ≤ a)) deps
  refine ⟨L, rfl, ?_, fun k => ?_⟩
  · have := hsorted.and hLn
    refine this.imp ?_
    rintro a b ⟨hab, hne⟩
    simp at hab
    exact Std.lt_of_le_of_ne hab hne
  · rw [hperm.mem_iff, hn.mem_erase_iff, hmem]
    exact And.comm

/-- A strictly sorted list is determined by its members, so the spec's
"collected, sorted by name" fixes the encoding. -/
theorem eq_of_sorted_mem : ∀ {L1 L2 : List String}, L1.Pairwise (· < ·) → L2.Pairwise (· < ·) →
    (∀ k, k ∈ L1 ↔ k ∈ L2) → L1 = L2
  | [], [], _, _, _ => rfl
  | [], b :: _, _, _, h => absurd ((h b).mpr (by simp)) (by simp)
  | a :: _, [], _, _, h => absurd ((h a).mp (by simp)) (by simp)
  | a :: L1, b :: L2, h1, h2, h => by
    obtain ⟨ha, h1'⟩ := List.pairwise_cons.mp h1
    obtain ⟨hb, h2'⟩ := List.pairwise_cons.mp h2
    have hab : a = b := by
      rcases List.mem_cons.mp ((h a).mp (by simp)) with e | hmem
      · exact e
      rcases List.mem_cons.mp ((h b).mpr (by simp)) with e | hmem'
      · exact e.symm
      exact absurd (Std.lt_trans (hb a hmem) (ha b hmem')) (Std.lt_irrefl)
    subst hab
    congr 1
    refine eq_of_sorted_mem h1' h2' fun k => ⟨fun hk => ?_, fun hk => ?_⟩
    · rcases List.mem_cons.mp ((h k).mp (by simp [hk])) with e | e
      · exact absurd (e ▸ ha k hk) (Std.lt_irrefl)
      · exact e
    · rcases List.mem_cons.mp ((h k).mpr (by simp [hk])) with e | e
      · exact absurd (e ▸ hb k hk) (Std.lt_irrefl)
      · exact e

end OxProofs.TypedData
