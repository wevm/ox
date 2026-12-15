import OxProofs.Signature
import OxProofs.Json

/-!
# Conformance vectors for transaction envelopes, authorizations and signatures

`lake exe vectors` writes these to `test/vectors/lean/`:

* `tx-envelope.json` (checked by `src/core/_test/TxEnvelope.lean.vectors.test.ts`):
  signed and unsigned envelopes of every type with edge-case fields, their
  spec encoding (`Tx.encode`) and signing preimage, the EIP-7594 network form
  of a blob transaction, and invalid encodings built by mutating the RLP items
  of valid ones. Every vector carries the spec's verdict (`decode`) and the
  verdict of the Ox model below (`ox`), which is the spec plus the restrictions
  and relaxations Ox documents or tests.
* `authorization.json` (`Authorization.lean.vectors.test.ts`).
* `signature.json` (`Signature.lean.vectors.test.ts`).
-/

namespace OxProofs.Tx.Vectors

open OxProofs OxProofs.Rlp OxProofs.Tx OxProofs.Signature

def maxU256 : Nat := 2 ^ 256 - 1
def maxU64 : Nat := 2 ^ 64 - 1
def maxSafe : Nat := 2 ^ 53 - 1

def bytesN (n seed : Nat) : Bytes := (List.range n).map fun i => UInt8.ofNat (i * 7 + seed)
def addr (b : Nat) : Bytes := List.replicate 19 0x11 ++ [UInt8.ofNat b]
def key (b : Nat) : Bytes := List.replicate 31 0 ++ [UInt8.ofNat b]
/-- A versioned hash with version byte `0x01`. -/
def vhash (b : Nat) : Bytes := 0x01 :: (List.replicate 30 0xab ++ [UInt8.ofNat b])

/-- A low `s` and an `r` well inside the group. -/
def r0 : Nat := 0x9c1f3f9e2a5b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d
def s0 : Nat := 0x2b1a39484756657483920a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f

def jNat (n : Nat) : Json := .str (toString n)
def jBytes (b : Bytes) : Json := .str (hexOf b)

def jAccessList (al : List AccessEntry) : Json :=
  .arr (al.map fun e => .obj [("address", jBytes e.address),
    ("storageKeys", .arr (e.storageKeys.map jBytes))])

def jAuthorization (a : Authorization) : Json :=
  .obj [("address", jBytes a.address), ("chainId", jNat a.chainId), ("nonce", jNat a.nonce),
    ("r", jNat a.r), ("s", jNat a.s), ("yParity", jNat a.yParity)]

def jSig (s : Sig) : Json :=
  .obj [("r", jNat s.r), ("s", jNat s.s), ("yParity", jNat s.yParity)]

def Legacy.json (t : Legacy) (chainId : Option Nat) : Json :=
  .obj ([("data", jBytes t.data), ("gas", jNat t.gas), ("gasPrice", jNat t.gasPrice),
    ("nonce", jNat t.nonce), ("to", jBytes t.to), ("value", jNat t.value)] ++
    match chainId with | some c => [("chainId", jNat c)] | none => [])

def Eip2930.json (t : Eip2930) : Json :=
  .obj [("accessList", jAccessList t.accessList), ("chainId", jNat t.chainId),
    ("data", jBytes t.data), ("gas", jNat t.gas), ("gasPrice", jNat t.gasPrice),
    ("nonce", jNat t.nonce), ("to", jBytes t.to), ("value", jNat t.value)]

def Eip1559.json (t : Eip1559) : Json :=
  .obj [("accessList", jAccessList t.accessList), ("chainId", jNat t.chainId),
    ("data", jBytes t.data), ("gas", jNat t.gas), ("maxFeePerGas", jNat t.maxFeePerGas),
    ("maxPriorityFeePerGas", jNat t.maxPriorityFeePerGas), ("nonce", jNat t.nonce),
    ("to", jBytes t.to), ("value", jNat t.value)]

def Eip4844.json (t : Eip4844) : Json :=
  .obj [("accessList", jAccessList t.accessList),
    ("blobVersionedHashes", .arr (t.blobVersionedHashes.map jBytes)), ("chainId", jNat t.chainId),
    ("data", jBytes t.data), ("gas", jNat t.gas), ("maxFeePerBlobGas", jNat t.maxFeePerBlobGas),
    ("maxFeePerGas", jNat t.maxFeePerGas), ("maxPriorityFeePerGas", jNat t.maxPriorityFeePerGas),
    ("nonce", jNat t.nonce), ("to", jBytes t.to), ("value", jNat t.value)]

