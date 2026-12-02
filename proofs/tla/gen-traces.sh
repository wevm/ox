#!/usr/bin/env bash
# Writes test/vectors/tla/rpc-transport-traces.json from TLC simulations of
# RpcTransportHttpTraces (see that module). Deterministic: fixed seeds, one
# worker. Replayed against the real transport by
# src/core/_test/RpcTransport.traces.test.ts.
set -euo pipefail
cd "$(dirname "$0")"
java="${JAVA:-$HOME/.local/jdk/bin/java}"
tlc="${TLA2TOOLS:-$HOME/.local/tla/tla2tools.jar}"
out=../../test/vectors/tla/rpc-transport-traces.json
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

for cfg in counter mixed no_timeout; do
  "$java" -XX:+UseParallelGC -cp "$tlc" tlc2.TLC -workers 1 -seed 7 -noGenerateSpecTE \
    -simulate num=400 -depth 200 -metadir "$tmp/meta-$cfg" \
    -config "RpcTransportHttpTraces_$cfg.cfg" MC_RpcTransportHttpTraces.tla \
    | grep '^"{' > "$tmp/$cfg.lines"
done

mkdir -p "$(dirname "$out")"
node - "$tmp" "$out" <<'EOF'
const fs = require('node:fs')
const [dir, out] = process.argv.slice(2)
const perConfig = 100
const traces = []
for (const cfg of ['counter', 'mixed', 'no_timeout']) {
  const lines = fs.readFileSync(`${dir}/${cfg}.lines`, 'utf8').split('\n')
  const unique = [...new Set(lines.filter(Boolean))]
  // Each line is a TLA+ string literal holding JSON, which is also a JSON
  // string literal. Take an evenly spaced sample of the distinct behaviours.
  const step = Math.max(1, Math.floor(unique.length / perConfig))
  for (let i = 0, n = 0; i < unique.length && n < perConfig; i += step, n++)
    traces.push({ config: cfg, ...JSON.parse(JSON.parse(unique[i])) })
}
fs.writeFileSync(out, `${JSON.stringify(traces)}\n`)
console.log(`wrote ${traces.length} traces to ${out}`)
EOF
