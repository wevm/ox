// The C reference compiles every target in one command, and mldsa-native
// builds one parameter set per translation unit, so each ML-DSA parameter set
// carries its configuration from `wasm/targets.ts` and its mldsa-native build.
#define export_name(name)
#define MLD_CONFIG_CORE_API_ONLY 1
#define MLD_CONFIG_NAMESPACE_PREFIX mld87
#define MLD_CONFIG_NO_SUPERCOP 1
#define MLD_CONFIG_PARAMETER_SET 87
#include "../../wasm/src/mldsa87.c"
#include "../../wasm/vendor/mldsa-native/mldsa/mldsa_native.c"
