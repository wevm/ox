use crate::Error;
use crate::hash::{CHAIN, ENCODING, FORS_ROOTS, FORS_TREE, Hash, Position, TREE, WOTS_PK, adrs, th};
use crate::keccak::keccak256;
use crate::params::{
    A, FORS_LEN, FRAME, K, LAYERS, MESSAGE_LEN, N, OPENING_LEN, PUBLIC_KEY_LEN, SIGNATURE_LEN, T, V, W, WOTS_LEN,
};

pub fn chain(at: Position, i: usize, value: Hash, start: usize, stop: usize) -> Hash {
    (start..stop).fold(value, |value, j| at.th(CHAIN, i, j, &value))
}

pub fn digits_from_hash(h: &Hash) -> Option<[usize; V]> {
    let x: [usize; V] = core::array::from_fn(|i| usize::from((h[i / 2] >> (4 - 4 * (i % 2))) & 15));
    (x.iter().sum::<usize>() == T).then_some(x)
}

pub fn digits(at: Position, m: &Hash, counter: [u8; 4]) -> Option<[usize; V]> {
    let h: Hash = keccak256(&[at.p, &at.adrs(ENCODING, 0, 0), m, &counter]);
    digits_from_hash(&h)
}

pub fn wots_pk_from_sig(at: Position, m: &Hash, sig: &[u8; WOTS_LEN]) -> Option<Hash> {
    let (counter, values) = sig.split_first_chunk()?;
    let x = digits(at, m, *counter)?;
    let mut ends = [[0; N]; V];
    for (i, (end, value)) in ends.iter_mut().zip(values.as_chunks().0).enumerate() {
        *end = chain(at, i, *value, x[i], W - 1);
    }
    Some(at.th(WOTS_PK, 0, 0, ends.as_flattened()))
}

pub fn tree_node(p: &Hash, layer: usize, tree: usize) -> impl Fn(usize, usize, &[u8]) -> Hash {
    move |z, i, x| th(p, &adrs(layer, tree, TREE, 0, z, i), x)
}

pub fn climb(node: impl Fn(usize, usize, &[u8]) -> Hash, value: Hash, index: usize, path: &[u8]) -> Hash {
    path.as_chunks().0.iter().zip(1..).fold(value, |value, (sibling, z)| {
        let children = if (index >> (z - 1)) & 1 == 0 {
            [value, *sibling]
        } else {
            [*sibling, value]
        };
        node(z, index >> z, children.as_flattened())
    })
}

pub fn fors_node(at: Position, c: usize) -> impl Fn(usize, usize, &[u8]) -> Hash {
    move |z, i, x| at.th(FORS_TREE, z, (c << (A - z)) + i, x)
}

pub fn fors_pk_from_sig(at: Position, indices: &[usize; K], sig: &[u8; FORS_LEN]) -> Hash {
    let mut roots = [[0; N]; K];
    let openings = sig.as_chunks::<OPENING_LEN>().0;
    for (c, ((root, opening), &s)) in roots.iter_mut().zip(openings).zip(indices).enumerate() {
        let node = fors_node(at, c);
        let (secret, path) = opening.split_at(N);
        *root = climb(&node, node(0, s, secret), s, path);
    }
    at.th(FORS_ROOTS, 0, 0, roots.as_flattened())
}

// FIPS 205 byte-aligned layout: bytes 0..22 FORS indices, 22..26 low 25 bits (tree), 26 low 5 bits (leaf).
pub fn digest(r: &Hash, p: &Hash, root: &Hash, m: &[u8; MESSAGE_LEN]) -> (usize, [usize; K]) {
    let d: [u8; 27] = keccak256(&[r, p, root, FRAME, m]);
    let bits = |from: usize, count: usize| {
        (from..from + count).fold(0, |n, i| (n << 1) | usize::from((d[i / 8] >> (7 - i % 8)) & 1))
    };
    (
        (bits(183, 25) << 5) | bits(211, 5),
        core::array::from_fn(|c| bits(A * c, A)),
    )
}

pub fn position(p: &Hash, index: usize, layer: usize) -> Position<'_> {
    let e = index >> LAYERS[..layer].iter().sum::<usize>();
    Position {
        p,
        layer,
        tree: e >> LAYERS[layer],
        leaf: e % (1 << LAYERS[layer]),
    }
}

/// A leanSPHINCS public key (`P || root`, 40 bytes).
///
/// ```
/// # use leansphincs::{VerifyingKey, MESSAGE_LEN, PUBLIC_KEY_LEN, SIGNATURE_LEN};
/// let key = VerifyingKey::from_bytes(&[0; PUBLIC_KEY_LEN]);
/// assert!(key.verify(&[0; MESSAGE_LEN], &[0; SIGNATURE_LEN]).is_err());
/// ```
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct VerifyingKey {
    pub(crate) p: Hash,
    pub(crate) root: Hash,
}

impl VerifyingKey {
    /// Decodes a verifying key from its 40-byte representation.
    #[must_use]
    pub fn from_bytes(bytes: &[u8; PUBLIC_KEY_LEN]) -> Self {
        let (p, root) = bytes.split_at(N);
        Self {
            p: core::array::from_fn(|i| p[i]),
            root: core::array::from_fn(|i| root[i]),
        }
    }

    /// Encodes this verifying key into its 40-byte representation.
    #[must_use]
    pub fn to_bytes(&self) -> [u8; PUBLIC_KEY_LEN] {
        core::array::from_fn(|i| if i < N { self.p[i] } else { self.root[i - N] })
    }

    /// Verifies that `signature` is a valid signature of `message` under this key.
    ///
    /// # Errors
    ///
    /// Returns [`Error::InvalidSignature`] if verification fails.
    pub fn verify(&self, message: &[u8; MESSAGE_LEN], signature: &[u8; SIGNATURE_LEN]) -> Result<(), Error> {
        match self.root_from_sig(message, signature) {
            Some(root) if root == self.root => Ok(()),
            _ => Err(Error::InvalidSignature),
        }
    }

    fn root_from_sig(&self, message: &[u8; MESSAGE_LEN], signature: &[u8; SIGNATURE_LEN]) -> Option<Hash> {
        let (r, rest) = signature.split_first_chunk()?;
        let (fors, mut rest) = rest.split_first_chunk()?;
        let (index, indices) = digest(r, &self.p, &self.root, message);
        let mut m = fors_pk_from_sig(position(&self.p, index, 0), &indices, fors);
        for (layer, height) in LAYERS.into_iter().enumerate() {
            let at = position(&self.p, index, layer);
            let (wots, path) = rest.split_first_chunk()?;
            let (path, next) = path.split_at_checked(height * N)?;
            let node = tree_node(at.p, at.layer, at.tree);
            m = climb(node, wots_pk_from_sig(at, &m, wots)?, at.leaf, path);
            rest = next;
        }
        Some(m)
    }
}