def Eip7702.json (t : Eip7702) : Json :=
  .obj [("accessList", jAccessList t.accessList),
    ("authorizationList", .arr (t.authorizationList.map jAuthorization)),
    ("chainId", jNat t.chainId), ("data", jBytes t.data), ("gas", jNat t.gas),
    ("maxFeePerGas", jNat t.maxFeePerGas), ("maxPriorityFeePerGas", jNat t.maxPriorityFeePerGas),
    ("nonce", jNat t.nonce), ("to", jBytes t.to), ("value", jNat t.value)]

def _root_.OxProofs.Tx.Tx.typeName : Tx → String
  | .legacy .. => "legacy" | .eip2930 .. => "eip2930" | .eip1559 .. => "eip1559"
  | .eip4844 .. => "eip4844" | .eip7702 .. => "eip7702"

def _root_.OxProofs.Tx.Tx.fieldsJson : Tx → Json
  | .legacy t s => Legacy.json t ((legacyChainId s.v).bind id)
  | .eip2930 t _ => Eip2930.json t
  | .eip1559 t _ => Eip1559.json t
  | .eip4844 t _ => Eip4844.json t
  | .eip7702 t _ => Eip7702.json t

def _root_.OxProofs.Tx.Tx.sigJson : Tx → Json
  | .legacy _ s => .obj [("r", jNat s.r), ("s", jNat s.s), ("v", jNat s.v)]
  | .eip2930 _ s | .eip1559 _ s | .eip4844 _ s | .eip7702 _ s => jSig s

def _root_.OxProofs.Tx.Tx.signingPreimage? : Tx → Option Bytes
  | .legacy t s => t.signingPreimage s.v
  | .eip2930 t _ => some t.signingPreimage
  | .eip1559 t _ => some t.signingPreimage
  | .eip4844 t _ => some t.signingPreimage
  | .eip7702 t _ => some t.signingPreimage

/-- The extra restrictions Ox applies in `deserialize`/`assert` on inputs the
spec decodes, each of which a test in the repository asserts. `none` means Ox
accepts. -/
def oxFieldRejectReason : Tx → Option String
  | .legacy t s =>
    if (legacyChainId s.v).isNone then some "v is not 27, 28 or >= 35"
    else if s.v = 35 ∨ s.v = 36 then some "v encodes chain ID 0"
    else if s.v > maxSafe then some "v is not a safe integer"
    else if t.gasPrice > maxU256 then some "gasPrice above 2^256 - 1"
    else none
  | .eip2930 t s => typed t.chainId s.yParity t.gasPrice 0 [] none
  | .eip1559 t s => typed t.chainId s.yParity t.maxFeePerGas t.maxPriorityFeePerGas [] none
  | .eip4844 t s =>
    if t.blobVersionedHashes.isEmpty then some "no blob versioned hashes"
    else if t.blobVersionedHashes.any (·.head? ≠ some 0x01) then some "versioned hash version is not 0x01"
    else typed t.chainId s.yParity t.maxFeePerGas t.maxPriorityFeePerGas [] none
  | .eip7702 t s => typed t.chainId s.yParity t.maxFeePerGas t.maxPriorityFeePerGas
      t.authorizationList (some ())
where
  typed (chainId yParity cap tip : Nat) (auths : List Authorization) (_ : Option Unit) :
      Option String :=
    if chainId = 0 ∨ chainId > maxSafe then some "chainId is not a positive safe integer"
    else if yParity > 1 then some "yParity is not 0 or 1"
    else if cap > maxU256 then some "fee cap above 2^256 - 1"
    else if tip > cap then some "maxPriorityFeePerGas above maxFeePerGas"
    else if auths.any (·.chainId > maxSafe) then some "authorization chainId is not a safe integer"
    else none

/-- The Ox model: `oxFieldRejectReason`, plus a `value` above 2^256 - 1. The
spec decoder rejects that too (`value` is an execution-specs `U256`), and Ox's
`assert` checks it so that `serialize` never writes it. -/
def oxRejectReason (tx : Tx) : Option String :=
  let value := match tx with
    | .legacy t _ => t.value
    | .eip2930 t _ => t.value
    | .eip1559 t _ => t.value
    | .eip4844 t _ => t.value
    | .eip7702 t _ => t.value
  if value > maxU256 then some "value above 2^256 - 1" else oxFieldRejectReason tx

