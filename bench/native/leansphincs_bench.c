// Times `wasm/src/leansphincs.c` built for the host, for
// `scripts/bench:leansphincs.ts`: as WASM builds it (two Keccak lanes, no SIMD
// flags) by default, or tuned with `-march=native` and `-DLANES`. Prints
// `primitive,nanoseconds` with the best-observed time per call.
#define _POSIX_C_SOURCE 200809L
#include "leansphincs.c"
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static double now_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

static double env(const char *name, double fallback) {
    const char *value = getenv(name);
    return value ? atof(value) : fallback;
}

static uint8_t seed[32], message[36], signing_key[37091], key_output[37091];
static uint8_t public_key[36], signature[5646], output[5646];
static volatile int sink;

static void run_keygen(void) { sink = ox_leansphincs_keygen(seed, 10, key_output); }
static void run_sign(void) {
    sink = ox_leansphincs_sign(signing_key, sizeof signing_key, message, output);
}
static void run_verify(void) { sink = ox_leansphincs_verify(public_key, message, signature); }

static double measure(void (*run)(void)) {
    double warmup = env("OX_BENCH_WARMUP_MS", 200);
    double budget = env("OX_BENCH_BUDGET_MS", 900);
    int repeats = (int)env("OX_BENCH_REPEATS", 3);
    double best = 1e300;
    for (int r = 0; r < repeats; r++) {
        double start = now_ms();
        while (now_ms() - start < warmup) run();
        long iterations = 0;
        start = now_ms();
        do {
            run();
            iterations++;
        } while (now_ms() - start < budget);
        double ns = (now_ms() - start) * 1e6 / iterations;
        if (ns < best) best = ns;
    }
    return best;
}

int main(void) {
    for (int i = 0; i < 32; i++) seed[i] = (uint8_t)i;
    for (int i = 0; i < 36; i++) message[i] = (uint8_t)i;
    ox_leansphincs_keygen(seed, 10, signing_key);
    for (int i = 0; i < 18; i++) {
        public_key[i] = signing_key[32 + i];
        public_key[18 + i] = signing_key[82 + i];
    }
    if (ox_leansphincs_sign(signing_key, sizeof signing_key, message,
                            signature) != 1 ||
        !ox_leansphincs_verify(public_key, message, signature))
        return 1;
    printf("getSigningKey,%.0f\n", measure(run_keygen));
    printf("sign,%.0f\n", measure(run_sign));
    printf("verify,%.0f\n", measure(run_verify));
    return 0;
}
