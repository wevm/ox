import OxProofs.TypedData
import OxProofs.Abi.Spec
import OxProofs.Json

/-!
# EIP-712 conformance vectors

EIP-712's "Definition of `encodeData`", "Definition of `hashStruct`", the domain
separator and the `0x19 0x01` digest, with Keccak-256 left symbolic: a hash is
written as `{"keccak": [parts]}` over the concatenation of its parts, and the
vitest suite `src/core/_test/TypedData.lean.vectors.test.ts` evaluates it with
an independent Keccak before comparing with Ox. Type hashes use `oxEncodeType`,
which `oxEncodeType_spec` proves meets the spec's `encodeType`.

`encodeData` per the EIP: "The encoding of a struct instance is
`enc(value₁) ‖ enc(value₂) ‖ … ‖ enc(valueₙ)`", where atomic values are their
32-byte ABI encoding, `bytes` and `string` are `keccak256` of their contents,
arrays are `keccak256` of the concatenated encodings of their elements, and
structs are `hashStruct`. A member missing from the data has no encoding (the
EIP does not define one), so the model rejects it.
-/

namespace OxProofs.TypedData.Vectors

open OxProofs
open OxProofs.Abi (Bytes)

/-- A byte string or a Keccak-256 hash of a concatenation, left symbolic. -/
inductive Sym where
  | lit (bs : Bytes)
  | keccak (parts : List Sym)

partial def Sym.json : Sym → Json
  | .lit bs => .str (hexOf bs)
  | .keccak parts => .obj [("keccak", .arr (parts.map Sym.json))]

/-- A JSON value of a message. -/
inductive DVal where
  | num (i : Int)
  | bool (b : Bool)
  | hex (bs : Bytes)
  | str (s : String)
  | arr (vs : List DVal)
  | obj (kvs : List (String × DVal))

partial def DVal.json : DVal → Json
  | .num i => .obj [("$bigint", .str (toString i))]
  | .bool b => .bool b
  | .hex bs => .str (hexOf bs)
  | .str s => .str s
  | .arr vs => .arr (vs.map DVal.json)
  | .obj kvs => .obj (kvs.map fun (k, v) => (k, v.json))

def utf8 (s : String) : Bytes := s.toUTF8.toList

def digits (s : String) : Option Nat :=
  if s.isEmpty || !s.all Char.isDigit then none else some s.toNat!

/-- An atomic EIP-712 type as an ABI type. -/
def atomic (t : String) : Option Abi.Ty :=
  if t = "address" then some .address
  else if t = "bool" then some .bool
  else if t.startsWith "uint" then (digits (t.drop 4).toString).map .uint
  else if t.startsWith "int" then (digits (t.drop 3).toString).map .int
  else if t.startsWith "bytes" then (digits (t.drop 5).toString).map .fixedBytes
  else none

/-- `enc` of an atomic value, after the range checks of a well-typed value. -/
def encAtomic : Abi.Ty → DVal → Option Bytes
  | .uint m, .num i =>
    if 0 < m ∧ m ≤ 256 ∧ m % 8 = 0 ∧ 0 ≤ i ∧ i < 2 ^ m then some (Abi.enc (.uint m) (.nat i.toNat))
    else none
  | .int m, .num i =>
    if 0 < m ∧ m ≤ 256 ∧ m % 8 = 0 ∧ -(2 ^ (m - 1) : Int) ≤ i ∧ i < 2 ^ (m - 1) then
      some (Abi.enc (.int m) (.int i))
    else none
  | .address, .hex bs => if bs.length = 20 then some (Abi.word (Abi.fromBE bs)) else none
  | .bool, .bool b => some (Abi.enc .bool (.bool b))
  | .fixedBytes m, .hex bs =>
    if 0 < m ∧ m ≤ 32 ∧ bs.length = m then some (Abi.enc (.fixedBytes m) (.bytes bs)) else none
  | _, _ => none

/-- Splits `T[n]`/`T[]` into `T` and the optional length. -/
def splitArray (t : String) : Option (String × Option Nat) :=
  if t.endsWith "]" then
    let cs := t.toList.reverse.drop 1
    let ds := cs.takeWhile Char.isDigit
    match cs.drop ds.length with
    | '[' :: rest =>
      some (String.ofList rest.reverse,
        if ds.isEmpty then none else some (String.ofList ds.reverse).toNat!)
    | _ => none
  else none

def typeHash (types : Types) (s : String) : Sym :=
  .keccak [.lit (utf8 (oxEncodeType types s))]

