/-!
# Solidity ABI encoding, as specified

Transcribes the Solidity "Contract ABI Specification"
(<https://docs.soliditylang.org/en/latest/abi-spec.html>), section
"Formal Specification of the Encoding", for the type language

  `uint<M>`, `int<M>`, `address`, `bool`, `bytes<M>`, `bytes`, `string`,
  `T[k]`, `T[]`, and tuples `(T1,...,Tk)`.

`fixed<M>x<N>`/`ufixed<M>x<N>` and `function` are not modelled (Ox does not
support them either). A `string` is modelled as its UTF-8 bytes, so the model
does not cover UTF-8 encoding or decoding.

`enc` follows the spec's definition clause by clause. The decoder `dec` follows
offset pointers the way the spec says decoders "are written in a
straightforward way" (section "Strict Encoding Mode"), and validates value
words strictly, as Solidity's ABI coder v2 does: the word of a `uint<M>`,
`address` or `bool` must be zero above its width, the word of an `int<M>` must
be the sign extension of an `M`-bit value, and the low `32 - M` bytes of a
`bytes<M>` word must be zero. Offsets are not checked for being canonical.
-/

namespace OxProofs.Abi

abbrev Bytes := List UInt8

/-- `k`-byte big-endian encoding of `n mod 256^k`. -/
def be : Nat → Nat → Bytes
  | 0, _ => []
  | k + 1, n => be k (n / 256) ++ [UInt8.ofNat (n % 256)]

/-- Reads a big-endian byte string as a natural number. -/
def fromBE (bs : Bytes) : Nat :=
  bs.foldl (fun acc b => acc * 256 + b.toNat) 0

/-- A 32-byte word holding `n mod 2^256`, the spec's `enc` of a `uint256`. -/
def word (n : Nat) : Bytes := be 32 n

/-- Right-pads a byte string with zero bytes to a multiple of 32 bytes. -/
def padRight (bs : Bytes) : Bytes :=
  bs ++ List.replicate ((32 - bs.length % 32) % 32) 0

/-- ABI types (spec section "Types"). -/
inductive Ty where
  | uint (m : Nat)
  | int (m : Nat)
  | address
  | bool
  | fixedBytes (m : Nat)
  | bytes
  | string
  | array (t : Ty) (k : Nat)
  | dynArray (t : Ty)
  | tuple (ts : List Ty)
  deriving Repr, Inhabited

/-- ABI values. Unsigned integers and addresses are `nat`, signed integers
`int`, `bytes<M>`, `bytes` and `string` are `bytes`, arrays and tuples are
`list`. -/
inductive Val where
  | nat (n : Nat)
  | int (i : Int)
  | bool (b : Bool)
  | bytes (bs : Bytes)
  | list (vs : List Val)
  deriving Repr, Inhabited, BEq

mutual
/-- "Definition: The following types are called dynamic: `bytes`, `string`,
`T[]` for any `T`, `T[k]` for any dynamic `T` and any `k >= 0`, `(T1,...,Tk)`
if `Ti` is dynamic for some `1 <= i <= k`." -/
def Ty.dynamic : Ty → Bool
  | .bytes | .string | .dynArray _ => true
  | .array t _ => t.dynamic
  | .tuple ts => Ty.anyDynamic ts
  | _ => false

/-- Some type of the list is dynamic. -/
def Ty.anyDynamic : List Ty → Bool
  | [] => false
  | t :: ts => t.dynamic || Ty.anyDynamic ts
end

mutual
/-- The size of a type's head: 32 for a dynamic type (its offset), and the
length of `enc(X)` for a static type, which by the spec depends only on the
type. -/
def Ty.headSize : Ty → Nat
  | .array t k => if t.dynamic then 32 else k * t.headSize
  | .tuple ts => if Ty.anyDynamic ts then 32 else Ty.headSizes ts
  | _ => 32

/-- The total head size of a tuple's components,
`len(head(X(1)) ... head(X(k)))`. -/
def Ty.headSizes : List Ty → Nat
  | [] => 0
  | t :: ts => t.headSize + Ty.headSizes ts
end

mutual
/-- The spec's `enc`. For tuples (and so for `T[k]`, "encoded as if it were a
tuple with `k` elements of the same type", and the elements of `T[]`),
`encParts ts vs (headSizes ts)` returns the heads and the tails; the head of a
dynamic component is the offset of its tail relative to the start of `enc(X)`.
Ill-typed pairs encode to the empty string; `WT` excludes them. -/
def enc : Ty → Val → Bytes
  | .uint _, .nat n => word n
  | .address, .nat n => word n
  | .int _, .int i => word (i % 2 ^ 256).toNat
  | .bool, .bool b => word (if b then 1 else 0)
  | .fixedBytes _, .bytes bs => padRight bs
  | .bytes, .bytes bs => word bs.length ++ padRight bs
  | .string, .bytes bs => word bs.length ++ padRight bs
  | .array t k, .list vs =>
    (encParts (List.replicate k t) vs (Ty.headSizes (List.replicate k t))).1 ++
      (encParts (List.replicate k t) vs (Ty.headSizes (List.replicate k t))).2
  | .dynArray t, .list vs =>
    word vs.length ++
      ((encParts (List.replicate vs.length t) vs (Ty.headSizes (List.replicate vs.length t))).1 ++
        (encParts (List.replicate vs.length t) vs (Ty.headSizes (List.replicate vs.length t))).2)
  | .tuple ts, .list vs =>
    (encParts ts vs (Ty.headSizes ts)).1 ++ (encParts ts vs (Ty.headSizes ts)).2
  | _, _ => []

/-- Heads and tails of the components from some index on, given the offset
`off` (relative to the start of the tuple's encoding) at which the first of
their tails starts. -/
def encParts : List Ty → List Val → Nat → Bytes × Bytes
  | t :: ts, v :: vs, off =>
    if t.dynamic then
      (word off ++ (encParts ts vs (off + (enc t v).length)).1,
        enc t v ++ (encParts ts vs (off + (enc t v).length)).2)
    else
      (enc t v ++ (encParts ts vs off).1, (encParts ts vs off).2)
  | _, _, _ => ([], [])
end

/-- The spec's `enc((X(1), ..., X(k)))` of a list of components. -/
def encTuple (ts : List Ty) (vs : List Val) : Bytes :=
  (encParts ts vs (Ty.headSizes ts)).1 ++ (encParts ts vs (Ty.headSizes ts)).2

mutual
/-- Well-typed values (spec section "Types"): `0 < M <= 256`, `M % 8 == 0`
for integers, values in range, `0 < M <= 32` for `bytes<M>`. A `T[]` has fewer
than `2^256` elements, since its length is one word. -/
inductive WT : Ty → Val → Prop
  | uint {m n : Nat} : 0 < m → m ≤ 256 → m % 8 = 0 → n < 2 ^ m → WT (.uint m) (.nat n)
  | int {m : Nat} {i : Int} : 0 < m → m ≤ 256 → m % 8 = 0 →
      -(2 ^ (m - 1) : Int) ≤ i → i < 2 ^ (m - 1) → WT (.int m) (.int i)
  | address {n : Nat} : n < 2 ^ 160 → WT .address (.nat n)
  | bool {b : Bool} : WT .bool (.bool b)
  | fixedBytes {m : Nat} {bs : Bytes} : 0 < m → m ≤ 32 → bs.length = m →
      WT (.fixedBytes m) (.bytes bs)
  | bytes {bs : Bytes} : WT .bytes (.bytes bs)
  | string {bs : Bytes} : WT .string (.bytes bs)
  | array {t : Ty} {k : Nat} {vs : List Val} : WTs (List.replicate k t) vs →
      WT (.array t k) (.list vs)
  | dynArray {t : Ty} {vs : List Val} : vs.length < 2 ^ 256 →
      WTs (List.replicate vs.length t) vs → WT (.dynArray t) (.list vs)
  | tuple {ts : List Ty} {vs : List Val} : WTs ts vs → WT (.tuple ts) (.list vs)

/-- Componentwise `WT`. -/
inductive WTs : List Ty → List Val → Prop
  | nil : WTs [] []
  | cons {t : Ty} {v : Val} {ts : List Ty} {vs : List Val} :
      WT t v → WTs ts vs → WTs (t :: ts) (v :: vs)
end

mutual
/-- Nesting depth of a type, which bounds the decoder's recursion. -/
def Ty.depth : Ty → Nat
  | .array t _ | .dynArray t => t.depth + 1
  | .tuple ts => Ty.depths ts + 1
  | _ => 1

/-- The largest depth of a list of types. -/
def Ty.depths : List Ty → Nat
  | [] => 0
  | t :: ts => max t.depth (Ty.depths ts)
end

/-- Reads `n` bytes at position `q`, failing when they are not all inside the
input. -/
def readN (buf : Bytes) (q n : Nat) : Option Bytes :=
  if q + n ≤ buf.length then some ((buf.drop q).take n) else none

/-- Reads the 32-byte word at `q` as an unsigned integer. -/
def wordAt (buf : Bytes) (q : Nat) : Option Nat :=
  (readN buf q 32).map fromBE

/-- The signed value of a 32-byte word in two's complement. -/
def toSigned (n : Nat) : Int :=
  if n < 2 ^ 255 then n else (n : Int) - 2 ^ 256

/-- Strict decoding of a value word (Solidity ABI coder v2 validation): the
word of a `uint<M>`/`address` is below `2^M`, a `bool` is `0` or `1`, and an
`int<M>` is the sign extension of an `M`-bit value. -/
def decWord : Ty → Nat → Option Val
  | .uint m, n => if n < 2 ^ m then some (.nat n) else none
  | .address, n => if n < 2 ^ 160 then some (.nat n) else none
  | .bool, n => if n = 0 then some (.bool false) else if n = 1 then some (.bool true) else none
  | .int m, n =>
    if -(2 ^ (m - 1) : Int) ≤ toSigned n ∧ toSigned n < 2 ^ (m - 1) then some (.int (toSigned n))
    else none
  | _, _ => none

/-- Decodes the components of a tuple whose encoding starts at `p`, the
component at head offset `h` onwards. A static component is decoded in place;
the head of a dynamic one holds the offset of its encoding relative to `p`. -/
def decList (d : Ty → Bytes → Nat → Option Val) :
    List Ty → Bytes → Nat → Nat → Option (List Val)
  | [], _, _, _ => some []
  | t :: ts, buf, p, h => do
    let v ← if t.dynamic then do
        let o ← wordAt buf (p + h)
        d t buf (p + o)
      else d t buf (p + h)
    let vs ← decList d ts buf p (h + t.headSize)
    pure (v :: vs)

/-- `decList d (List.replicate n t)`, as a loop over the count so that a
hostile length does not build a list of that length first. -/
def decRep (d : Ty → Bytes → Nat → Option Val) (t : Ty) :
    Nat → Bytes → Nat → Nat → Option (List Val)
  | 0, _, _, _ => some []
  | n + 1, buf, p, h => do
    let v ← if t.dynamic then do
        let o ← wordAt buf (p + h)
        d t buf (p + o)
      else d t buf (p + h)
    let vs ← decRep d t n buf p (h + t.headSize)
    pure (v :: vs)

/-- Decodes the value of type `t` whose encoding `enc(X)` starts at `p`.
`fuel` bounds the nesting depth. -/
def dec : Nat → Ty → Bytes → Nat → Option Val
  | 0, _, _, _ => none
  | fuel + 1, t, buf, p =>
    match t with
    | .fixedBytes m => do
      let w ← readN buf p 32
      if (w.drop m).all (· == 0) then some (.bytes (w.take m)) else none
    | .bytes | .string => do
      let n ← wordAt buf p
      let bs ← readN buf (p + 32) n
      pure (.bytes bs)
    | .array t k => (decRep (dec fuel) t k buf p 0).map .list
    | .dynArray t => do
      let n ← wordAt buf p
      let vs ← decRep (dec fuel) t n buf (p + 32) 0
      pure (.list vs)
    | .tuple ts => (decList (dec fuel) ts buf p 0).map .list
    | t => do
      let n ← wordAt buf p
      decWord t n

/-- Decodes a top-level parameter list, `enc((a_1, ..., a_n))` (spec section
"Function Selector and Argument Encoding"). Trailing bytes are ignored. -/
def decode (ts : List Ty) (buf : Bytes) : Option (List Val) :=
  decList (dec (Ty.depths ts)) ts buf 0 0

/-- Encodes a top-level parameter list. -/
def encode (ts : List Ty) (vs : List Val) : Bytes := encTuple ts vs

end OxProofs.Abi
