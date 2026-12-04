import Lean
import OxProofs

/-!
Fails unless every theorem under `OxProofs` and the vendored `EthLib` depends
only on Lean's three standard axioms (`propext`, `Classical.choice`, `Quot.sound`). A theorem proved
by `bv_decide` may also depend on the one `<theorem>._native.bv_decide.*` axiom
that `bv_decide` adds for it, which trusts the compiled LRAT checker; the audit
lists those theorems by name. Any `sorryAx`, `Lean.ofReduceBool` from
`native_decide`, or user-declared axiom fails the run.

Run with `lake env lean Audit.lean`.
-/

open Lean Elab Command

elab "#audit_axioms" : command => do
  let env ← getEnv
  let standard : List Name := [``propext, ``Classical.choice, ``Quot.sound]
  let mut checked := 0
  let mut bitBlasted : Array Name := #[]
  let mut failures : Array String := #[]
  for (name, info) in env.constants.toList do
    let some module := env.getModuleIdxFor? name | continue
    let moduleName := env.header.moduleNames[module.toNat]!
    unless (`OxProofs).isPrefixOf moduleName || (`EthLib).isPrefixOf moduleName do continue
    unless info matches .thmInfo _ do continue
    if name.isInternal then continue
    checked := checked + 1
    let axioms ← liftCoreM <| collectAxioms name
    let mut usesBitBlast := false
    for ax in axioms do
      if standard.contains ax then continue
      if name.isPrefixOf ax && (toString ax).contains "_native.bv_decide" then
        usesBitBlast := true
        continue
      failures := failures.push s!"{name} depends on {ax}"
    if usesBitBlast then bitBlasted := bitBlasted.push name
  logInfo m!"checked {checked} theorems; {bitBlasted.size} use bv_decide: {bitBlasted.toList}"
  unless failures.isEmpty do
    throwError m!"axiom audit failed:\n{String.intercalate "\n" failures.toList}"
  if checked == 0 then throwError "axiom audit found no theorems"

#audit_axioms
