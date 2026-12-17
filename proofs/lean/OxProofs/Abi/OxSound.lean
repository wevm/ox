import OxProofs.Abi.Ox

/-!
# Ox's ABI decoder agrees with the spec decoder when it succeeds

`decodeParameter_sound`: whenever the model of Ox's `decodeParameter` returns a
value, the spec decoder returns the same value for the same input and the same
head position, and Ox reports the type's head size as consumed. So every check
Ox makes beyond the spec decoder (cursor positions, read limits, zero-width
charges) can only turn a success into a failure, never change a value.
`decode_sound` lifts this to `AbiParameters.decode`.

`decodeParameter_reads`: every byte Ox reads is inside the input and the total
read stays within the limit, so a hostile offset or length can only fail.
-/

namespace OxProofs.Abi.Ox

/-- The spec's decoding of the component whose head is at `head`, with offsets
relative to `base`. -/
def specComp (fuel : Nat) (t : Ty) (buf : Bytes) (head base : Nat) : Option Val :=
  if t.dynamic then (wordAt buf head).bind fun o => dec fuel t buf (base + o)
  else dec fuel t buf head

theorem rd_some {lim : Lim} {buf : Bytes} {q n : Nat} {st st' : St} {bs : Bytes}
    (h : rd lim buf q n st = some (bs, st')) :
    readN buf q n = some bs ∧ st'.reads = st.reads + n ∧ st'.zeros = st.zeros ∧
      st'.reads ≤ lim.reads := by
  unfold rd at h
  split at h
  · rename_i hc
    simp only [Option.some.injEq, Prod.mk.injEq] at h
    obtain ⟨rfl, rfl⟩ := h
    simp [readN, hc.1, hc.2]
  · cases h

theorem rdWord_some {lim : Lim} {buf : Bytes} {q n : Nat} {st st' : St}
    (h : rdWord lim buf q st = some (n, st')) :
    wordAt buf q = some n ∧ st'.reads = st.reads + 32 ∧ st'.zeros = st.zeros ∧
      st'.reads ≤ lim.reads := by
  unfold rdWord at h
  cases hr : rd lim buf q 32 st with
  | none => simp [hr] at h
  | some r =>
    obtain ⟨bs, st1⟩ := r
    simp only [hr, Option.map_some, Option.some.injEq, Prod.mk.injEq] at h
    obtain ⟨rfl, rfl⟩ := h
    obtain ⟨h1, h2, h3, h4⟩ := rd_some hr
    exact ⟨by simp [wordAt, h1], h2, h3, h4⟩

/-- The soundness statement for one fuel level. -/
def Sound (lim : Lim) (fuel : Nat) (buf : Bytes) : Prop :=
  ∀ (t : Ty) (head base : Nat) (st : St) (v : Val) (c : Nat) (st' : St),
    decodeParameter lim fuel t buf head base st = some ((v, c), st') →
    c = t.headSize ∧ specComp fuel t buf head base = some v

section loops
variable {lim : Lim} {f : Nat} {buf : Bytes}

theorem dynElems_sound (ih : Sound lim f buf) (t : Ty) (sod : Nat) :
    ∀ (n i consumed : Nat) (st : St) (vs : List Val) (st' : St) (h : Nat),
      dynElems lim (decodeParameter lim f t buf) t.dynamic sod n i consumed st = some (vs, st') →
      h = (if t.dynamic then i * 32 else consumed) →
      decRep (dec f) t n buf sod h = some vs
  | 0, _, _, _, vs, _, _, hd, _ => by
    simp only [dynElems, Option.some.injEq, Prod.mk.injEq] at hd
    rw [← hd.1]; rfl
  | n + 1, i, consumed, st, vs, st', h, hd, hh => by
    simp only [dynElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨st2, h2, ⟨⟨vs', st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨rfl, _⟩ := h4
    have hpos : sod + (if t.dynamic then i * 32 else consumed) = sod + h := by rw [hh]
    rw [hpos] at h1
    obtain ⟨hc, hv⟩ := ih t _ _ _ _ _ _ h1
    have hrest := dynElems_sound ih t sod n (i + 1) (consumed + c) st2 vs' st3 (h + t.headSize) h3
      (by
        subst hh hc
        by_cases hd : t.dynamic = true
        · simp [hd, headSize_dynamic hd, Nat.add_mul]
        · simp [hd])
    simp only [decRep, Option.bind_eq_bind]
    unfold specComp at hv
    by_cases hd : t.dynamic = true
    · simp only [hd, ite_true] at hv ⊢
      obtain ⟨o, ho, hdec⟩ := Option.bind_eq_some_iff.mp hv
      simp [ho, hdec, hrest]
    · simp only [hd, Bool.false_eq_true, ite_false] at hv ⊢
      simp [hv, hrest]

theorem fixedDynElems_sound (ih : Sound lim f buf) (t : Ty) (ht : t.dynamic = true) (start : Nat) :
    ∀ (k i : Nat) (st : St) (vs : List Val) (st' : St),
      fixedDynElems (decodeParameter lim f t buf) buf start k i st = some (vs, st') →
      decRep (dec f) t k buf start (i * 32) = some vs
  | 0, _, _, vs, _, hd => by
    simp only [fixedDynElems, Option.some.injEq, Prod.mk.injEq] at hd
    rw [← hd.1]; rfl
  | k + 1, i, st, vs, st', hd => by
    simp only [fixedDynElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨_, _, ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨⟨vs', st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨rfl, _⟩ := h4
    obtain ⟨_, hv⟩ := ih t _ _ _ _ _ _ h1
    have hrest := fixedDynElems_sound ih t ht start k (i + 1) st1 vs' st3 h3
    simp only [decRep, Option.bind_eq_bind]
    rw [headSize_dynamic ht, show i * 32 + 32 = (i + 1) * 32 by omega]
    unfold specComp at hv
    by_cases hd : t.dynamic = true
    · simp only [hd, ite_true] at hv ⊢
      obtain ⟨o, ho, hdec⟩ := Option.bind_eq_some_iff.mp hv
      simp [ho, hdec, hrest]
    · simp only [hd, Bool.false_eq_true, ite_false] at hv ⊢
      simp [hv, hrest]

theorem fixedElems_sound (ih : Sound lim f buf) (t : Ty) (ht : t.dynamic = false)
    (head base : Nat) :
    ∀ (k consumed : Nat) (st : St) (vs : List Val) (c : Nat) (st' : St),
      fixedElems lim (decodeParameter lim f t buf) head base k consumed st = some ((vs, c), st') →
      decRep (dec f) t k buf head consumed = some vs ∧ c = consumed + k * t.headSize
  | 0, consumed, _, vs, c, _, hd => by
    simp only [fixedElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨⟨rfl, rfl⟩, _⟩ := hd
    exact ⟨rfl, by simp⟩
  | k + 1, consumed, st, vs, c, st', hd => by
    simp only [fixedElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c1⟩, st1⟩, h1, ⟨st2, h2, ⟨⟨⟨vs', c2⟩, st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
    obtain ⟨hc, hv⟩ := ih t _ _ _ _ _ _ h1
    subst hc
    obtain ⟨hrest, hc2⟩ := fixedElems_sound ih t ht head base k (consumed + t.headSize) st2 vs' c2 st3 h3
    refine ⟨?_, by rw [hc2, Nat.add_mul]; omega⟩
    simp only [decRep, Option.bind_eq_bind]
    unfold specComp at hv
    simp only [ht, Bool.false_eq_true, ite_false] at hv ⊢
    simp [hv, hrest]

theorem tupleElems_sound (ih : Sound lim f buf) (start : Nat) :
    ∀ (ts : List Ty) (consumed : Nat) (st : St) (vs : List Val) (c : Nat) (st' : St),
      tupleElems (fun t => decodeParameter lim f t buf) start ts consumed st = some ((vs, c), st') →
      decList (dec f) ts buf start consumed = some vs ∧ c = consumed + Ty.headSizes ts
  | [], consumed, _, vs, c, _, hd => by
    simp only [tupleElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨⟨rfl, rfl⟩, _⟩ := hd
    exact ⟨rfl, by simp [Ty.headSizes]⟩
  | t :: ts, consumed, st, vs, c, st', hd => by
    simp only [tupleElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c1⟩, st1⟩, h1, ⟨⟨⟨vs', c2⟩, st3⟩, h3, h4⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
    obtain ⟨hc, hv⟩ := ih t _ _ _ _ _ _ h1
    subst hc
    obtain ⟨hrest, hc2⟩ :=
      tupleElems_sound ih start ts (consumed + t.headSize) st1 vs' c2 st3 h3
    refine ⟨?_, by rw [hc2]; simp [Ty.headSizes]; omega⟩
    simp only [decList, Option.bind_eq_bind]
    unfold specComp at hv
    by_cases hd : t.dynamic = true
    · simp only [hd, ite_true] at hv ⊢
      obtain ⟨o, ho, hdec⟩ := Option.bind_eq_some_iff.mp hv
      simp [ho, hdec, hrest]
    · simp only [hd, Bool.false_eq_true, ite_false] at hv ⊢
      simp [hv, hrest]

theorem tupleElems_static_sound (ih : Sound lim f buf) (head base : Nat) :
    ∀ (ts : List Ty) (consumed : Nat) (st : St) (vs : List Val) (c : Nat) (st' : St),
      Ty.anyDynamic ts = false →
      tupleElems (fun t h _ => decodeParameter lim f t buf h base) head ts consumed st =
        some ((vs, c), st') →
      decList (dec f) ts buf head consumed = some vs ∧ c = consumed + Ty.headSizes ts
  | [], consumed, _, vs, c, _, _, hd => by
    simp only [tupleElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨⟨rfl, rfl⟩, _⟩ := hd
    exact ⟨rfl, by simp [Ty.headSizes]⟩
  | t :: ts, consumed, st, vs, c, st', hs, hd => by
    simp only [Ty.anyDynamic, Bool.or_eq_false_iff] at hs
    simp only [tupleElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c1⟩, st1⟩, h1, ⟨⟨⟨vs', c2⟩, st3⟩, h3, h4⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
    obtain ⟨hc, hv⟩ := ih t _ _ _ _ _ _ h1
    subst hc
    obtain ⟨hrest, hc2⟩ :=
      tupleElems_static_sound ih head base ts (consumed + t.headSize) st1 vs' c2 st3 hs.2 h3
    refine ⟨?_, by rw [hc2]; simp [Ty.headSizes]; omega⟩
    simp only [decList, Option.bind_eq_bind]
    unfold specComp at hv
    simp only [hs.1, Bool.false_eq_true, ite_false] at hv ⊢
    simp [hv, hrest]

end loops

theorem decodeParameter_sound (lim : Lim) (buf : Bytes) : ∀ fuel, Sound lim fuel buf
  | 0 => by
    intro t head base st v c st' h
    simp [decodeParameter] at h
  | f + 1 => by
    have ih := decodeParameter_sound lim buf f
    intro t head base st v c st' h
    cases t with
    | dynArray t =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨o, st1⟩, h1, _, _, ⟨n, st2⟩, h2, ⟨vs, st3⟩, h3, _, _, h4⟩ := h
      simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
      obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
      have ho := (rdWord_some h1).1
      have hn := (rdWord_some h2).1
      have hr := dynElems_sound ih t _ n 0 0 st2 vs st3 0 h3 (by simp)
      refine ⟨rfl, ?_⟩
      simp [specComp, Ty.dynamic, ho, dec, hn, hr]
    | array t k =>
      by_cases hd : t.dynamic = true
      · simp only [decodeParameter, hd, ite_true, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨o, st1⟩, h1, ⟨vs, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
        have ho := (rdWord_some h1).1
        have hr := fixedDynElems_sound ih t hd _ k 0 st1 vs st3 h3
        refine ⟨by simp [Ty.headSize, hd], ?_⟩
        simp only [Nat.zero_mul] at hr
        simp [specComp, Ty.dynamic, hd, ho, dec, hr]
      · have hd' : t.dynamic = false := by simpa using hd
        simp only [decodeParameter, hd', Bool.false_eq_true, ite_false, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨⟨vs, consumed⟩, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
        obtain ⟨hr, hc⟩ := fixedElems_sound ih t hd' head base k 0 st vs consumed st3 h3
        refine ⟨by simp [Ty.headSize, hd', hc], ?_⟩
        simp [specComp, Ty.dynamic, hd', dec, hr]
    | tuple ts =>
      by_cases hd : Ty.anyDynamic ts = true
      · simp only [decodeParameter, hd, ite_true, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨o, st1⟩, h1, ⟨⟨vs, _⟩, st3⟩, h3, _, _, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
        have ho := (rdWord_some h1).1
        have hr := (tupleElems_sound ih _ ts 0 st1 vs _ st3 h3).1
        refine ⟨by simp [Ty.headSize, hd], ?_⟩
        simp [specComp, Ty.dynamic, hd, ho, dec, hr]
      · have hd' : Ty.anyDynamic ts = false := by simpa using hd
        simp only [decodeParameter, hd', Bool.false_eq_true, ite_false, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨⟨vs, consumed⟩, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, _⟩ := h4
        obtain ⟨hr, hc⟩ := tupleElems_static_sound ih head base ts 0 st vs consumed st3 hd' h3
        refine ⟨by simp [Ty.headSize, hd', hc], ?_⟩
        simp [specComp, Ty.dynamic, hd', dec, hr]
    | bytes | string =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨o, st1⟩, h1, _, _, ⟨n, st2⟩, h2, h3⟩ := h
      have ho := (rdWord_some h1).1
      have hn := rdWord_some h2
      by_cases hz : n = 0
      · subst hz
        simp only [ite_true, Option.bind_eq_some_iff, Option.pure_def, Option.some.injEq,
          Prod.mk.injEq] at h3
        obtain ⟨_, _, ⟨rfl, rfl⟩, _⟩ := h3
        have hle : base + o + 32 ≤ buf.length := by
          have h0 := hn.1
          unfold wordAt at h0
          obtain ⟨bs, hbs, _⟩ := Option.map_eq_some_iff.mp h0
          exact (readN_some hbs).1
        have hr0 : readN buf (base + o + 32) 0 = some [] := by simp [readN, hle]
        refine ⟨rfl, ?_⟩
        simp [specComp, Ty.dynamic, ho, dec, hn.1, hr0]
      · simp only [hz, ite_false, Option.bind_eq_bind, Option.bind_eq_some_iff,
          Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
        obtain ⟨⟨bs, st3⟩, h4, _, _, ⟨rfl, rfl⟩, _⟩ := h3
        have hb := (rd_some h4).1
        refine ⟨rfl, ?_⟩
        simp [specComp, Ty.dynamic, ho, dec, hn.1, hb]
    | fixedBytes m =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨w, st1⟩, h1, h2⟩ := h
      have hw := (rd_some h1).1
      split at h2
      · rename_i hz
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h2
        obtain ⟨⟨rfl, rfl⟩, _⟩ := h2
        refine ⟨rfl, ?_⟩
        simp only [List.all_eq_true, beq_iff_eq] at hz
        simp [specComp, Ty.dynamic, dec, hw]
        exact hz
      · cases h2
    | uint m | int m | address | bool =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨n, st1⟩, h1, v', h2, h3⟩ := h
      simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
      obtain ⟨⟨rfl, rfl⟩, _⟩ := h3
      have hn := (rdWord_some h1).1
      exact ⟨rfl, by simp [specComp, Ty.dynamic, dec, hn, h2]⟩

theorem params_sound (lim : Lim) (fuel : Nat) (buf : Bytes) :
    ∀ (ts : List Ty) (consumed : Nat) (st : St) (vs : List Val) (st' : St),
      params lim fuel buf ts consumed st = some (vs, st') →
      decList (dec fuel) ts buf 0 consumed = some vs
  | [], _, _, vs, _, h => by
    simp only [params, Option.some.injEq, Prod.mk.injEq] at h
    rw [← h.1]; rfl
  | t :: ts, consumed, st, vs, st', h => by
    simp only [params, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
    obtain ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨vs', st2⟩, h2, h3⟩ := h
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
    obtain ⟨rfl, _⟩ := h3
    obtain ⟨hc, hv⟩ := decodeParameter_sound lim buf fuel t _ _ _ _ _ _ h1
    subst hc
    have hrest := params_sound lim fuel buf ts _ st1 vs' st2 h2
    simp only [decList, Option.bind_eq_bind]
    unfold specComp at hv
    simp only [Nat.zero_add] at hv ⊢
    by_cases hd : t.dynamic = true
    · simp only [hd, ite_true] at hv ⊢
      obtain ⟨o, ho, hdec⟩ := Option.bind_eq_some_iff.mp hv
      simp [ho, hdec, hrest]
    · simp only [hd, Bool.false_eq_true, ite_false] at hv ⊢
      simp [hv, hrest]

/-- Whatever `AbiParameters.decode` returns, the spec decoder returns too. -/
theorem decode_sound {ts : List Ty} {buf : Bytes} {vs : List Val}
    (h : Ox.decode ts buf = some vs) : Abi.decode ts buf = some vs := by
  unfold Ox.decode at h
  split at h
  · cases h
  split at h
  · cases h
  obtain ⟨⟨vs', st⟩, hp, rfl⟩ := Option.map_eq_some_iff.mp h
  exact params_sound _ _ _ ts 0 _ vs' st hp

end OxProofs.Abi.Ox

namespace OxProofs.Abi

mutual
/-- The bytes a decoded value holds: 32 per word, the contents of `bytes`. -/
def Val.bsize : Val → Nat
  | .nat _ | .int _ | .bool _ => 32
  | .bytes bs => bs.length
  | .list vs => Val.bsizes vs

/-- The bytes of a list of values. -/
def Val.bsizes : List Val → Nat
  | [] => 0
  | v :: vs => v.bsize + Val.bsizes vs
end

end OxProofs.Abi

namespace OxProofs.Abi.Ox

/-- What a decoding step guarantees about the work done: the counters only
grow, stay within the limits, and the bytes read cover the bytes returned. -/
def Bounded (lim : Lim) (st st' : St) (size : Nat) : Prop :=
  st.reads ≤ st'.reads ∧ st.zeros ≤ st'.zeros ∧
  (st.reads ≤ lim.reads → st'.reads ≤ lim.reads) ∧
  (st.zeros ≤ lim.zeros → st'.zeros ≤ lim.zeros) ∧
  size + st.reads ≤ st'.reads

theorem Bounded.refl (lim : Lim) (st : St) : Bounded lim st st 0 :=
  ⟨Nat.le_refl _, Nat.le_refl _, id, id, by simp⟩

theorem Bounded.trans {lim : Lim} {s1 s2 s3 : St} {a b : Nat} (h1 : Bounded lim s1 s2 a)
    (h2 : Bounded lim s2 s3 b) : Bounded lim s1 s3 (a + b) := by
  obtain ⟨a1, a2, a3, a4, a5⟩ := h1
  obtain ⟨b1, b2, b3, b4, b5⟩ := h2
  refine ⟨by omega, by omega, fun h => b3 (a3 h), fun h => b4 (a4 h), by omega⟩

theorem Bounded.weaken {lim : Lim} {s1 s2 : St} {a b : Nat} (h : Bounded lim s1 s2 a)
    (hab : b ≤ a) : Bounded lim s1 s2 b := by
  obtain ⟨a1, a2, a3, a4, a5⟩ := h
  exact ⟨a1, a2, a3, a4, by omega⟩

theorem rd_bounded {lim : Lim} {buf : Bytes} {q n : Nat} {st st' : St} {bs : Bytes}
    (h : rd lim buf q n st = some (bs, st')) : Bounded lim st st' n := by
  obtain ⟨_, h2, h3, h4⟩ := rd_some h
  exact ⟨by omega, by omega, fun _ => h4, fun h => by omega, by omega⟩

theorem rdWord_bounded {lim : Lim} {buf : Bytes} {q n : Nat} {st st' : St}
    (h : rdWord lim buf q st = some (n, st')) : Bounded lim st st' 32 := by
  obtain ⟨_, h2, h3, h4⟩ := rdWord_some h
  exact ⟨by omega, by omega, fun _ => h4, fun h => by omega, by omega⟩

theorem charge_bounded {lim : Lim} {c : Nat} {st st' : St} (h : charge lim c st = some st') :
    Bounded lim st st' 0 := by
  unfold charge at h
  split at h
  · split at h
    · rename_i hz
      cases h
      exact ⟨Nat.le_refl _, by simp, id, fun _ => by simp; omega, by simp⟩
    · cases h
  · cases h; exact Bounded.refl lim st

theorem decWord_bsize {t : Ty} {n : Nat} {v : Val} (h : decWord t n = some v) : v.bsize = 32 := by
  cases t <;> simp only [decWord] at h
  all_goals
    repeat' split at h
    all_goals
      first
        | (cases h; simp [Val.bsize])
        | cases h

/-- The bounds statement for one fuel level. -/
def Bnd (lim : Lim) (fuel : Nat) (buf : Bytes) : Prop :=
  ∀ (t : Ty) (head base : Nat) (st : St) (v : Val) (c : Nat) (st' : St),
    decodeParameter lim fuel t buf head base st = some ((v, c), st') →
    Bounded lim st st' v.bsize

section loops
variable {lim : Lim} {f : Nat} {buf : Bytes}

theorem dynElems_bnd (ih : Bnd lim f buf) (t : Ty) (sod : Nat) :
    ∀ (n i consumed : Nat) (st : St) (vs : List Val) (st' : St),
      dynElems lim (decodeParameter lim f t buf) t.dynamic sod n i consumed st = some (vs, st') →
      Bounded lim st st' (Val.bsizes vs)
  | 0, _, _, st, vs, _, hd => by
    simp only [dynElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨rfl, rfl⟩ := hd
    exact Bounded.refl lim st
  | n + 1, i, consumed, st, vs, st', hd => by
    simp only [dynElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨st2, h2, ⟨⟨vs', st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨rfl, rfl⟩ := h4
    have := ((ih t _ _ _ _ _ _ h1).trans (charge_bounded h2)).trans
      (dynElems_bnd ih t sod n _ _ _ _ _ h3)
    simpa [Val.bsizes] using this

theorem fixedDynElems_bnd (ih : Bnd lim f buf) (t : Ty) (start : Nat) :
    ∀ (k i : Nat) (st : St) (vs : List Val) (st' : St),
      fixedDynElems (decodeParameter lim f t buf) buf start k i st = some (vs, st') →
      Bounded lim st st' (Val.bsizes vs)
  | 0, _, st, vs, _, hd => by
    simp only [fixedDynElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨rfl, rfl⟩ := hd
    exact Bounded.refl lim st
  | k + 1, i, st, vs, st', hd => by
    simp only [fixedDynElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨_, _, ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨⟨vs', st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨rfl, rfl⟩ := h4
    have := (ih t _ _ _ _ _ _ h1).trans (fixedDynElems_bnd ih t start k _ _ _ _ h3)
    simpa [Val.bsizes] using this

theorem fixedElems_bnd (ih : Bnd lim f buf) (t : Ty) (head base : Nat) :
    ∀ (k consumed : Nat) (st : St) (vs : List Val) (c : Nat) (st' : St),
      fixedElems lim (decodeParameter lim f t buf) head base k consumed st = some ((vs, c), st') →
      Bounded lim st st' (Val.bsizes vs)
  | 0, _, st, vs, _, _, hd => by
    simp only [fixedElems, Option.some.injEq, Prod.mk.injEq] at hd
    obtain ⟨⟨rfl, _⟩, rfl⟩ := hd
    exact Bounded.refl lim st
  | k + 1, consumed, st, vs, c, st', hd => by
    simp only [fixedElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at hd
    obtain ⟨⟨⟨v, c1⟩, st1⟩, h1, ⟨st2, h2, ⟨⟨⟨vs', c2⟩, st3⟩, h3, h4⟩⟩⟩ := hd
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨⟨rfl, _⟩, rfl⟩ := h4
    have := ((ih t _ _ _ _ _ _ h1).trans (charge_bounded h2)).trans
      (fixedElems_bnd ih t head base k _ _ _ _ _ h3)
    simpa [Val.bsizes] using this

theorem tupleElems_bnd (d : Ty → Dec) (hd : ∀ t h b st v c st', d t h b st = some ((v, c), st') →
      Bounded lim st st' v.bsize) (start : Nat) :
    ∀ (ts : List Ty) (consumed : Nat) (st : St) (vs : List Val) (c : Nat) (st' : St),
      tupleElems d start ts consumed st = some ((vs, c), st') →
      Bounded lim st st' (Val.bsizes vs)
  | [], _, st, vs, _, _, h => by
    simp only [tupleElems, Option.some.injEq, Prod.mk.injEq] at h
    obtain ⟨⟨rfl, _⟩, rfl⟩ := h
    exact Bounded.refl lim st
  | t :: ts, consumed, st, vs, c, st', h => by
    simp only [tupleElems, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
    obtain ⟨⟨⟨v, c1⟩, st1⟩, h1, ⟨⟨⟨vs', c2⟩, st3⟩, h3, h4⟩⟩ := h
    simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
    obtain ⟨⟨rfl, _⟩, rfl⟩ := h4
    have := (hd t _ _ _ _ _ _ h1).trans (tupleElems_bnd d hd start ts _ _ _ _ _ h3)
    simpa [Val.bsizes] using this

end loops

/-- Every byte Ox's decoder reads is inside the input (`rd` checks it), its
counters only grow and stay within `lim`, and the decoded value holds no more
bytes than were read. With Ox's limit `2 * length + 32 * 8192`, a hostile input
of `n` bytes decodes to at most `2n + 262144` bytes of words and `bytes`,
however its offsets overlap. -/
theorem decodeParameter_bnd (lim : Lim) (buf : Bytes) : ∀ fuel, Bnd lim fuel buf
  | 0 => by
    intro t head base st v c st' h
    simp [decodeParameter] at h
  | f + 1 => by
    have ih := decodeParameter_bnd lim buf f
    intro t head base st v c st' h
    cases t with
    | dynArray t =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨o, st1⟩, h1, _, _, ⟨n, st2⟩, h2, ⟨vs, st3⟩, h3, _, _, h4⟩ := h
      simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
      obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h4
      have := ((rdWord_bounded h1).trans (rdWord_bounded h2)).trans
        (dynElems_bnd ih t _ n 0 0 st2 vs st3 h3)
      exact this.weaken (by simp [Val.bsize])
    | array t k =>
      by_cases hd : t.dynamic = true
      · simp only [decodeParameter, hd, ite_true, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨o, st1⟩, h1, ⟨vs, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h4
        have := (rdWord_bounded h1).trans (fixedDynElems_bnd ih t _ k 0 st1 vs st3 h3)
        exact this.weaken (by simp [Val.bsize])
      · have hd' : t.dynamic = false := by simpa using hd
        simp only [decodeParameter, hd', Bool.false_eq_true, ite_false, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨⟨vs, consumed⟩, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h4
        have := fixedElems_bnd ih t head base k 0 st vs consumed st3 h3
        simpa [Val.bsize] using this
    | tuple ts =>
      by_cases hd : Ty.anyDynamic ts = true
      · simp only [decodeParameter, hd, ite_true, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨o, st1⟩, h1, ⟨⟨vs, _⟩, st3⟩, h3, _, _, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h4
        have := (rdWord_bounded h1).trans
          (tupleElems_bnd _ (fun t h b => ih t h b) _ ts 0 st1 vs _ st3 h3)
        exact this.weaken (by simp [Val.bsize])
      · have hd' : Ty.anyDynamic ts = false := by simpa using hd
        simp only [decodeParameter, hd', Bool.false_eq_true, ite_false, Option.bind_eq_bind,
          Option.bind_eq_some_iff] at h
        obtain ⟨⟨⟨vs, consumed⟩, st3⟩, h3, h4⟩ := h
        simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h4
        obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h4
        have := tupleElems_bnd _ (fun t h _ => ih t h base) head ts 0 st vs consumed st3 h3
        simpa [Val.bsize] using this
    | bytes | string =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨o, st1⟩, h1, _, _, ⟨n, st2⟩, h2, h3⟩ := h
      have b12 := (rdWord_bounded h1).trans (rdWord_bounded h2)
      by_cases hz : n = 0
      · subst hz
        simp only [ite_true, Option.bind_eq_some_iff, Option.pure_def, Option.some.injEq,
          Prod.mk.injEq] at h3
        obtain ⟨_, _, ⟨rfl, rfl⟩, rfl⟩ := h3
        exact b12.weaken (by simp [Val.bsize])
      · simp only [hz, ite_false, Option.bind_eq_bind, Option.bind_eq_some_iff,
          Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
        obtain ⟨⟨bs, st3⟩, h4, _, _, ⟨rfl, rfl⟩, rfl⟩ := h3
        have hl := readN_length (rd_some h4).1
        have := b12.trans (rd_bounded h4)
        exact this.weaken (by simp [Val.bsize, hl])
    | fixedBytes m =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨w, st1⟩, h1, h2⟩ := h
      have hl := readN_length (rd_some h1).1
      split at h2
      · simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h2
        obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h2
        exact (rd_bounded h1).weaken (by simp only [Val.bsize, List.length_take, hl]; exact Nat.min_le_right _ _)
      · cases h2
    | uint m | int m | address | bool =>
      simp only [decodeParameter, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨n, st1⟩, h1, v', h2, h3⟩ := h
      simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
      obtain ⟨⟨rfl, rfl⟩, rfl⟩ := h3
      exact (rdWord_bounded h1).weaken (Nat.le_of_eq (decWord_bsize h2))

/-- `AbiParameters.decode` returns at most `2 * length + 32 * 8192` bytes of
words and `bytes` for an input of `length` bytes. -/
theorem decode_bsize {ts : List Ty} {buf : Bytes} {vs : List Val}
    (h : Ox.decode ts buf = some vs) : Val.bsizes vs ≤ 2 * buf.length + 32 * 8192 := by
  unfold Ox.decode at h
  split at h
  · cases h
  split at h
  · cases h
  obtain ⟨⟨vs', st⟩, hp, rfl⟩ := Option.map_eq_some_iff.mp h
  have key : ∀ (F : Nat) (ts : List Ty) (consumed : Nat) (st0 : St) (vs : List Val) (st' : St),
      params (oxLim buf.length) F buf ts consumed st0 = some (vs, st') →
      Bounded (oxLim buf.length) st0 st' (Val.bsizes vs) := by
    intro F ts
    induction ts with
    | nil =>
      intro consumed st0 vs st' h
      simp only [params, Option.some.injEq, Prod.mk.injEq] at h
      obtain ⟨rfl, rfl⟩ := h
      exact Bounded.refl _ _
    | cons t ts ih =>
      intro consumed st0 vs st' h
      simp only [params, Option.bind_eq_bind, Option.bind_eq_some_iff] at h
      obtain ⟨⟨⟨v, c⟩, st1⟩, h1, ⟨vs', st2⟩, h2, h3⟩ := h
      simp only [Option.pure_def, Option.some.injEq, Prod.mk.injEq] at h3
      obtain ⟨rfl, rfl⟩ := h3
      have := (decodeParameter_bnd _ buf _ t _ _ _ _ _ _ h1).trans (ih _ _ _ _ h2)
      simpa [Val.bsizes] using this
  obtain ⟨_, _, h3, _, h5⟩ := key _ ts 0 _ vs' st hp
  have := h3 (by simp [oxLim])
  simp only [oxLim] at this h5
  show Val.bsizes vs' ≤ _
  omega

end OxProofs.Abi.Ox

namespace OxProofs.Abi.Ox

set_option maxRecDepth 100000 in
/-- ABI decoding is not canonical, in Ox as in the spec decoder: an offset that
skips a gap decodes to the same value as the canonical encoding. -/
theorem decode_not_canonical :
    Ox.decode [.string] (word 0x40 ++ word 0xdead ++ word 3 ++ padRight [0x61, 0x62, 0x63]) =
      some [.bytes [0x61, 0x62, 0x63]] ∧
    Ox.decode [.string] (encode [.string] [.bytes [0x61, 0x62, 0x63]]) =
      some [.bytes [0x61, 0x62, 0x63]] ∧
    word 0x40 ++ word 0xdead ++ word 3 ++ padRight [0x61, 0x62, 0x63] ≠
      encode [.string] [.bytes [0x61, 0x62, 0x63]] := by
  refine ⟨by rfl, by rfl, fun h => ?_⟩
  have := congrArg List.length h
  simp [encode, encTuple, encParts, enc, word_length, padRight, Ty.headSizes, Ty.headSize,
    Ty.dynamic] at this

/-- Ox rejects dirty high bits in `address`, `uint<M>` and `bool` words and a
non-sign-extended `int<M>`, as Solidity's ABI coder v2 does. -/
theorem decode_rejects_dirty :
    Ox.decode [.address] (word (2 ^ 160)) = none ∧ Ox.decode [.uint 8] (word 256) = none ∧
    Ox.decode [.bool] (word 2) = none ∧ Ox.decode [.int 8] (word 0x80) = none ∧
    Ox.decode [.fixedBytes 1] (0xab :: 0x01 :: List.replicate 30 0) = none := by
  refine ⟨by rfl, by rfl, by rfl, by rfl, by rfl⟩

end OxProofs.Abi.Ox