mutual
/-- `enc(value)` of one member (32 bytes). -/
partial def encField (types : Types) (t : String) (v : DVal) : Option Sym :=
  match splitArray t, v with
  | some (inner, len), .arr vs =>
    if len.all (· == vs.length) then
      (vs.mapM (encField types inner)).map .keccak
    else none
  | some _, _ => none
  | none, v =>
    if t ∈ keys types then (encodeData types t v).map fun parts => .keccak parts
    else if t = "bytes" then match v with | .hex bs => some (.keccak [.lit bs]) | _ => none
    else if t = "string" then match v with | .str s => some (.keccak [.lit (utf8 s)]) | _ => none
    else match atomic t with
      | some ty => (encAtomic ty v).map .lit
      | none => none

/-- `typeHash ‖ encodeData(s)`, the preimage of `hashStruct(s)`. -/
partial def encodeData (types : Types) (s : String) : DVal → Option (List Sym)
  | .obj kvs => do
    let parts ← (fieldsOf types s).mapM fun (n, t) => do
      let v ← kvs.lookup n
      encField types t v
    pure (typeHash types s :: parts)
  | _ => none
end

def hashStruct (types : Types) (s : String) (v : DVal) : Option Sym :=
  (encodeData types s v).map .keccak

/-- `keccak256("\x19\x01" ‖ domainSeparator ‖ hashStruct(message))`. -/
def signPayload (types : Types) (domain : DVal) (primary : String) (message : DVal) : Option Sym := do
  let d ← hashStruct types "EIP712Domain" domain
  let m ← hashStruct types primary message
  pure (.keccak [.lit [0x19, 0x01], d, m])

def optSym : Option Sym → Json
  | none => .null
  | some s => s.json

def typesJson (types : Types) : Json :=
  .obj (types.map fun (s, fs) =>
    (s, .arr (fs.map fun (n, t) => .obj [("name", .str n), ("type", .str t)])))

/-- A case. With `derived`, the `types` written out omit `EIP712Domain`, so Ox
derives it from the domain's present fields (`extractEip712DomainTypes`) and
the model's `EIP712Domain` must list exactly those fields. -/
def case (name : String) (types : Types) (domain : DVal) (primary : String) (message : DVal)
    (derived : Bool := false) : Json :=
  .obj [("derivedDomainType", .bool derived),
    ("domain", domain.json),
    ("domainSeparator", optSym (hashStruct types "EIP712Domain" domain)),
    ("encodeType", .obj ((keys types).map fun s => (s, .str (oxEncodeType types s)))),
    ("hashStruct", optSym (hashStruct types primary message)),
    ("message", message.json),
    ("name", .str name),
    ("primaryType", .str primary),
    ("signPayload", optSym (signPayload types domain primary message)),
    ("types", typesJson (if derived then types.filter (·.1 != "EIP712Domain") else types))]

def hexVal (c : Char) : Nat :=
  if c.toNat ≤ 57 then c.toNat - 48 else c.toNat - 87

def ofHex (s : String) : Bytes :=
  let rec go : List Char → Bytes
    | a :: b :: rest => UInt8.ofNat (hexVal a * 16 + hexVal b) :: go rest
    | _ => []
  go s.toList

def addr (s : String) : DVal := .hex (ofHex s)

def domainType : List Field :=
  [("name", "string"), ("version", "string"), ("chainId", "uint256"),
    ("verifyingContract", "address")]

def domain : DVal :=
  .obj [("chainId", .num 1), ("name", .str "Ether Mail"),
    ("verifyingContract", addr "cccccccccccccccccccccccccccccccccccccccc"), ("version", .str "1")]

def person (name wallet : String) : DVal := .obj [("name", .str name), ("wallet", addr wallet)]

/-- EIP-712's example (`Example.js`). -/
def mailTypes : Types :=
  [("EIP712Domain", domainType),
    ("Mail", [("from", "Person"), ("to", "Person"), ("contents", "string")]),
    ("Person", [("name", "string"), ("wallet", "address")])]

def mail : DVal :=
  .obj [("contents", .str "Hello, Bob!"),
    ("from", person "Cow" "cd2a3d9f938e13cd947ec05abc7fe734df8dd826"),
    ("to", person "Bob" "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")]

def groupTypes : Types :=
  [("EIP712Domain", domainType),
    ("Group", [("name", "string"), ("members", "Person[]"), ("admins", "Person[2]"),
      ("tags", "string[]"), ("blobs", "bytes[]"), ("matrix", "uint8[2][]")]),
    ("Person", [("name", "string"), ("wallets", "address[]")])]

def groupPerson (name : String) (ws : List String) : DVal :=
  .obj [("name", .str name), ("wallets", .arr (ws.map addr))]

