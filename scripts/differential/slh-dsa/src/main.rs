//! Answers SLH-DSA requests with rust-pq, one per line, for `scripts/differential/slhDsa.ts`.
//!
//! Every field is hex with an `x` prefix, so an empty byte string is `x`. Requests and replies:
//!
//! - `k <set> <seed>` -> `<sk> <pk>` (`keygen`, Algorithm 21 on `SK.seed ‖ SK.prf ‖ PK.seed`)
//! - `s <set> <sk> <msg> <ctx> <addrnd>` -> `<sig>`, or `-` when signing rejects (Algorithm 22;
//!   an empty `addrnd` signs deterministically)
//! - `v <set> <pk> <msg> <ctx> <sig>` -> `1` or `0` (Algorithm 24)
//! - `S <set> <sk> <msg> <addrnd>` -> `<sig>` (`slh_sign_internal`, Algorithm 19)
//! - `V <set> <pk> <msg> <sig>` -> `1` or `0` (`slh_verify_internal`, Algorithm 20)
//!
//! Keys and randomness of the wrong length reply `-`.

use std::io::{BufRead, BufWriter, Write};

fn decode(field: &str) -> Vec<u8> {
    let hex = field.strip_prefix('x').expect("field must start with x");
    (0..hex.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&hex[i..i + 2], 16).expect("hex"))
        .collect()
}

fn encode(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(1 + 2 * bytes.len());
    out.push('x');
    for b in bytes {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

fn bit(value: bool) -> String {
    (if value { "1" } else { "0" }).to_string()
}

macro_rules! dispatch {
    ($set:expr, $op:expr, $f:expr, $($name:literal => $module:ident),*) => {
        match $set {
            $($name => {
                use slhdsa::$module as m;
                use m::params::{N, PK_BYTES, SEED_BYTES, SK_BYTES};
                let f = $f;
                let fixed = |i: usize, len: usize| -> Option<Vec<u8>> {
                    let v = decode(f[i]);
                    (v.len() == len).then_some(v)
                };
                let reply: Option<String> = match $op {
                    "k" => fixed(2, SEED_BYTES).map(|seed| {
                        let mut sk = [0u8; SK_BYTES];
                        let mut pk = [0u8; PK_BYTES];
                        m::keygen(seed.as_slice().try_into().unwrap(), &mut sk, &mut pk);
                        format!("{} {}", encode(&sk), encode(&pk))
                    }),
                    "s" => fixed(2, SK_BYTES).and_then(|sk| {
                        let sk: [u8; SK_BYTES] = sk.try_into().unwrap();
                        let (msg, ctx, rnd) = (decode(f[3]), decode(f[4]), decode(f[5]));
                        let sig = if rnd.is_empty() {
                            m::sign_deterministic(&msg, &ctx, &sk)
                        } else {
                            let rnd: [u8; N] = rnd.try_into().ok()?;
                            m::sign(&msg, &ctx, &sk, &rnd)
                        };
                        Some(sig.map_or("-".to_string(), |s| encode(&s)))
                    }),
                    "v" => fixed(2, PK_BYTES).map(|pk| {
                        let pk: [u8; PK_BYTES] = pk.try_into().unwrap();
                        bit(m::verify(&decode(f[3]), &decode(f[5]), &decode(f[4]), &pk))
                    }),
                    "S" => fixed(2, SK_BYTES).and_then(|sk| {
                        let sk: [u8; SK_BYTES] = sk.try_into().unwrap();
                        let rnd: [u8; N] = decode(f[4]).try_into().ok()?;
                        Some(encode(&m::slh_sign_internal(&decode(f[3]), &sk, &rnd)))
                    }),
                    "V" => fixed(2, PK_BYTES).map(|pk| {
                        let pk: [u8; PK_BYTES] = pk.try_into().unwrap();
                        bit(m::slh_verify_internal(&decode(f[3]), &decode(f[4]), &pk))
                    }),
                    op => panic!("unknown operation {op}"),
                };
                reply.unwrap_or_else(|| "-".to_string())
            })*
            set => panic!("unknown parameter set {set}"),
        }
    };
}

fn main() {
    let stdin = std::io::stdin();
    let mut out = BufWriter::new(std::io::stdout().lock());
    for line in stdin.lock().lines() {
        let line = line.expect("stdin");
        let fields: Vec<&str> = line.split(' ').collect();
        let reply = dispatch!(fields[1], fields[0], &fields,
            "SHA2-128s" => sha2_128s, "SHA2-128f" => sha2_128f,
            "SHA2-192s" => sha2_192s, "SHA2-192f" => sha2_192f,
            "SHA2-256s" => sha2_256s, "SHA2-256f" => sha2_256f,
            "SHAKE-128s" => shake_128s, "SHAKE-128f" => shake_128f,
            "SHAKE-192s" => shake_192s, "SHAKE-192f" => shake_192f,
            "SHAKE-256s" => shake_256s, "SHAKE-256f" => shake_256f);
        writeln!(out, "{reply}").expect("stdout");
        out.flush().expect("stdout");
    }
}
