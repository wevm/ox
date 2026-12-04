import OxProofs.Json
import OxProofs.Keccak.Sponge
import EthLib.Cryptography.Sphincs
import EthLib.Cryptography.Proofs.Sphincs.Correctness

/-!
# leanSPHINCS conformance vectors

leanSPHINCS is the scheme EIP-8504 pins: EthLib's `Cryptography/Sphincs`
module at `c4474ed`. That module is itself Lean and needs no Mathlib, so this
project vendors it verbatim (`vendor/ethlib`), with the Mathlib-free proofs
about it, rather than transcribing it. Everything here is computed by EthLib's
own `keyGen`, `sign` and `verify` with EthLib's Keccak-256;
`src/core/_test/LeanSphincs.lean.vectors.test.ts` checks Ox against every line.

* `key_gen`: the public key of a seed.
* `sign`: the signature of a message under a seed, and EthLib's verdict on it
  with one bit flipped (`field`, `offset`, `mask`) in each region of the
  signature, in the message and in each half of the public key, and at the
  wrong length (`signatureLength`; `null` is EthLib's rejection of the input).

The generator first checks EthLib's Keccak-256 against this project's FIPS 202
sponge (`Keccak.keccak256L`, which `keccak256.json` ties to the spec) on every
input length leanSPHINCS hashes, and refuses to write the file otherwise.
-/

namespace OxProofs.LeanSphincs.Vectors

open EthLib.Cryptography.Sphincs
open EthLib.Cryptography.Sphincs.Constants

def bytes (b : ByteArray) : List UInt8 := b.data.toList

def hex (b : List UInt8) : Json := .str (hexOf b)

/-- EthLib's export `eth_sphincs_key_gen`, for a 32-byte seed. -/
def keyGenBytes (seed : List UInt8) : Option (List UInt8) :=
  if h : seed.length = SEED_LEN then
    some (bytes (encodePublicKey (keyGen ⟨seed.toArray, by simpa using h⟩).2))
  else none

/-- EthLib's export `eth_sphincs_sign`, for a 32-byte seed and message. -/
def signBytes (seed message : List UInt8) : Option (List UInt8) :=
  if hs : seed.length = SEED_LEN then
    if hm : message.length = MESSAGE_LEN then
      match sign ⟨⟨seed.toArray, by simpa using hs⟩⟩ ⟨message.toArray, by simpa using hm⟩ with
      | .ok signature => some (bytes (encodeSignature signature))
      | .error _ => none
    else none
  else none

/-- EthLib's export `eth_sphincs_verify`: `none` when an input has the wrong length. -/
def verifyBytes (publicKey message signature : List UInt8) : Option Bool :=
  match decodePublicKey ⟨publicKey.toArray⟩, decodeSignature ⟨signature.toArray⟩ with
  | .ok pk, .ok sig =>
    if hm : message.length = MESSAGE_LEN then
      some (verify pk ⟨message.toArray, by simpa using hm⟩ sig)
    else none
  | _, _ => none

def verdict (publicKey message signature : List UInt8) : Json :=
  match verifyBytes publicKey message signature with
  | some b => .bool b
  | none => .null

def flip (b : List UInt8) (at_ : Nat) (mask : UInt8) : List UInt8 :=
  b.set at_ (b.getD at_ 0 ^^^ mask)

/-- One bit in each region of a signature: the randomizer, the first FORS
secret and the last FORS path node, and per layer from the bottom up the
counter (low and high byte), the first and last chain values and the first and
last path nodes. -/
def regions : List (String × Nat × UInt8) :=
  [("randomizer", 0, (0x01 : UInt8)), ("fors secret", forsOffset, 0x01),
   ("fors last node", bottomOffset - 1, 0x80)] ++
  (([("bottom", bottomOffset, LOWER_HEIGHT), ("middle", middleOffset, LOWER_HEIGHT),
    ("top", topOffset, TOP_HEIGHT)] : List (String × Nat × Nat)).flatMap fun (name, base, height) =>
    let path := base + COUNTER_LEN + V * N
    [(s!"{name} counter low", base + COUNTER_LEN - 1, (0x01 : UInt8)), (s!"{name} counter high", base, 0x80),
     (s!"{name} first chain", base + COUNTER_LEN, 0x01), (s!"{name} last chain", path - 1, 0x80),
     (s!"{name} first node", path, 0x01), (s!"{name} last node", path + N * height - 1, 0x80)])

def signVector (seed message : List UInt8) : Json :=
  match keyGenBytes seed, signBytes seed message with
  | some pk, some sig =>
    let flipped (name field : String) (at_ : Nat) (mask : UInt8) : Json :=
      let input (f : String) (b : List UInt8) := if f == field then flip b at_ mask else b
      .obj [("field", .str field), ("mask", .num mask.toNat), ("name", .str name),
        ("offset", .num at_),
        ("valid", verdict (input "publicKey" pk) (input "payload" message) (input "signature" sig))]
    let resized (name : String) (sig' : List UInt8) : Json :=
      .obj [("name", .str name), ("signatureLength", .num sig'.length),
        ("valid", verdict pk message sig')]
    let cases :=
      [.obj [("name", .str "signature"), ("valid", verdict pk message sig)]] ++
      (regions.map fun (name, at_, mask) => flipped name "signature" at_ mask) ++
      [flipped "payload first byte" "payload" 0 0x01,
       flipped "payload last byte" "payload" 31 0x80,
       flipped "pk seed" "publicKey" 0 0x01,
       flipped "pk root" "publicKey" 31 0x80,
       resized "one byte short" sig.dropLast,
       resized "one byte long" (sig ++ [0])]
    .obj [("cases", .arr cases), ("payload", hex message), ("privateKey", hex seed),
      ("publicKey", hex pk), ("signature", hex sig), ("type", .str "sign")]
  | _, _ => .obj [("error", .str "sign failed")]

def keyGenVector (seed : List UInt8) : Json :=
  match keyGenBytes seed with
  | some pk => .obj [("privateKey", hex seed), ("publicKey", hex pk), ("type", .str "key_gen")]
  | none => .obj [("error", .str "key_gen failed")]

/-- EthLib's known answer: `SK.seed[i] = 37 i + 11`, `M[i] = 7 i + 3`. -/
def katSeed : List UInt8 := (List.range 32).map fun i => (37 * i + 11).toUInt8
def katMessage : List UInt8 := (List.range 32).map fun i => (7 * i + 3).toUInt8
def counting : List UInt8 := (List.range 32).map (·.toUInt8)

/-- Every input length leanSPHINCS hashes: 44 (key expansion), 80 (PRF), 64
(chain step), 80 (node), 1072 (one-time leaf), 432 (FORS roots), 52 and 64
(encodings), 93 (`PRF_msg`), 84 (`H_msg`), and the rate boundaries around them. -/
def keccakLengths : List Nat :=
  [0, 1, 44, 52, 64, 80, 84, 93, 135, 136, 137, 271, 272, 273, 432, 1071, 1072, 1073]

def keccakAgrees : Bool :=
  keccakLengths.all fun n =>
    let input := (List.range n).map fun i => (i * 131 + n).toUInt8
    bytes ⟨(EthLib.Cryptography.Hash.Keccak.keccak256 ⟨input.toArray⟩).toArray⟩ ==
      Keccak.keccak256L input

/-- The vectors. The signatures are computed in parallel. -/
def file : String × List Json :=
  if !keccakAgrees then ("lean-sphincs.json", [.obj [("error", .str "EthLib Keccak-256 differs")]])
  else
    let signed := [(katSeed, katMessage), (List.replicate 32 0, List.replicate 32 0),
      (counting, List.replicate 32 0xff)]
    let tasks := signed.map fun (seed, message) => Task.spawn fun _ => signVector seed message
    let keys := [katSeed, List.replicate 32 0, List.replicate 32 0xff, counting].map keyGenVector
    ("lean-sphincs.json", keys ++ tasks.map Task.get)

end OxProofs.LeanSphincs.Vectors
