//! leansphincs-rs as an oracle: the requests of `proofs/lean-sphincs/Oracle`,
//! one per line, for the two profiles (`b` is 10 or 18).
//!
//! `keygen <seed> <b>` and `sign <seed> <b> <message>` print hex, and
//! `verify <pk> <message> <signature>` prints `true` or `false`. A malformed
//! request prints `error`. The signer keeps the last key it built.
//!
//! `leansphincs-oracle bench` instead prints `primitive,nanoseconds`, the
//! best-observed time per call of a standard key generation, a signature and a
//! verification, for `scripts/bench:leansphincs.ts`.

use leansphincs::{Profile, SigningKey, VerifyingKey};
use std::io::{BufRead, Write};
use std::time::{Duration, Instant};

fn decode(s: &str) -> Option<Vec<u8>> {
    if s.len() % 2 != 0 {
        return None;
    }
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok()).collect()
}

fn encode(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn profile(b: &str) -> Option<Profile> {
    match b {
        "10" => Some(Profile::Standard),
        "18" => Some(Profile::Automated),
        _ => None,
    }
}

type Cache = Option<(Vec<u8>, String, SigningKey)>;

/// The key of `seed` under `b`, from `cache` when it was the last one built.
fn key<'a>(cache: &'a mut Cache, seed: &[u8], b: &str) -> Option<&'a SigningKey> {
    let hit = matches!(cache, Some((s, p, _)) if s == seed && p == b);
    if !hit {
        let seed: &[u8; 32] = seed.try_into().ok()?;
        *cache = Some((seed.to_vec(), b.to_string(), SigningKey::from_seed(seed, profile(b)?)));
    }
    cache.as_ref().map(|(_, _, k)| k)
}

/// The best-observed nanoseconds per call of `run`, timed as
/// `scripts/bench:engines.ts` times Ox.
fn measure(mut run: impl FnMut()) -> f64 {
    let var = |name: &str, fallback: f64| std::env::var(name).ok().and_then(|v| v.parse().ok()).unwrap_or(fallback);
    let warmup = Duration::from_secs_f64(var("OX_BENCH_WARMUP_MS", 200.0) / 1e3);
    let budget = Duration::from_secs_f64(var("OX_BENCH_BUDGET_MS", 900.0) / 1e3);
    let mut best = f64::INFINITY;
    for _ in 0..var("OX_BENCH_REPEATS", 3.0) as usize {
        let start = Instant::now();
        while start.elapsed() < warmup {
            run();
        }
        let start = Instant::now();
        let mut iterations = 0u32;
        while iterations == 0 || start.elapsed() < budget {
            run();
            iterations += 1;
        }
        best = best.min(start.elapsed().as_nanos() as f64 / f64::from(iterations));
    }
    best
}

fn bench() {
    let seed: [u8; 32] = std::array::from_fn(|i| i as u8);
    let message: [u8; 36] = std::array::from_fn(|i| i as u8);
    let key = SigningKey::from_seed(&seed, Profile::Standard);
    let signature = key.sign(&message).unwrap_or([0; 5646]);
    let verifying = VerifyingKey::from_bytes(&key.verifying_key().to_bytes());
    println!("getSigningKey,{:.0}", measure(|| { let _ = std::hint::black_box(SigningKey::from_seed(&seed, Profile::Standard)); }));
    println!("sign,{:.0}", measure(|| { let _ = std::hint::black_box(key.sign(&message)); }));
    println!("verify,{:.0}", measure(|| { let _ = std::hint::black_box(verifying.verify(&message, &signature)); }));
}

fn main() {
    if std::env::args().nth(1).as_deref() == Some("bench") {
        bench();
        return;
    }
    let mut cache: Cache = None;
    let stdout = std::io::stdout();
    let mut out = stdout.lock();
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        let parts: Vec<&str> = line.split_whitespace().collect();
        let answer = (|| -> Option<String> {
            match parts.as_slice() {
                ["keygen", seed, b] => Some(encode(&key(&mut cache, &decode(seed)?, b)?.verifying_key().to_bytes())),
                ["sign", seed, b, m] => {
                    let m: [u8; 36] = decode(m)?.try_into().ok()?;
                    Some(match key(&mut cache, &decode(seed)?, b)?.sign(&m) {
                        Ok(sig) => encode(&sig),
                        Err(_) => "none".to_string(),
                    })
                }
                ["verify", pk, m, sig] => {
                    let ok = (|| {
                        let pk: [u8; 36] = decode(pk)?.try_into().ok()?;
                        let m: [u8; 36] = decode(m)?.try_into().ok()?;
                        let sig: [u8; 5646] = decode(sig)?.try_into().ok()?;
                        Some(VerifyingKey::from_bytes(&pk).verify(&m, &sig).is_ok())
                    })()
                    .unwrap_or(false);
                    Some(ok.to_string())
                }
                _ => None,
            }
        })();
        let _ = writeln!(out, "{}", answer.unwrap_or_else(|| "error".to_string()));
        let _ = out.flush();
    }
}