def signedVector (name : String) (tx : Tx) : Json :=
  let encoded := tx.encode
  let spec := decode encoded
  let roundTrips := match spec with | some tx' => tx' == tx | none => false
  let reason := oxRejectReason tx
  .obj ([("decodes", .bool roundTrips), ("encoded", jBytes encoded), ("fields", tx.fieldsJson),
    ("kind", .str "signed"), ("name", .str name),
    ("ox", .str (if reason.isNone then "accept" else "reject"))] ++
    (match reason with | some r => [("oxReason", .str r)] | none => []) ++
    [("sigValid", .bool (decide tx.SigFieldsValid)), ("signature", tx.sigJson)] ++
    (match tx.signingPreimage? with | some p => [("signingPreimage", jBytes p)] | none => []) ++
    [("type", .str tx.typeName)])

/-- An unsigned envelope: Ox serializes it as its signing preimage. -/
def unsignedVector (name : String) (tx : Tx) (preimage : Bytes) : Json :=
  .obj [("encoded", jBytes preimage), ("fields", tx.fieldsJson), ("kind", .str "unsigned"),
    ("name", .str name), ("type", .str tx.typeName)]

/-- An encoding the spec rejects. `oxAccepts` names a relaxation Ox applies
deliberately (asserted by a repository test); otherwise Ox must reject. -/
def invalidVector (name : String) (bs : Bytes) (oxAccepts : Option String := none) : Json :=
  .obj ([("decodes", .bool (decode bs).isSome), ("encoded", jBytes bs), ("kind", .str "invalid"),
    ("name", .str name), ("ox", .str (if oxAccepts.isNone then "reject" else "accept"))] ++
    match oxAccepts with | some r => [("oxReason", .str r)] | none => [])

/-! ## Sample transactions -/

def legacyBase : Legacy :=
  { nonce := 9, gasPrice := 20000000000, gas := 21000, to := addr 0x35,
    value := 1000000000000000000, data := [] }

def accessListNested : List AccessEntry :=
  [⟨addr 1, []⟩, ⟨addr 2, [key 0, key 1, List.replicate 32 0xff]⟩, ⟨addr 3, [key 7]⟩]

def eip2930Base : Eip2930 :=
  { chainId := 1, nonce := 3, gasPrice := 1000000000, gas := 50000, to := addr 0x40,
    value := 10, data := [0xde, 0xad, 0xbe, 0xef], accessList := [⟨addr 2, [key 1]⟩] }

def eip1559Base : Eip1559 :=
  { chainId := 1, nonce := 7, maxPriorityFeePerGas := 1500000000, maxFeePerGas := 30000000000,
    gas := 21000, to := addr 0x50, value := 123456789, data := [], accessList := [] }

def eip4844Base : Eip4844 :=
  { chainId := 1, nonce := 1, maxPriorityFeePerGas := 1000000000, maxFeePerGas := 2000000000,
    gas := 100000, to := addr 0x60, value := 0, data := [0x01], accessList := [],
    maxFeePerBlobGas := 1000000000, blobVersionedHashes := [vhash 1] }

def auth (chainId nonce yParity r s : Nat) (a : Nat) : Authorization :=
  { chainId := chainId, address := addr a, nonce := nonce, yParity := yParity, r := r, s := s }

def eip7702Base : Eip7702 :=
  { chainId := 1, nonce := 0, maxPriorityFeePerGas := 1000000000, maxFeePerGas := 2000000000,
    gas := 100000, to := addr 0x70, value := 0, data := [],
    accessList := [], authorizationList := [auth 1 0 0 r0 s0 0x71] }

def sig (y : Nat) : Sig := ⟨y, r0, s0⟩

