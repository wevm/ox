import OxProofs.Json
import OxProofs.Keccak.Sponge
import OxProofs.LeanSphincs.Layout

/-!
# leanSPHINCS conformance vectors

Everything here is computed by the transcribed model (`Scheme.lean`,
`Layout.lean`) with Keccak-256 as the hash, the byte-level sponge
`Keccak.keccak256L` that `keccak256.json` checks against the FIPS 202
transcription. `src/core/_test/LeanSphincs.lean.vectors.test.ts` checks Ox
against every line.

* `configuration`: the 59 configurations of upstream `FORS/Main.lean`
  (`configurations`, `compactConfigurations`), each with its signature limit at
  127 bits and the signature size `signatureSize` gives.
* `sign`: a seed and a message under a configuration: the public key of
  `keygenFromSeed (configuredSeed seed)`, the signature `sign` returns, and the
  model's verdict on that signature with one bit flipped in each region of the
  signature, the message and the public key, and at the wrong length.
* `verify`: the model's verdict on the signatures of sphincs.art's EVM tests
  (`test/vectors/lean-sphincs/evm.json`), signed by its Python reference and its
  Rust crate.

The model counts its hash calls (`StateM Nat`), and the generator refuses to
write a key whose generation did not take upstream's exact count
(`Prefix.hashCalls_keygenFromSeed`: `c · 2^k + 2 (t - k) + 1` for a top layer
of height `t` with `k` of it kept, `c = 226`, or `498` for the compact code).
-/

namespace OxProofs.LeanSphincs.Vectors

/-- The little-endian number of a byte string. -/
def leNat (bs : List UInt8) : Nat := bs.foldr (fun b acc => b.toNat + 256 * acc) 0

/-- Keccak-256 as the hash oracle, counting the calls. A state monad rather than
`Id`: the compiler may move a let-bound `Id` result into the closures that read
it, which re-runs it on every read. -/
instance : HashQuery (StateM Nat) :=
  ⟨fun input => modifyGet fun n => (BitVec.ofNat 256 (leNat (Keccak.keccak256L input)), n + 1)⟩

/-- A proven configuration: code, lifetime, shape, and its parameters. -/
structure Configuration where
  code : String
  lifetime : Nat
  shape : String
  params : Params

