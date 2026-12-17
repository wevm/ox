import OxProofs.Abi.Roundtrip

/-!
# Ox's ABI decoder, as implemented

A model of `AbiParameters.decode` (`src/core/AbiParameters.ts`) and
`decodeParameter` and its helpers (`src/core/internal/abiParameters.ts`), with
the cursor of `src/core/internal/cursor.ts`. Each function mirrors the
TypeScript one of the same name:

* A parameter is decoded from its head slot `head`; offsets are added to
  `base` (Ox's `staticPosition`). The result carries the number of head bytes
  consumed, as Ox's `[value, consumed]` pairs do.
* Every read goes through `rd`, which, like `Cursor.readBytes`, fails when the
  bytes are not all inside the input (`PositionOutOfBoundsError`) or when the
  running total of bytes read would exceed the limit `lim.reads`
  (`ReadSizeLimitExceededError`; Ox sets it to `2 * length + 32 * 8192`).
* `Cursor.setPosition(q)` fails unless `q < length`; `pos` models it at every
  place Ox calls it.
* A zero-width array element (one that consumed no head bytes) is charged one
  unit against `lim.zeros`, Ox's `recursiveReadLimit` (8192).

Abstraction gaps, each of which only makes Ox reject more inputs than the
model: Ox's cursor also counts a re-read of an already-read position against
`recursiveReadLimit`, and it does not charge the first zero-width element at a
given position. Strings are UTF-8 decoded by Ox (`Bytes.toString`); the model
keeps the bytes.
-/

namespace OxProofs.Abi.Ox

/-- Limits on the decoder's work. -/
structure Lim where
  reads : Nat
  zeros : Nat

/-- Work done so far: bytes read and zero-width elements charged. -/
structure St where
  reads : Nat
  zeros : Nat

/-- `Cursor.readBytes(n)` at position `q`. -/
def rd (lim : Lim) (buf : Bytes) (q n : Nat) (st : St) : Option (Bytes × St) :=
  if q + n ≤ buf.length ∧ st.reads + n ≤ lim.reads then
    some ((buf.drop q).take n, { st with reads := st.reads + n })
  else none

/-- A 32-byte read as an unsigned integer (`Bytes.toNumber`, `Bytes.toBigInt`). -/
def rdWord (lim : Lim) (buf : Bytes) (q : Nat) (st : St) : Option (Nat × St) :=
  (rd lim buf q 32 st).map fun (w, st) => (fromBE w, st)

/-- `Cursor.setPosition(q)`, which asserts `q <= length - 1`. -/
def pos (buf : Bytes) (q : Nat) : Option Unit :=
  if q < buf.length then some () else none

/-- Charges a zero-width element against `recursiveReadLimit`. -/
def charge (lim : Lim) (c : Nat) (st : St) : Option St :=
  if c = 0 then (if st.zeros < lim.zeros then some { st with zeros := st.zeros + 1 } else none)
  else some st

/-- The decoder of one parameter: head slot, base, state. -/
abbrev Dec := Nat → Nat → St → Option ((Val × Nat) × St)

/-- The element loop of `decodeArray` for `T[]`: element `i` is decoded at
`startOfData + (dynamicChild ? i * 32 : consumed)` with `staticPosition =
startOfData`, and zero-width elements are charged. -/
def dynElems (lim : Lim) (d : Dec) (dyn : Bool) (sod : Nat) :
    Nat → Nat → Nat → St → Option (List Val × St)
  | 0, _, _, st => some ([], st)
  | n + 1, i, consumed, st => do
    let ((v, c), st) ← d (sod + if dyn then i * 32 else consumed) sod st
    let st ← charge lim c st
    let (vs, st) ← dynElems lim d dyn sod n (i + 1) (consumed + c) st
    pure (v :: vs, st)

/-- The loop of `decodeArray` for `T[k]` with a dynamic `T`: element `i` is
decoded at `start + i * 32` after `setPosition`, with `staticPosition = start`. -/
def fixedDynElems (d : Dec) (buf : Bytes) (start : Nat) :
    Nat → Nat → St → Option (List Val × St)
  | 0, _, st => some ([], st)
  | n + 1, i, st => do
    pos buf (start + i * 32)
    let ((v, _), st) ← d (start + i * 32) start st
    let (vs, st) ← fixedDynElems d buf start n (i + 1) st
    pure (v :: vs, st)

/-- The loop of `decodeArray` for `T[k]` with a static `T`: elements are read
in sequence from the head, and zero-width elements are charged. Returns the
bytes consumed. -/
def fixedElems (lim : Lim) (d : Dec) (head base : Nat) :
    Nat → Nat → St → Option ((List Val × Nat) × St)
  | 0, consumed, st => some (([], consumed), st)
  | n + 1, consumed, st => do
    let ((v, c), st) ← d (head + consumed) (base + consumed) st
    let st ← charge lim c st
    let ((vs, consumed), st) ← fixedElems lim d head base n (consumed + c) st
    pure ((v :: vs, consumed), st)

/-- The component loop of `decodeTuple`. Component `i` is decoded at
`start + consumed` with `staticPosition = start`. -/
def tupleElems (d : Ty → Dec) (start : Nat) :
    List Ty → Nat → St → Option ((List Val × Nat) × St)
  | [], consumed, st => some (([], consumed), st)
  | t :: ts, consumed, st => do
    let ((v, c), st) ← d t (start + consumed) start st
    let ((vs, consumed), st) ← tupleElems d start ts (consumed + c) st
    pure ((v :: vs, consumed), st)

/-- `decodeParameter`. `fuel` bounds the nesting depth. -/
def decodeParameter (lim : Lim) : Nat → Ty → Bytes → Dec
  | 0, _, _, _, _, _ => none
  | fuel + 1, t, buf, head, base, st =>
    match t with
    | .dynArray t => do
      let (o, st) ← rdWord lim buf head st
      let start := base + o
      pos buf start
      let (n, st) ← rdWord lim buf start st
      let (vs, st) ←
        dynElems lim (decodeParameter lim fuel t buf) t.dynamic (start + 32) n 0 0 st
      pos buf (base + 32)
      pure ((.list vs, 32), st)
    | .array t k =>
      if t.dynamic then do
        let (o, st) ← rdWord lim buf head st
        let start := base + o
        let (vs, st) ← fixedDynElems (decodeParameter lim fuel t buf) buf start k 0 st
        pure ((.list vs, 32), st)
      else do
        let ((vs, consumed), st) ← fixedElems lim (decodeParameter lim fuel t buf) head base k 0 st
        pure ((.list vs, consumed), st)
    | .tuple ts =>
      if Ty.anyDynamic ts then do
        let (o, st) ← rdWord lim buf head st
        let start := base + o
        let ((vs, _), st) ← tupleElems (fun t => decodeParameter lim fuel t buf) start ts 0 st
        pos buf (base + 32)
        pure ((.list vs, 32), st)
      else do
        let ((vs, consumed), st) ←
          tupleElems (fun t h _ => decodeParameter lim fuel t buf h base) head ts 0 st
        pure ((.list vs, consumed), st)
    | .bytes | .string => do
      let (o, st) ← rdWord lim buf head st
      pos buf (base + o)
      let (n, st) ← rdWord lim buf (base + o) st
      if n = 0 then do
        pos buf (base + 32)
        pure ((.bytes [], 32), st)
      else do
        let (bs, st) ← rd lim buf (base + o + 32) n st
        pos buf (base + 32)
        pure ((.bytes bs, 32), st)
    | .fixedBytes m => do
      let (w, st) ← rd lim buf head 32 st
      if (w.drop m).all (· == 0) then pure ((.bytes (w.take m), 32), st) else none
    | t => do
      let (n, st) ← rdWord lim buf head st
      let v ← decWord t n
      pure ((v, 32), st)

/-- The parameter loop of `AbiParameters.decode`: parameter `i` is decoded at
head position `consumed` with `staticPosition = 0`. -/
def params (lim : Lim) (fuel : Nat) (buf : Bytes) :
    List Ty → Nat → St → Option (List Val × St)
  | [], _, st => some ([], st)
  | t :: ts, consumed, st => do
    let ((v, c), st) ← decodeParameter lim fuel t buf consumed 0 st
    let (vs, st) ← params lim fuel buf ts (consumed + c) st
    pure (v :: vs, st)

/-- Ox's limits for an input of `n` bytes (`Cursor.create`). -/
def oxLim (n : Nat) : Lim := { reads := 2 * n + 32 * 8192, zeros := 8192 }

/-- `AbiParameters.decode`: rejects empty data for a nonempty parameter list
(`ZeroDataError`) and data shorter than one word (`DataSizeTooSmallError`). -/
def decode (ts : List Ty) (buf : Bytes) : Option (List Val) :=
  if buf.length = 0 ∧ ts ≠ [] then none
  else if 0 < buf.length ∧ buf.length < 32 then none
  else (params (oxLim buf.length) (Ty.depths ts) buf ts 0 ⟨0, 0⟩).map (·.1)

end OxProofs.Abi.Ox
