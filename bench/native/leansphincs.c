#define export_name(name)
// The exports' names in the benchmark, and two Keccak lanes, as in WASM.
#define LS(name) ox_leansphincs_##name
#define LANES 2
#include "../../wasm/src/leansphincs.c"