def group : DVal :=
  .obj [("admins", .arr [groupPerson "a" [], groupPerson "b" ["1111111111111111111111111111111111111111"]]),
    ("blobs", .arr [.hex [], .hex [0xde, 0xad, 0xbe, 0xef]]),
    ("matrix", .arr [.arr [.num 1, .num 2], .arr [.num 255, .num 0]]),
    ("members", .arr [groupPerson "Cow" ["cd2a3d9f938e13cd947ec05abc7fe734df8dd826",
      "deaddeaddeaddeaddeaddeaddeaddeaddeaddead"], groupPerson "Bob" []]),
    ("name", .str "group"), ("tags", .arr [.str "x", .str "", .str "ünïcödé"])]

/-- A recursive struct: references itself through an array. -/
def treeTypes : Types :=
  [("EIP712Domain", [("name", "string")]),
    ("Node", [("value", "uint256"), ("children", "Node[]"), ("leaf", "Leaf")]),
    ("Leaf", [("data", "bytes32")])]

def leaf (b : Nat) : DVal := .obj [("data", .hex (List.replicate 32 (UInt8.ofNat b)))]

def tree : DVal :=
  .obj [("children", .arr [.obj [("children", .arr []), ("leaf", leaf 1), ("value", .num 1)],
      .obj [("children", .arr [.obj [("children", .arr []), ("leaf", leaf 3), ("value", .num 3)]]),
        ("leaf", leaf 2), ("value", .num 2)]]),
    ("leaf", leaf 0), ("value", .num 0)]

/-- Out-of-order references, a type referenced twice, and array element types. -/
def sortTypes : Types :=
  [("EIP712Domain", [("name", "string"), ("chainId", "uint256")]),
    ("Zeta", [("m", "Mu"), ("a", "Alpha[2][]"), ("b", "Beta"), ("m2", "Mu")]),
    ("Mu", [("c", "Gamma"), ("x", "int8")]),
    ("Alpha", [("c", "Gamma[]")]),
    ("Beta", [("ok", "bool")]),
    ("Gamma", [("v", "int256"), ("w", "bytes1")])]

def gamma (v : Int) : DVal := .obj [("v", .num v), ("w", .hex [0xff])]
def mu (x : Int) : DVal := .obj [("c", gamma (-1)), ("x", .num x)]

def zeta : DVal :=
  .obj [("a", .arr [.arr [.obj [("c", .arr [gamma 5])], .obj [("c", .arr [])]]]),
    ("b", .obj [("ok", .bool true)]), ("m", mu (-128)), ("m2", mu 127)]

def sortDomain : DVal := .obj [("chainId", .num 10), ("name", .str "sort")]

def file : String × List Json := ("typed-data.json", [
  case "EIP-712 example: Mail" mailTypes domain "Mail" mail,
  case "extra message fields are ignored" mailTypes domain "Mail"
    (.obj [("contents", .str "Hello, Bob!"), ("extra", .num 1),
      ("from", person "Cow" "cd2a3d9f938e13cd947ec05abc7fe734df8dd826"),
      ("to", person "Bob" "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")]),
  case "missing struct member" mailTypes domain "Mail"
    (.obj [("contents", .str "Hello, Bob!"),
      ("from", person "Cow" "cd2a3d9f938e13cd947ec05abc7fe734df8dd826")]),
  case "missing atomic member" mailTypes domain "Mail"
    (.obj [("contents", .str "Hello, Bob!"),
      ("from", .obj [("name", .str "Cow")]),
      ("to", person "Bob" "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")]),
  case "arrays of structs, strings, bytes and nested arrays" groupTypes domain "Group" group,
  case "recursive struct" treeTypes (.obj [("name", .str "tree")]) "Node" tree,
  case "sorted, deduplicated dependencies" sortTypes sortDomain "Zeta" zeta,
  case "derived domain type: empty version, chainId 0" (mailTypes.map fun (k, fs) =>
      if k = "EIP712Domain" then (k, [("name", "string"), ("version", "string"), ("chainId", "uint256")])
      else (k, fs))
    (.obj [("chainId", .num 0), ("name", .str "n"), ("version", .str "")]) "Mail" mail (derived := true),
  case "struct names with `:` and `$`"
    [("EIP712Domain", [("name", "string")]),
      ("Hyperliquid:Send", [("dest", "A$b"), ("amount", "uint64"), ("note", "Zed")]),
      ("A$b", [("x", "uint8")]), ("Zed", [("y", "bool")]), ("A", [("z", "bool")])]
    (.obj [("name", .str "hl")]) "Hyperliquid:Send"
    (.obj [("amount", .num 5), ("dest", .obj [("x", .num 1)]), ("note", .obj [("y", .bool false)])]),
  case "integer out of range" sortTypes sortDomain "Mu" (mu 128),
  case "fixed array of the wrong length" groupTypes domain "Group"
    (match group with
      | .obj kvs => .obj (kvs.map fun (k, v) => if k = "admins" then (k, .arr [groupPerson "a" []]) else (k, v))
      | v => v)
])

end OxProofs.TypedData.Vectors