def signedTxs : List (String × Tx) := [
  ("legacy pre-155 v=27", .legacy legacyBase ⟨27, r0, s0⟩),
  ("legacy pre-155 v=28, contract creation, zero fields",
    .legacy { legacyBase with nonce := 0, gasPrice := 0, gas := 0, value := 0, to := ([] : Bytes), data := bytesN 70 3 } ⟨28, r0, s0⟩),
  ("legacy EIP-155 chainId=1 yParity=0", .legacy legacyBase ⟨v155 1 0, r0, s0⟩),
  ("legacy EIP-155 chainId=1 yParity=1, max uint256 nonce and value",
    .legacy { legacyBase with nonce := maxU256, value := maxU256 } ⟨v155 1 1, r0, s0⟩),
  ("legacy EIP-155 largest chainId with a safe-integer v",
    .legacy legacyBase ⟨v155 (2 ^ 52 - 19) 1, r0, s0⟩),
  ("legacy EIP-155 gasPrice 2^256-1, 300-byte data",
    .legacy { legacyBase with gasPrice := maxU256, data := bytesN 300 1 } ⟨v155 5 0, r0, s0⟩),
  ("legacy short r and s", .legacy legacyBase ⟨v155 1 0, 1, 0x100⟩),
  ("legacy r below 2^248 (leading zero byte when padded)",
    .legacy legacyBase ⟨v155 1 1, 0xff00112233445566778899aabbccddeeff00112233445566778899aabbccdd, s0⟩),
  ("legacy r = 0 and s = 1 (decodes; recover_sender rejects)", .legacy legacyBase ⟨27, 0, 1⟩),
  ("legacy high s (decodes; EIP-2 rejects)", .legacy legacyBase ⟨27, r0, secp256k1n - s0⟩),
  ("legacy v=35 (chain ID 0)", .legacy legacyBase ⟨35, r0, s0⟩),
  ("legacy v=29", .legacy legacyBase ⟨29, r0, s0⟩),
  ("legacy v above 2^53", .legacy legacyBase ⟨v155 (2 ^ 53) 0, r0, s0⟩),
  ("legacy gasPrice 2^256 (Uint field)", .legacy { legacyBase with gasPrice := 2 ^ 256 } ⟨27, r0, s0⟩),
  ("eip2930 single entry access list", .eip2930 eip2930Base (sig 0)),
  ("eip2930 empty access list, contract creation",
    .eip2930 { eip2930Base with accessList := [], to := [] } (sig 1)),
  ("eip2930 nested access list", .eip2930 { eip2930Base with accessList := accessListNested } (sig 1)),
  ("eip2930 max fields", .eip2930 { eip2930Base with chainId := maxSafe, nonce := maxU256, gasPrice := maxU256, gas := maxU64, value := maxU256 } ⟨1, secp256k1n - 1, secp256k1n / 2⟩),
  ("eip2930 zero fields", .eip2930 { eip2930Base with nonce := 0, gasPrice := 0, gas := 0, value := 0, data := [], accessList := [] } (sig 0)),
  ("eip2930 chainId 0", .eip2930 { eip2930Base with chainId := 0 } (sig 0)),
  ("eip2930 chainId 2^53 (uint64, not a safe integer)",
    .eip2930 { eip2930Base with chainId := 2 ^ 53 } (sig 0)),
  ("eip2930 chainId 2^64-1", .eip2930 { eip2930Base with chainId := maxU64 } (sig 0)),
  ("eip1559 default", .eip1559 eip1559Base (sig 0)),
  ("eip1559 tip equals cap, nested access list",
    .eip1559 { eip1559Base with maxPriorityFeePerGas := 7, maxFeePerGas := 7, accessList := accessListNested } (sig 1)),
  ("eip1559 zero fields", .eip1559 { eip1559Base with nonce := 0, maxPriorityFeePerGas := 0, maxFeePerGas := 0, gas := 0, value := 0, to := [] } (sig 0)),
  ("eip1559 max fields", .eip1559 { eip1559Base with nonce := maxU256, maxPriorityFeePerGas := maxU256, maxFeePerGas := maxU256, gas := maxU256, value := maxU256, data := bytesN 56 9 }
      ⟨0, 1, 1⟩),
  ("eip1559 r = 0, s = 0 (decodes; recover_sender rejects)", .eip1559 eip1559Base ⟨0, 0, 0⟩),
  ("eip1559 tip above cap", .eip1559 { eip1559Base with maxPriorityFeePerGas := 31000000000 } (sig 0)),
  ("eip1559 yParity 2", .eip1559 eip1559Base (sig 2)),
  ("eip1559 yParity 27", .eip1559 eip1559Base (sig 27)),
  ("eip1559 fee cap 2^256 (Uint field)",
    .eip1559 { eip1559Base with maxFeePerGas := 2 ^ 256 } (sig 0)),
  ("legacy value 2^256 (U256 field)", .legacy { legacyBase with value := 2 ^ 256 } ⟨v155 1 0, r0, s0⟩),
  ("eip2930 value 2^256 (U256 field)", .eip2930 { eip2930Base with value := 2 ^ 256 } (sig 1)),
  ("eip1559 value 2^256 (U256 field)", .eip1559 { eip1559Base with value := 2 ^ 256 } (sig 0)),
  ("eip4844 value 2^256 (U256 field)", .eip4844 { eip4844Base with value := 2 ^ 256 } (sig 0)),
  ("eip7702 value 2^256 (U256 field)", .eip7702 { eip7702Base with value := 2 ^ 256 } (sig 0)),
  ("eip4844 one blob", .eip4844 eip4844Base (sig 0)),
  ("eip4844 three blobs, nested access list, max blob fee",
    .eip4844 { eip4844Base with blobVersionedHashes := [vhash 1, vhash 2, vhash 3], accessList := accessListNested, maxFeePerBlobGas := maxU256 } (sig 1)),
  ("eip4844 zero fees", .eip4844 { eip4844Base with maxPriorityFeePerGas := 0, maxFeePerGas := 0, maxFeePerBlobGas := 0, gas := 0, nonce := 0 } (sig 1)),
  ("eip4844 no blob hashes", .eip4844 { eip4844Base with blobVersionedHashes := [] } (sig 0)),
  ("eip4844 version byte 0x00",
    .eip4844 { eip4844Base with blobVersionedHashes := [0x00 :: List.replicate 31 1] } (sig 0)),
  ("eip7702 one authorization", .eip7702 eip7702Base (sig 0)),
  ("eip7702 empty authorization list", .eip7702 { eip7702Base with authorizationList := [] } (sig 1)),
  ("eip7702 authorizations with edge fields",
    .eip7702 { eip7702Base with nonce := maxU64, accessList := accessListNested, authorizationList := [auth 0 0 0 1 1 0x72, auth maxSafe maxU64 1 (secp256k1n - 1) s0 0x73, auth 1 5 27 r0 (secp256k1n - s0) 0x74, auth 1 6 255 0 0 0x75] } (sig 1)),
  ("eip7702 authorization chainId 2^53",
    .eip7702 { eip7702Base with authorizationList := [auth (2 ^ 53) 0 0 r0 s0 0x71] } (sig 0)),
  ("eip7702 authorization chainId 2^256-1",
    .eip7702 { eip7702Base with authorizationList := [auth maxU256 0 0 r0 s0 0x71] } (sig 0))
]

