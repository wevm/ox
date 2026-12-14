pub const N: usize = 20; // hash length in bytes
pub const LAYERS: [usize; 3] = [5, 5, 20]; // hypertree heights, bottom to top
pub const K: usize = 17; // FORS trees
pub const A: usize = 10; // FORS tree height
pub const V: usize = 40; // WOTS+C chains
pub const W: usize = 16; // WOTS+C chain length
pub const T: usize = 375; // required WOTS+C digit sum
#[cfg(feature = "signing")]
pub const ATTEMPTS: u64 = 1 << 32;

/// Length of a key-generation seed, in bytes.
pub const SEED_LEN: usize = 32;
/// Length of a signed message, in bytes.
pub const MESSAGE_LEN: usize = 40;
/// Length of a serialized public key, in bytes.
pub const PUBLIC_KEY_LEN: usize = 2 * N;
pub const OPENING_LEN: usize = (A + 1) * N;
pub const FORS_LEN: usize = K * OPENING_LEN;
pub const WOTS_LEN: usize = 4 + V * N;
/// Length of a serialized signature, in bytes.
pub const SIGNATURE_LEN: usize = N + FORS_LEN + 3 * WOTS_LEN + (LAYERS[0] + LAYERS[1] + LAYERS[2]) * N;

#[cfg(feature = "signing")]
pub const TAG: &[u8; 11] = b"leanSPHINCS";
// FIPS 205 context framing: 0x00 || len(ctx) || ctx.
pub const FRAME: &[u8; 20] = b"\x00\x12leanSPHINCS:160-v1";

const _: () = assert!(V * 4 == N * 8 && W == 1 << 4);
const _: () = assert!(usize::BITS >= 32); // hypertree leaf indices are 30 bits