/-- Upstream `FORS/Main.lean`: the 39 configurations of `requestedSecurity` and the
20 of `requestedSecurityCompact`, with their lifetimes (`scripts/scheme.py`). -/
def configurations : List Configuration := [
  ⟨"signer", 24, "pruned", .pruned 20 20 24 10 17_650_000⟩,
  ⟨"signer", 24, "pruned", .pruned 20 14 24 10 327_400⟩,
  ⟨"signer", 24, "pruned", .pruned 20 13 24 10 168_300⟩,
  ⟨"signer", 24, "pruned", .pruned 20 12 24 10 86_430⟩,
  ⟨"signer", 24, "pruned", .pruned 20 10 24 10 22_850⟩,
  ⟨"signer", 24, "pruned", .pruned 20 8 24 10 6_036⟩,
  ⟨"signer", 26, "pruned", .pruned 22 22 24 10 72_220_000⟩,
  ⟨"signer", 26, "pruned", .pruned 22 20 24 10 19_240_000⟩,
  ⟨"signer", 26, "pruned", .pruned 22 14 24 10 356_000⟩,
  ⟨"signer", 26, "pruned", .pruned 22 13 24 10 182_800⟩,
  ⟨"signer", 26, "pruned", .pruned 22 12 24 10 93_890⟩,
  ⟨"signer", 26, "pruned", .pruned 22 10 24 10 24_790⟩,
  ⟨"signer", 26, "pruned", .pruned 22 8 24 10 6_547⟩,
  ⟨"signer", 28, "pruned", .pruned 24 24 24 10 293_000_000⟩,
  ⟨"signer", 28, "pruned", .pruned 24 20 24 10 20_920_000⟩,
  ⟨"signer", 28, "pruned", .pruned 24 14 24 10 387_200⟩,
  ⟨"signer", 28, "pruned", .pruned 24 13 24 10 198_700⟩,
  ⟨"signer", 28, "pruned", .pruned 24 12 24 10 101_900⟩,
  ⟨"signer", 28, "pruned", .pruned 24 10 24 10 26_860⟩,
  ⟨"signer", 28, "pruned", .pruned 24 8 24 10 7_099⟩,
  ⟨"signer", 30, "pruned", .pruned 26 26 24 10 1_182_000_000⟩,
  ⟨"signer", 30, "pruned", .pruned 26 20 24 10 22_750_000⟩,
  ⟨"signer", 30, "pruned", .pruned 26 14 24 10 419_700⟩,
  ⟨"signer", 30, "pruned", .pruned 26 13 24 10 215_400⟩,
  ⟨"signer", 30, "pruned", .pruned 26 12 24 10 110_500⟩,
  ⟨"signer", 30, "pruned", .pruned 26 10 24 10 29_130⟩,
  ⟨"signer", 30, "pruned", .pruned 26 8 24 10 7_677⟩,
  ⟨"signer", 32, "pruned", .pruned 28 28 24 10 4_731_000_000⟩,
  ⟨"signer", 32, "pruned", .pruned 28 20 24 10 24_710_000⟩,
  ⟨"signer", 32, "pruned", .pruned 28 14 24 10 455_600⟩,
  ⟨"signer", 32, "pruned", .pruned 28 13 24 10 233_500⟩,
  ⟨"signer", 32, "pruned", .pruned 28 12 24 10 119_800⟩,
  ⟨"signer", 32, "pruned", .pruned 28 10 24 10 31_600⟩,
  ⟨"signer", 32, "pruned", .pruned 28 8 24 10 8_313⟩,
  ⟨"signer", 24, "layered", .layered 24 3 7 19 9 16_777_216⟩,
  ⟨"signer", 26, "layered", .layered 24 3 7 23 9 73_380_000⟩,
  ⟨"signer", 28, "layered", .layered 24 3 7 24 10 293_000_000⟩,
  ⟨"signer", 30, "layered", .layered 26 3 8 24 10 1_182_000_000⟩,
  ⟨"signer", 32, "layered", .layered 28 3 9 24 10 4_731_000_000⟩,
  ⟨"compact", 24, "pruned", .compactPruned 22 22 13 13 21_550_000⟩,
  ⟨"compact", 24, "pruned", .compactPruned 22 20 13 13 6_274_000⟩,
  ⟨"compact", 24, "pruned", .compactPruned 22 12 13 13 39_830⟩,
  ⟨"compact", 26, "pruned", .compactPruned 24 24 13 13 86_380_000⟩,
  ⟨"compact", 26, "pruned", .compactPruned 24 20 13 13 7_404_000⟩,
  ⟨"compact", 26, "pruned", .compactPruned 24 12 13 13 47_120⟩,
  ⟨"compact", 28, "pruned", .compactPruned 26 26 13 13 345_500_000⟩,
  ⟨"compact", 28, "pruned", .compactPruned 26 20 13 13 8_626_000⟩,
  ⟨"compact", 28, "pruned", .compactPruned 26 12 13 13 55_120⟩,
  ⟨"compact", 30, "pruned", .compactPruned 28 28 13 13 1_382_000_000⟩,
  ⟨"compact", 30, "pruned", .compactPruned 28 20 13 13 9_997_000⟩,
  ⟨"compact", 30, "pruned", .compactPruned 28 12 13 13 64_190⟩,
  ⟨"compact", 32, "pruned", .compactPruned 28 28 16 13 7_116_000_000⟩,
  ⟨"compact", 32, "pruned", .compactPruned 28 20 16 13 41_810_000⟩,
  ⟨"compact", 32, "pruned", .compactPruned 28 12 16 13 179_200⟩,
  ⟨"compact", 24, "layered", .compactLayered 26 3 8 13 11 17_950_000⟩,
  ⟨"compact", 26, "layered", .compactLayered 28 3 8 13 11 78_380_000⟩,
  ⟨"compact", 28, "layered", .compactLayered 28 3 8 15 11 543_300_000⟩,
  ⟨"compact", 30, "layered", .compactLayered 28 3 8 17 11 1_648_000_000⟩,
  ⟨"compact", 32, "layered", .compactLayered 28 3 8 21 11 6_122_000_000⟩
]