def unsignedVectors : List Json := [
  unsignedVector "legacy unsigned pre-155" (.legacy legacyBase default) legacyBase.signingPreimagePre155,
  unsignedVector "legacy unsigned EIP-155 chainId 1" (.legacy legacyBase ⟨v155 1 0, 0, 0⟩)
    (legacyBase.signingPreimage155 1),
  unsignedVector "legacy unsigned EIP-155 chainId 2^52"
    (.legacy { legacyBase with data := bytesN 60 0 } ⟨v155 (2 ^ 52) 0, 0, 0⟩)
    ({ legacyBase with data := bytesN 60 0 }.signingPreimage155 (2 ^ 52)),
  unsignedVector "eip2930 unsigned" (.eip2930 { eip2930Base with accessList := accessListNested } default)
    { eip2930Base with accessList := accessListNested }.signingPreimage,
  unsignedVector "eip1559 unsigned" (.eip1559 eip1559Base default) eip1559Base.signingPreimage,
  unsignedVector "eip4844 unsigned" (.eip4844 eip4844Base default) eip4844Base.signingPreimage,
  unsignedVector "eip7702 unsigned" (.eip7702 eip7702Base default) eip7702Base.signingPreimage
]

/-! ## Invalid encodings, by mutating the items of valid ones -/

def withType (tb : Option UInt8) (items : List Item) : Bytes :=
  match tb with
  | some b => b :: Rlp.encode (.list items)
  | none => Rlp.encode (.list items)

def setAt (items : List Item) (i : Nat) (x : Item) : List Item := items.set i x

def leadingZero : Item → Item
  | .bytes b => .bytes (0 :: b)
  | x => x

