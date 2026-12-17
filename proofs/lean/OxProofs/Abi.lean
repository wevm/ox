import OxProofs.Abi.Spec
import OxProofs.Abi.Lemmas
import OxProofs.Abi.Roundtrip
import OxProofs.Abi.Examples
import OxProofs.Abi.Packed
import OxProofs.Abi.Ox
import OxProofs.Abi.OxSound
import OxProofs.Abi.Vectors
import OxProofs.TypedData
import OxProofs.TypedDataVectors
import OxProofs.Erc6492
import OxProofs.Erc6492Vectors
import OxProofs.Erc8010
import OxProofs.Erc8010Vectors

/-!
# Solidity ABI, EIP-712, ERC-6492 and ERC-8010

The modules of this area, which `OxProofs` pulls in through this file:

* `Abi/Spec`, `Abi/Lemmas`, `Abi/Roundtrip`, `Abi/Examples`, `Abi/Packed`:
  the ABI spec's `enc`, a spec decoder, and their theorems.
* `Abi/Ox`, `Abi/OxSound`: the model of Ox's decoder, its soundness against
  the spec decoder, and its resource bounds.
* `TypedData`: EIP-712 `encodeType` and Ox's dependency search.
* `Erc6492`, `Erc8010`: wrapped signatures.
* `Abi/Vectors`, `TypedDataVectors`, `Erc6492Vectors`, `Erc8010Vectors`: the
  conformance vectors `lake exe vectors` writes.
-/