def find? (code : String) (lifetime : Nat) (shape : String) (b : Option Nat) : Option Configuration :=
  configurations.find? fun c =>
    c.code == code && c.lifetime == lifetime && c.shape == shape &&
      (b.all fun b => c.params.subtreeHeight == b)

/-- The layer heights, top layer first. -/
def layerHeights [Params] : List Nat :=
  (List.finRange numLayers).map layerHeight

def describe (c : Configuration) : List (String × Json) :=
  letI := c.params
  [("code", .str c.code), ("lifetime", .num c.lifetime), ("shape", .str c.shape)] ++
    (if c.shape == "pruned" then [("keptHeight", .num subtreeHeight)] else [])

def configurationVector (c : Configuration) : Json :=
  letI := c.params
  .obj (describe c ++ [
    ("forsHeight", .num forsHeight),
    ("forsTrees", .num forsTrees),
    ("height", .num totalHeight),
    ("keptHeight", .num subtreeHeight),
    ("layerHeights", .arr (layerHeights.map .num)),
    ("signatureLimit", .num signatureLimit),
    ("signatureSize", .num signatureSize),
    ("type", .str "configuration")])

/-- `xor` one byte of a byte string. -/
def flip (bytes : List UInt8) (at_ : Nat) (mask : UInt8) : List UInt8 :=
  bytes.set at_ (bytes.getD at_ 0 ^^^ mask)

def toMessage (bytes : List UInt8) : Message := BitVec.ofNat 256 (leNat bytes)

def toPublicKey (bytes : List UInt8) : PublicKey :=
  ⟨BitVec.ofNat 128 (leNat (bytes.drop 16)), BitVec.ofNat 128 (leNat (bytes.take 16))⟩

/-- The model's verdict on bytes. -/
def verdict [Params] (publicKey message signature : List UInt8) : Bool :=
  ((verifyBytes (m := StateM Nat) (toPublicKey publicKey) (toMessage message) signature).run 0).1

/-- One bit in each region of a signature: the randomizer, the first secret and
the last auth node of FORS, and per layer from the bottom up the counter (low
and high byte), the first and last chain values and the first and last path
nodes. -/
def regions [Params] : List (String × Nat × UInt8) :=
  let fors := 16 + 16 * forsTrees * (forsHeight + 1)
  [("randomizer", 0, 0x01), ("fors secret", 16, 0x01), ("fors last node", fors - 1, 0x80)] ++
  ((List.range numLayers).flatMap fun k =>
    let lay := layerUp k
    let base := layerOffset lay
    let path := base + 4 + 16 * numChains
    let last := path + 16 * layerHeight lay - 16
    [(s!"layer {k} counter low", base + 3, 0x01), (s!"layer {k} counter high", base, 0x80),
     (s!"layer {k} first chain", base + 4, 0x01), (s!"layer {k} last chain", path - 1, 0x80),
     (s!"layer {k} first node", path, 0x01), (s!"layer {k} last node", last, 0x80)])

def hex (bytes : List UInt8) : Json := .str (hexOf bytes)