/-- The integer field positions of each type, with their names. -/
def intFields : Tx → List (Nat × String)
  | .legacy .. => [(0, "nonce"), (1, "gasPrice"), (2, "gas"), (4, "value"), (6, "v"), (7, "r"), (8, "s")]
  | .eip2930 .. => [(0, "chainId"), (1, "nonce"), (2, "gasPrice"), (3, "gas"), (5, "value"),
      (8, "yParity"), (9, "r"), (10, "s")]
  | .eip1559 .. => [(0, "chainId"), (1, "nonce"), (2, "maxPriorityFeePerGas"), (3, "maxFeePerGas"),
      (4, "gas"), (6, "value"), (9, "yParity"), (10, "r"), (11, "s")]
  | .eip4844 .. => [(0, "chainId"), (1, "nonce"), (2, "maxPriorityFeePerGas"), (3, "maxFeePerGas"),
      (4, "gas"), (6, "value"), (9, "maxFeePerBlobGas"), (11, "yParity"), (12, "r"), (13, "s")]
  | .eip7702 .. => [(0, "chainId"), (1, "nonce"), (2, "maxPriorityFeePerGas"), (3, "maxFeePerGas"),
      (4, "gas"), (6, "value"), (10, "yParity"), (11, "r"), (12, "s")]

def _root_.OxProofs.Tx.Tx.items (tx : Tx) : List Item := match tx.item with | .list xs => xs | _ => []

def bases : List Tx := [
  .legacy legacyBase ⟨v155 1 0, r0, s0⟩,
  .eip2930 { eip2930Base with accessList := accessListNested } (sig 1),
  .eip1559 eip1559Base (sig 1),
  .eip4844 eip4844Base (sig 0),
  .eip7702 eip7702Base (sig 1)
]

def mutations (tx : Tx) : List Json :=
  let tb := tx.typeByte
  let xs := tx.items
  let n := tx.typeName
  let lz := (intFields tx).map fun (i, f) =>
    invalidVector s!"{n} leading zero in {f}" (withType tb (setAt xs i (leadingZero (xs.getD i default))))
  let shape := [
    invalidVector s!"{n} one field missing" (withType tb xs.dropLast),
    invalidVector s!"{n} extra field" (withType tb (xs ++ [.bytes []])),
    invalidVector s!"{n} nonce given as a list" (withType tb (setAt xs (if tb.isNone then 0 else 1) (.list []))),
    invalidVector s!"{n} 33-byte value" (withType tb (setAt xs (if tb.isNone then 4 else
      match tx with | .eip2930 .. => 5 | _ => 6) (ofNat (2 ^ 256)))),
    invalidVector s!"{n} 33-byte nonce" (withType tb (setAt xs (if tb.isNone then 0 else 1) (ofNat (2 ^ 256)))),
    invalidVector s!"{n} 19-byte to" (withType tb (setAt xs (if tb.isNone then 3 else
      match tx with | .eip2930 .. => 4 | _ => 5) (.bytes (bytesN 19 1)))),
    invalidVector s!"{n} 21-byte to" (withType tb (setAt xs (if tb.isNone then 3 else
      match tx with | .eip2930 .. => 4 | _ => 5) (.bytes (bytesN 21 1)))),
    invalidVector s!"{n} trailing byte" (withType tb xs ++ [0x00])]
  let typed := if tb.isNone then [] else
    let alIdx := match tx with | .eip2930 .. => 7 | _ => 8
    [invalidVector s!"{n} 9-byte chainId" (withType tb (setAt xs 0 (ofNat (2 ^ 64)))),
     invalidVector s!"{n} access list entry with a 19-byte address"
       (withType tb (setAt xs alIdx (accessListItem [⟨bytesN 19 2, []⟩]))),
     invalidVector s!"{n} access list storage key of 31 bytes"
       (withType tb (setAt xs alIdx (accessListItem [⟨addr 1, [bytesN 31 2]⟩]))),
     invalidVector s!"{n} access list entry with three items"
       (withType tb (setAt xs alIdx (.list [.list [.bytes (addr 1), .list [], .list []]]))),
     invalidVector s!"{n} access list given as the empty string"
       (withType tb (setAt xs alIdx (.bytes [])))
       (some "an empty byte string reads as an empty access list (repository raw tests use `0x`)"),
     invalidVector s!"{n} payload is a byte string" (withType tb [] |>.take 1 |>.append (Rlp.encode (.bytes [1, 2, 3]))),
     invalidVector s!"{n} payload under type byte 0x05" (0x05 :: Rlp.encode (.list xs)),
     invalidVector s!"{n} payload under type byte 0x00" (0x00 :: Rlp.encode (.list xs)),
     invalidVector s!"{n} payload under type byte 0x7f" (0x7f :: Rlp.encode (.list xs))]
  lz ++ shape ++ typed

