use crate::keccak::keccak256;
use crate::params::N;

pub type Hash = [u8; N];
pub type Adrs = [u8; 22];

pub const CHAIN: u8 = 0;
pub const WOTS_PK: u8 = 1;
pub const TREE: u8 = 2;
pub const FORS_TREE: u8 = 3;
pub const FORS_ROOTS: u8 = 4;
#[cfg(feature = "signing")]
pub const WOTS_PRF: u8 = 5;
#[cfg(feature = "signing")]
pub const FORS_PRF: u8 = 6;
pub const ENCODING: u8 = 7;
#[cfg(feature = "signing")]
pub const SURROGATE: u8 = 8;
#[cfg(feature = "signing")]
pub const KEYS: u8 = 9;

#[allow(
    clippy::cast_possible_truncation,
    reason = "matches truncating big-endian encoding (`be`) in the specification"
)]
pub fn adrs(layer: usize, tree: usize, typ: u8, keypair: usize, word2: usize, word3: usize) -> Adrs {
    let mut adrs = [0; 22];
    adrs[0] = layer as u8;
    adrs[1..9].copy_from_slice(&(tree as u64).to_be_bytes());
    adrs[9] = typ;
    for (bytes, word) in adrs[10..].as_chunks_mut().0.iter_mut().zip([keypair, word2, word3]) {
        *bytes = (word as u32).to_be_bytes();
    }
    adrs
}

pub fn th(p: &Hash, adrs: &Adrs, x: &[u8]) -> Hash {
    keccak256(&[p, adrs, x])
}

#[cfg(feature = "signing")]
#[inline]
pub fn th_batch<const W: usize, const M: usize>(p: &Hash, adrs: &[Adrs; W], x: &[[u8; M]; W]) -> [Hash; W] {
    crate::keccak::keccak256_batch3(p, adrs, x)
}

#[derive(Clone, Copy)]
pub struct Position<'a> {
    pub p: &'a Hash,
    pub layer: usize,
    pub tree: usize,
    pub leaf: usize,
}

impl Position<'_> {
    pub fn adrs(&self, typ: u8, word2: usize, word3: usize) -> Adrs {
        adrs(self.layer, self.tree, typ, self.leaf, word2, word3)
    }

    pub fn th(&self, typ: u8, word2: usize, word3: usize, x: &[u8]) -> Hash {
        th(self.p, &self.adrs(typ, word2, word3), x)
    }
}