def signVector (c : Configuration) (seed message : List UInt8) : Json :=
  letI := c.params
  let run {α} (x : StateM Nat α) : α × Nat := x.run 0
  let (S, _) := run (configuredSeed seed)
  let ((publicKey, secretKey), calls) := run (Seeded.keygenFromSeed S)
  let top := maxLayerHeight
  let kept := subtreeHeight - lowerHeight * (numLayers - 1)
  let leafCost := if winternitzBits = 2 then 226 else 498
  if calls != leafCost * 2 ^ kept + 2 * (top - kept) + 1 then
    .obj [("error", .str s!"key generation took {calls} hash calls")]
  else
  match (run (Seeded.sign secretKey (toMessage message))).1 with
  | none => .obj [("error", .str "sign returned none")]
  | some signature =>
    let pk := serializePublicKey publicKey
    let sig := serializeSignature signature
    let case (name : String) (pk' message' sig' : List UInt8) : Json :=
      .obj [("name", .str name), ("payload", hex message'), ("publicKey", hex pk'),
        ("signature", hex sig'), ("valid", .bool (verdict pk' message' sig'))]
    let cases :=
      [case "signature" pk message sig] ++
      (regions.map fun (name, at_, mask) => case name pk message (flip sig at_ mask)) ++
      [case "payload first byte" pk (flip message 0 0x01) sig,
       case "payload last byte" pk (flip message 31 0x80) sig,
       case "public parameter" (flip pk 0 0x01) message sig,
       case "root" (flip pk 31 0x80) message sig,
       case "one byte short" pk message sig.dropLast,
       case "one byte long" pk message (sig ++ [0])]
    .obj (describe c ++ [
      ("cases", .arr cases),
      ("payload", hex message),
      ("privateKey", hex seed),
      ("publicKey", hex pk),
      ("signature", hex sig),
      ("type", .str "sign")])

/-- The value of `"key":` in one line of `evm.json`, without quotes. -/
def field (line key : String) : String :=
  match line.splitOn s!"\"{key}\":" with
  | _ :: rest :: _ => ((rest.splitOn ",").headD "").replace "\"" "" |>.replace "}" ""
  | _ => ""

def unhex (s : String) : List UInt8 :=
  let digit (c : Char) : Nat :=
    if c.isDigit then c.toNat - 48 else c.toLower.toNat - 87
  let rec go : List Char → List UInt8
    | a :: b :: rest => (16 * digit a + digit b).toUInt8 :: go rest
    | _ => []
  go ((s.toList.drop 2))

/-- The model's verdict on one signature of `evm.json`, under the full key of a
pruned configuration (the verifier does not read the kept height). -/
def verifyVector (line : String) : Option Json := do
  let code := field line "code"
  let shape := field line "shape"
  let lifetime ← (field line "lifetime").toNat?
  let c ← configurations.find? fun c =>
    c.code == code && c.lifetime == lifetime && c.shape == shape &&
      c.params.subtreeHeight == c.params.totalHeight
  letI := c.params
  let valid := verdict (unhex (field line "publicKey")) (unhex (field line "payload"))
    (unhex (field line "signature"))
  return .obj [("case", .str (field line "case")), ("type", .str "verify"),
    ("valid", .bool valid), ("verifier", .str (field line "verifier"))]

def seed7 : List UInt8 := List.replicate 32 7
/-- The message of sphincs.art's EVM vectors, `m[i] = 3 i + 1`. -/
def message3 : List UInt8 := (List.range 32).map fun i => (3 * i + 1).toUInt8

/-- The configurations signed in full. The first two are the Rust crate's
`SignerP24` and `SignerU24` EVM vectors; the compact layered key of `2^24` is the
cheapest compact configuration to sign (a pruned compact key builds at least
`2^12` one-time keys of 498 hashes). -/
def signed : List (String × Nat × String × Option Nat × List UInt8 × List UInt8) := [
  ("signer", 24, "pruned", some 8, seed7, message3),
  ("signer", 24, "layered", none, seed7, message3),
  ("compact", 24, "layered", none, seed7, message3),
  ("signer", 26, "pruned", some 8, (List.range 32).map (·.toUInt8), List.replicate 32 0xff)]

/-- The vectors. The signatures are computed in parallel: each takes from half a
minute to three minutes. -/
def file (evm : List String) : String × List Json :=
  let tasks := signed.map fun (code, lifetime, shape, b, seed, message) =>
    Task.spawn fun _ =>
      match find? code lifetime shape b with
      | some c => signVector c seed message
      | none => .obj [("error", .str s!"no configuration {code} {lifetime} {shape}")]
  let verify := evm.filterMap fun line =>
    if line.startsWith "{" then some ((verifyVector line).getD (.obj [("error", .str line)])) else none
  ("lean-sphincs.json",
    configurations.map configurationVector ++ tasks.map Task.get ++ verify)

end OxProofs.LeanSphincs.Vectors