def extraInvalid : List Json :=
  let x4 := (Tx.eip4844 eip4844Base (sig 0)).items
  let x7 := (Tx.eip7702 eip7702Base (sig 1)).items
  let a := auth 1 0 0 r0 s0 0x71
  let authWith (it : Item) := withType (some 0x04) (setAt x7 9 (.list [it]))
  [invalidVector "empty input" [],
   invalidVector "eip4844 31-byte blob versioned hash"
     (withType (some 0x03) (setAt x4 10 (.list [.bytes (bytesN 31 1)]))),
   invalidVector "eip4844 without to (blob transactions cannot create contracts)"
     (withType (some 0x03) (setAt x4 5 (.bytes []))),
   invalidVector "eip7702 without to (set-code transactions cannot create contracts)"
     (withType (some 0x04) (setAt x7 5 (.bytes []))),
   invalidVector "eip7702 9-byte nonce (uint64)" (withType (some 0x04) (setAt x7 1 (ofNat (2 ^ 64)))),
   invalidVector "eip7702 authorization with five items"
     (authWith (.list (match a.item with | .list ys => ys.dropLast | _ => []))),
   invalidVector "eip7702 authorization with a 19-byte address"
     (authWith ({ a with address := bytesN 19 1 }).item),
   invalidVector "eip7702 authorization 9-byte nonce (uint64)"
     (authWith (.list [ofNat 1, .bytes (addr 0x71), ofNat (2 ^ 64), ofNat 0, ofNat r0, ofNat s0])),
   invalidVector "eip7702 authorization yParity 256 (uint8)"
     (authWith (.list [ofNat 1, .bytes (addr 0x71), ofNat 0, ofNat 256, ofNat r0, ofNat s0])),
   invalidVector "eip7702 authorization leading zero in chainId"
     (authWith (.list [.bytes [0, 1], .bytes (addr 0x71), ofNat 0, ofNat 0, ofNat r0, ofNat s0])),
   invalidVector "eip7702 authorization leading zero in nonce"
     (authWith (.list [ofNat 1, .bytes (addr 0x71), .bytes [0, 5], ofNat 0, ofNat r0, ofNat s0])),
   invalidVector "eip7702 authorization leading zero in yParity"
     (authWith (.list [ofNat 1, .bytes (addr 0x71), ofNat 0, .bytes [0, 1], ofNat r0, ofNat s0])),
   invalidVector "eip7702 authorization leading zero in r"
     (authWith (.list [ofNat 1, .bytes (addr 0x71), ofNat 0, ofNat 0, .bytes (0 :: toBE r0), ofNat s0])),
   invalidVector "legacy list under type byte 0x02"
     (0x02 :: Rlp.encode (Tx.legacy legacyBase ⟨27, r0, s0⟩).item),
   invalidVector "legacy 6-field unsigned form" (Rlp.encode (.list legacyBase.body))
     (some "deserialize reads unsigned envelopes"),
   invalidVector "eip1559 9-field unsigned form" eip1559Base.signingPreimage
     (some "deserialize reads unsigned envelopes")]

/-! ## EIP-7594 network form -/

