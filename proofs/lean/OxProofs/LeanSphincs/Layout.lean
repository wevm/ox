import OxProofs.LeanSphincs.Scheme

/-!
# leanSPHINCS: bytes on the wire

The signature's byte layout is upstream's `FORS/Scheme/Layout.lean`
(`serializeTree`, `serializeLayer`, `serializeSignature`): the randomizer, per
FORS tree the secret and its `a` auth nodes, then per layer from the bottom up
the big-endian WOTS+C counter, the chain values and the path. The public key is
`P || root` (`Signature::to_bytes` and `PublicKey::to_bytes` of the Rust crate,
`crates/sphincs/src/scheme.rs`).

Upstream's model stops at the structured `Signature`; a verifier reads bytes.
`deserializeSignature` is this project's reader, `Signature::from_bytes` of the
Rust crate: it accepts exactly the inputs of the configuration's length.
`configuredSeed` is the Rust crate's `configured_seed`, the one hash before
`Gen` that binds the configuration into the seed; upstream's model starts from
its output, `S`.
-/

namespace OxProofs.LeanSphincs

variable [Params]

open Concrete

/-- The layer `k` places above the bottom one. -/
def layerUp (k : Nat) : Layer := ⟨numLayers - 1 - k, by have := Params.numLayers_pos; omega⟩

def serializeTree (opening : TreeOpening) : List UInt8 :=
  bytesLE 16 opening.secret ++ (List.ofFn opening.path).flatMap (bytesLE 16)

def serializeLayer {lay : Layer} (part : LayerSignature lay) : List UInt8 :=
  bytesBE 4 part.counter ++ (List.ofFn part.chainValues).flatMap (bytesLE 16) ++
    (List.ofFn part.path).flatMap (bytesLE 16)

def serializeSignature (signature : Signature) : List UInt8 :=
  bytesLE 16 signature.randomness ++
  (List.ofFn fun κ : FTree => serializeTree (signature.fors κ)).flatten ++
  (List.ofFn fun k : Fin numLayers => serializeLayer (signature.layers (layerUp k.val))).flatten

/-- `P || root`. -/
def serializePublicKey (publicKey : PublicKey) : List UInt8 :=
  bytesLE 16 publicKey.parameter ++ bytesLE 16 publicKey.root

/-- `16 + 16 k (a + 1) + (4 + 16 v) d + 16 h`. -/
def signatureSize : Nat :=
  16 + 16 * forsTrees * (forsHeight + 1) + (4 + 16 * numChains) * numLayers + 16 * totalHeight

/-- The little-endian number of `count` bytes from `start`. -/
def readLE (bytes : List UInt8) (start count : Nat) : Nat :=
  ((bytes.drop start).take count).foldr (fun b acc => b.toNat + 256 * acc) 0

def readDigest (bytes : List UInt8) (start : Nat) : Digest :=
  BitVec.ofNat digestBits (readLE bytes start 16)

/-- The big-endian 4-byte counter at `start`. -/
def readCounter (bytes : List UInt8) (start : Nat) : Counter :=
  BitVec.ofNat counterBits (readLE ((bytes.drop start).take 4).reverse 0 4)

/-- Bytes of a layer below the top one. -/
def lowerLayerSize : Nat := 4 + 16 * numChains + 16 * lowerHeight

/-- Where the bytes of layer `lay` start: the layers below it all have `lowerHeight`. -/
def layerOffset (lay : Layer) : Nat :=
  16 + 16 * forsTrees * (forsHeight + 1) + (numLayers - 1 - lay.val) * lowerLayerSize

/-- `Signature::from_bytes`: the fields at their offsets, for an input of exactly
`signatureSize` bytes. -/
def deserializeSignature (bytes : List UInt8) : Option Signature :=
  if bytes.length = signatureSize then
    some {
      randomness := readDigest bytes 0
      fors := fun κ =>
        let base := 16 + 16 * (forsHeight + 1) * κ.val
        { secret := readDigest bytes base
          path := fun level => readDigest bytes (base + 16 + 16 * level.val) }
      layers := fun lay =>
        let base := layerOffset lay
        { counter := readCounter bytes base
          chainValues := fun i => readDigest bytes (base + 4 + 16 * i.val)
          path := fun level => readDigest bytes (base + 4 + 16 * numChains + 16 * level.val) }
    }
  else none

/-- `Ver` on bytes: a signature of another length is rejected. -/
def verifyBytes {m : Type → Type} [Monad m] [HashQuery m]
    (publicKey : PublicKey) (message : Message) (bytes : List UInt8) : m Bool :=
  match deserializeSignature bytes with
  | some signature => verify publicKey message signature
  | none => pure false

/-- `"leanSPHINCS seed"`. -/
def configuredSeedTag : HashInput :=
  [108, 101, 97, 110, 83, 80, 72, 73, 78, 67, 83, 32, 115, 101, 101, 100]

/-- `configured_seed`: `"leanSPHINCS seed" || 0 || h || shape || b`, then `k || a`
unless they are 24 and 10, then the seed. -/
def configuredSeedInput (seed : List UInt8) : HashInput :=
  let shape : Nat := if numLayers = 1 then 0 else 1
  configuredSeedTag ++
    [0, totalHeight.toUInt8, shape.toUInt8, subtreeHeight.toUInt8] ++
    (if forsTrees = 24 ∧ forsHeight = 10 then [] else [forsTrees.toUInt8, forsHeight.toUInt8]) ++
    seed

def configuredSeed {m : Type → Type} [Monad m] [HashQuery m] (seed : List UInt8) : m MasterSeed :=
  oracleHash (configuredSeedInput seed)

end OxProofs.LeanSphincs
