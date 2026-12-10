#define export_name(name)
// The exports' names in the benchmark, and two Keccak lanes, as in WASM,
// unless `bench:leansphincs` asks for a wider tuned build.
#define LS(name) ox_leansphincs_##name
#ifndef LANES
#define LANES 2
#endif
#include "../../wasm/src/leansphincs.c"