def networkVector : Json :=
  let t := eip4844Base
  let s := sig 0
  let sc : Sidecar := ⟨[List.replicate bytesPerBlob 0], [bytesN 48 5],
    (List.range cellsPerExtBlob).map fun i => bytesN 48 i⟩
  let bs := encode4844Network t s sc
  let ok := match decode4844Network bs with | some (tx, sc') => tx == .eip4844 t s && sc' == sc | none => false
  .obj [("canonical", jBytes (Tx.eip4844 t s).encode), ("decodes", .bool ok), ("encoded", jBytes bs),
    ("fields", Eip4844.json t), ("kind", .str "network"), ("name", .str "eip4844 EIP-7594 network form, one zero blob"),
    ("sidecars", .obj [("blobs", .num sc.blobs.length), ("cellProofs", .arr (sc.cellProofs.map jBytes)),
      ("commitments", .arr (sc.commitments.map jBytes))]),
    ("signature", jSig s), ("type", .str "eip4844")]

def txEnvelopeVectors : List Json :=
  signedTxs.map (fun (n, tx) => signedVector n tx) ++ unsignedVectors ++
    bases.flatMap mutations ++ extraInvalid ++ [networkVector]

/-! ## Authorizations -/

def authorizationVector (name : String) (a : Authorization) : Json :=
  .obj [("authorization", jAuthorization a), ("name", .str name),
    ("signingPreimage", jBytes a.signingPreimage), ("tuple", jBytes (Rlp.encode a.item))]

def authorizationVectors : List Json := [
  authorizationVector "zero chainId and nonce" (auth 0 0 0 r0 s0 0x10),
  authorizationVector "chainId 1, yParity 1" (auth 1 1 1 r0 s0 0x11),
  authorizationVector "largest safe chainId, max uint64 nonce" (auth maxSafe maxU64 0 1 1 0x12),
  authorizationVector "yParity 27 (uint8)" (auth 10 7 27 (secp256k1n - 1) (secp256k1n / 2) 0x13),
  authorizationVector "yParity 255, r and s zero" (auth 10 7 255 0 0 0x14),
  authorizationVector "short r and s" (auth 1 2 1 0x80 0x7f 0x15)
]

/-! ## Signatures -/

def signatureVector (name : String) (r s : Nat) (y : Option Nat) : Json :=
  let ok := decide (OxAssert r s y)
  .obj ([("eip2", .bool (decide (ValidRS r s) && (y.getD 0 ≤ 1))), ("kind", .str "signature"),
    ("name", .str name), ("oxValid", .bool ok), ("r", jNat r), ("s", jNat s)] ++
    (match y with | some y => [("yParity", jNat y)] | none => []) ++
    (if ok && r < 2 ^ 256 && s < 2 ^ 256 then
      [("compact", jBytes (oxToCompact r s)), ("hex", jBytes (oxToHex r s y))] ++
      (match y with
        | some y => [("recovered", jBytes (oxToRecovered r s y)),
            ("tuple", jBytes (Rlp.encode (.list (Sig.mk y r s).items)))]
        | none => [])
     else []))

/-- A 65-byte hex whose last byte is `v`: `fromHex` reads `vToYParity(v)`. -/
def fromHexVector (v : Nat) : Json :=
  let bs := be32 r0 ++ be32 s0 ++ [UInt8.ofNat v]
  .obj ([("hex", jBytes bs), ("kind", .str "fromHex"), ("name", .str s!"65-byte hex with v = {v}")] ++
    match oxFromHex bs with
    | some (_, _, some y) => [("yParity", jNat y)]
    | _ => [])

def signatureVectors : List Json :=
  [signatureVector "typical, yParity 0" r0 s0 (some 0),
   signatureVector "typical, yParity 1" r0 s0 (some 1),
   signatureVector "no yParity" r0 s0 none,
   signatureVector "r = 1, s = 1" 1 1 (some 0),
   signatureVector "r = n - 1, s = n / 2 (largest EIP-2 values)" (secp256k1n - 1) (secp256k1n / 2) (some 1),
   signatureVector "s = n / 2 + 1 (high s)" r0 (secp256k1n / 2 + 1) (some 0),
   signatureVector "r = 0" 0 s0 (some 0),
   signatureVector "s = 0" r0 0 (some 1),
   signatureVector "r = n" secp256k1n s0 (some 0),
   signatureVector "r = 2^256 - 1, s = 2^256 - 1" maxU256 maxU256 (some 1),
   signatureVector "r = 2^256" (2 ^ 256) s0 (some 0),
   signatureVector "s = 2^256" r0 (2 ^ 256) (some 0),
   signatureVector "yParity 2" r0 s0 (some 2),
   signatureVector "yParity 27" r0 s0 (some 27)] ++
  ([0, 1, 2, 26, 27, 28, 29, 34, 35, 36, 37, 38, 255].map fromHexVector) ++
  [.obj [("hex", jBytes (bytesN 63 1)), ("kind", .str "fromHex"), ("name", .str "63 bytes")],
   .obj [("hex", jBytes (bytesN 66 1)), ("kind", .str "fromHex"), ("name", .str "66 bytes")],
   .obj [("hex", jBytes (2 :: (be32 r0 ++ be32 s0))), ("kind", .str "fromRecoveredBytes"),
     ("name", .str "recovered bytes with first byte 2")],
   .obj [("hex", jBytes (27 :: (be32 r0 ++ be32 s0))), ("kind", .str "fromRecoveredBytes"),
     ("name", .str "recovered bytes with first byte 27")]]

end OxProofs.Tx.Vectors
