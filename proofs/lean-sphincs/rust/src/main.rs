//! leansphincs-rs as an oracle: the requests of `proofs/lean-sphincs/Oracle`,
//! one per line, for the two profiles (`b` is 10 or 18).
//!
//! `keygen <seed> <b>` and `sign <seed> <b> <message>` print hex, and
//! `verify <pk> <message> <signature>` prints `true` or `false`. A malformed
//! request prints `error`. The signer keeps the last key it built.

use leansphincs::{Profile, SigningKey, VerifyingKey};
use std::io::{BufRead, Write};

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

fn main() {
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
