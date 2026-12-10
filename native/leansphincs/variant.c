// One build of `wasm/src/leansphincs.c` at the vector width that `LANES`
// names, with its exports renamed by `LS`. `build.ts` compiles this file once
// per CPU feature level, and `binding.c` picks one at load time.
#define export_name(name)
#include "../../wasm/src/leansphincs.c"
