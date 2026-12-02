#!/usr/bin/env bash
# Model-checks every TLA+ model here with TLC and checks the inductive
# invariant with Apalache. Configs whose first line says EXPECT VIOLATION are
# broken variants that show a property is not vacuous: they must fail on the
# property they name. Exits non-zero if any run ends differently than
# expected.
#
# Tools (override with env vars): JAVA (Java 17+), TLA2TOOLS (tla2tools.jar),
# APALACHE (apalache-mc). Set SKIP_APALACHE=1 to run TLC only.
set -uo pipefail
cd "$(dirname "$0")"
java="${JAVA:-$HOME/.local/jdk/bin/java}"
tlc_jar="${TLA2TOOLS:-$HOME/.local/tla/tla2tools.jar}"
apalache="${APALACHE:-$HOME/.local/apalache/bin/apalache-mc}"
workers="${TLC_WORKERS:-2}"
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
failed=0
# TLC 1.8 writes a trace spec next to the model on a violation unless told not
# to; TLC 1.7.4 (the release CI pins) has no such flag and does not write one.
no_spec_te=()
"$java" -cp "$tlc_jar" tlc2.TLC -help 2>&1 | grep -q noGenerateSpecTE && no_spec_te=(-noGenerateSpecTE)

report() { printf '%-5s %-44s %s\n' "$1" "$2" "$3"; }

tlc() {
  local module=$1 cfg=$2 log="$logs/${cfg%.cfg}.log" extra=()
  local expect=pass
  head -1 "$cfg" | grep -q 'EXPECT VIOLATION' && expect=fail
  # Coverage (every action must be taken) on the main model only: it slows
  # TLC down several times.
  [ "$cfg" = RpcTransportHttp.cfg ] && extra=(-coverage 1)
  "$java" -XX:+UseParallelGC -cp "$tlc_jar" tlc2.TLC -workers "$workers" "${no_spec_te[@]}" \
    "${extra[@]}" -config "$cfg" -metadir "$logs/meta-${cfg%.cfg}" \
    "$module" > "$log" 2>&1
  local states depth
  states=$(grep -oE '[0-9]+ distinct states found' "$log" | tail -1 | cut -d' ' -f1)
  depth=$(grep -oE 'depth of the complete state graph search is [0-9]+' "$log" | grep -oE '[0-9]+$')
  local info="distinct=${states:-?} depth=${depth:-?}"
  if [ "$expect" = pass ]; then
    if grep -q 'Model checking completed. No error has been found.' "$log"; then
      # Every action must have produced states, or the model is vacuous.
      local dead
      dead=$(grep -E '^<[A-Za-z]+ line .* of module RpcTransportHttp>: 0:' "$log" | sed -E 's/^<([A-Za-z]+) .*/\1/' | tr '\n' ' ')
      if [ -n "$dead" ]; then
        report FAIL "$cfg" "$info, actions never taken: $dead"
        failed=1
      else
        report ok "$cfg" "$info"
      fi
    else
      report FAIL "$cfg" "$info (expected no violation)"
      sed -n '/Error:/,$p' "$log" | head -60
      failed=1
    fi
  else
    local property
    property=$(grep -E '^(INVARIANT|PROPERTY)' "$cfg" | awk '{print $2}')
    # TLC 1.7.4 reports a temporal violation without naming the property; the
    # config checks exactly one, so that line is specific enough there.
    local pattern="(Invariant|Temporal property) $property (is|was) violated"
    grep -qE '^PROPERTY' "$cfg" && pattern="$pattern|Temporal properties were violated"
    if grep -qE "$pattern" "$log"; then
      local length
      length=$(grep -cE '^State [0-9]+:' "$log")
      report ok "$cfg" "$info, $property violated as expected (trace of $length states)"
    else
      report FAIL "$cfg" "$info (expected $property to be violated)"
      tail -20 "$log"
      failed=1
    fi
  fi
}

apa() {
  local name=$1 expect=$2 log="$logs/apalache-$1.log"
  shift 2
  JAVA_HOME="$(dirname "$(dirname "$java")")" PATH="$(dirname "$java"):$PATH" \
    "$apalache" check --out-dir="$logs/apalache-out" "$@" APA_RpcTransportHttp.tla > "$log" 2>&1
  local code=$?
  if { [ "$expect" = pass ] && [ $code -eq 0 ]; } || { [ "$expect" = fail ] && [ $code -eq 12 ]; }; then
    report ok "apalache $name" "$* (exit $code, expected $expect)"
  else
    report FAIL "apalache $name" "$* (exit $code, expected $expect)"
    grep -E 'error|Error|violated' "$log" | head -20
    failed=1
  fi
}

for cfg in RpcTransportHttp.cfg RpcTransportHttp_*.cfg; do
  tlc MC_RpcTransportHttp.tla "$cfg"
done

if [ -z "${SKIP_APALACHE:-}" ]; then
  apa init-implies-indinv pass --cinit=ConstInit --init=Init --inv=IndInv --length=0
  apa indinv-inductive pass --cinit=ConstInit --init=IndInit --inv=IndInv --length=1
  apa no-id-check fail --cinit=ConstInitNoIdCheck --init=IndInit --inv=IndInv --length=1
  apa no-one-shot fail --cinit=ConstInitNoOneShot --init=IndInit --inv=IndInv --length=1
fi

exit $failed
