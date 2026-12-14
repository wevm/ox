use alloc::{vec, vec::Vec};
use core::fmt;

use zeroize::Zeroize;

use crate::Error;
use crate::hash::{
    Adrs, CHAIN, ENCODING, FORS_PRF, FORS_ROOTS, FORS_TREE, Hash, KEYS, Position, SURROGATE, TREE, WOTS_PK, WOTS_PRF,
    adrs, th, th_batch,
};
use crate::keccak::{BATCH, keccak256, keccak256_batch3, shake256};
use crate::params::{
    A, ATTEMPTS, FORS_LEN, FRAME, K, LAYERS, MESSAGE_LEN, N, OPENING_LEN, SEED_LEN, SIGNATURE_LEN, TAG, V, W, WOTS_LEN,
};
use crate::threads;
use crate::verify::{VerifyingKey, chain, digest, digits_from_hash, position, tree_node};

type Seed = [u8; SEED_LEN];

/// Selects how much of the top Merkle tree a [`SigningKey`] precomputes, trading key-generation
/// cost and memory for a higher lifetime signature limit.
///
/// The same seed under different profiles produces unrelated keys; verifiers do not need to know
/// which profile was used.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Profile {
    /// Up to 130,687 signatures (~41 kB key memory).
    Standard,
    /// Up to 33,981,680 signatures (~42 MB key memory).
    Automated,
}

impl Profile {
    const fn kept_height(self) -> usize {
        match self {
            Self::Standard => 10,
            Self::Automated => 20,
        }
    }

    /// Maximum number of signatures a key with this profile may safely produce.
    ///
    /// Because leanSPHINCS is stateless, this crate does not track signature counts; the caller
    /// must enforce the limit.
    #[must_use]
    pub const fn signature_limit(self) -> u32 {
        match self {
            Self::Standard => 130_687,
            Self::Automated => 33_981_680,
        }
    }
}

fn secrets(p: &Hash, seed: &Seed, adrs: &Adrs, out: &mut [Hash]) {
    shake256(&[p, adrs, seed], out.as_flattened_mut());
}

// Trees of height `h` use a 1-indexed heap of `2^(h + 1)` hashes: root at 1, node `i` at height
// `z` at `2^(h - z) + i`, leaves in the second half.
fn merkle(p: &Hash, node_adrs: impl Fn(usize, usize) -> Adrs, height: usize, tree: &mut [Hash]) {
    for z in 1..=height {
        let row = 1 << (height - z);
        let (parents, children) = tree.split_at_mut(2 * row);
        let parents = &mut parents[row..];
        let pairs = children[..2 * row].as_flattened().as_chunks::<{ 2 * N }>().0;
        let (parent_batches, parent_rest) = parents.as_chunks_mut::<BATCH>();
        let (pair_batches, pair_rest) = pairs.as_chunks::<BATCH>();
        for (b, (dst, src)) in parent_batches.iter_mut().zip(pair_batches).enumerate() {
            let base = b * BATCH;
            let addresses = core::array::from_fn(|k| node_adrs(z, base + k));
            *dst = th_batch(p, &addresses, src);
        }
        let base = parent_batches.len() * BATCH;
        for (offset, (dst, src)) in parent_rest.iter_mut().zip(pair_rest).enumerate() {
            *dst = th(p, &node_adrs(z, base + offset), src);
        }
    }
}

fn siblings(tree: &[Hash], leaf: usize, path: &mut [u8]) {
    for (sibling, z) in path.as_chunks_mut().0.iter_mut().zip(0..) {
        *sibling = tree[((tree.len() / 2 + leaf) >> z) ^ 1];
    }
}

fn wots_pk(at: Position, seed: &Seed) -> Hash {
    let mut ends = [[0; N]; V];
    secrets(at.p, seed, &at.adrs(WOTS_PRF, 0, 0), &mut ends);
    for (i, end) in ends.iter_mut().enumerate() {
        *end = chain(at, i, *end, 0, W - 1);
    }
    at.th(WOTS_PK, 0, 0, ends.as_flattened())
}

fn wots_pk_batch(p: &Hash, seed: &Seed, layer: usize, tree: usize, base: usize) -> [Hash; BATCH] {
    let mut keys = [[[0; N]; V]; BATCH];
    for (k, ends) in keys.iter_mut().enumerate() {
        secrets(p, seed, &adrs(layer, tree, WOTS_PRF, base + k, 0, 0), ends);
    }
    for i in 0..V {
        let mut vals: [Hash; BATCH] = core::array::from_fn(|k| keys[k][i]);
        for j in 0..W - 1 {
            let addresses = core::array::from_fn(|k| adrs(layer, tree, CHAIN, base + k, i, j));
            vals = th_batch(p, &addresses, &vals);
        }
        for (k, val) in vals.into_iter().enumerate() {
            keys[k][i] = val;
        }
    }
    core::array::from_fn(|k| {
        Position {
            p,
            layer,
            tree,
            leaf: base + k,
        }
        .th(WOTS_PK, 0, 0, keys[k].as_flattened())
    })
}

fn wots_sign(at: Position, seed: &Seed, m: &Hash, sig: &mut [u8]) -> Option<()> {
    const { assert!(ATTEMPTS.is_multiple_of(BATCH as u64)) };
    let mut prefix = [0; N + 22 + N];
    prefix[..N].copy_from_slice(at.p);
    prefix[N..N + 22].copy_from_slice(&at.adrs(ENCODING, 0, 0));
    prefix[N + 22..].copy_from_slice(m);
    let (counter, x) = (0..ATTEMPTS).step_by(BATCH).find_map(|base| {
        #[allow(
            clippy::cast_possible_truncation,
            reason = "`base + k < 2^32` because `BATCH` divides `ATTEMPTS`"
        )]
        let counters: [[u8; 4]; BATCH] = core::array::from_fn(|k| ((base + k as u64) as u32).to_be_bytes());
        let hashes: [Hash; BATCH] = keccak256_batch3(&prefix, &[[]; BATCH], &counters);
        counters
            .into_iter()
            .zip(hashes)
            .find_map(|(counter, h)| Some((counter, digits_from_hash(&h)?)))
    })?;
    let (first, values) = sig.split_at_mut(4);
    first.copy_from_slice(&counter);
    let values = values.as_chunks_mut().0;
    secrets(at.p, seed, &at.adrs(WOTS_PRF, 0, 0), values);
    for (i, value) in values.iter_mut().enumerate() {
        *value = chain(at, i, *value, 0, x[i]);
    }
    Some(())
}

fn wots_tree(p: &Hash, seed: &Seed, layer: usize, tree: usize, height: usize, threads: usize) -> Vec<Hash> {
    let mut nodes = vec![[0; N]; 2 << height];
    let (batches, rest) = nodes[1 << height..].as_chunks_mut::<BATCH>();
    let base_rest = batches.len() * BATCH;
    threads::for_each(threads, batches.iter_mut().enumerate(), |(b, pks)| {
        *pks = wots_pk_batch(p, seed, layer, tree, b * BATCH);
    });
    for (offset, pk) in rest.iter_mut().enumerate() {
        *pk = wots_pk(
            Position {
                p,
                layer,
                tree,
                leaf: base_rest + offset,
            },
            seed,
        );
    }
    merkle(p, |z, i| adrs(layer, tree, TREE, 0, z, i), height, &mut nodes);
    nodes
}

fn fors_sign(at: Position, seed: &Seed, indices: &[usize; K], sig: &mut [u8]) -> Hash {
    let mut roots = [[0; N]; K];
    let mut tree = vec![[0; N]; 2 << A];
    let openings = sig.as_chunks_mut::<OPENING_LEN>().0;
    for (c, ((root, opening), &s)) in roots.iter_mut().zip(openings).zip(indices).enumerate() {
        let (secret, path) = opening.split_at_mut(N);
        let leaves = &mut tree[1 << A..];
        secrets(at.p, seed, &at.adrs(FORS_PRF, 0, c << A), leaves);
        secret.copy_from_slice(&leaves[s]);
        let (batches, rest) = leaves.as_chunks_mut::<BATCH>();
        for (b, batch) in batches.iter_mut().enumerate() {
            let base = (c << A) + b * BATCH;
            let addresses = core::array::from_fn(|k| at.adrs(FORS_TREE, 0, base + k));
            *batch = th_batch(at.p, &addresses, batch);
        }
        let base = (c << A) + batches.len() * BATCH;
        for (offset, leaf) in rest.iter_mut().enumerate() {
            *leaf = at.th(FORS_TREE, 0, base + offset, leaf);
        }
        merkle(at.p, |z, i| at.adrs(FORS_TREE, z, (c << (A - z)) + i), A, &mut tree);
        siblings(&tree, s, path);
        *root = tree[1];
    }
    at.th(FORS_ROOTS, 0, 0, roots.as_flattened())
}

/// A leanSPHINCS signing key. Secret material is zeroized on drop.
///
/// ```
/// use leansphincs::{Profile, SigningKey};
///
/// let seed = [7; 32]; // In production, generate 32 random bytes with a CSPRNG.
/// let key = SigningKey::from_seed(&seed, Profile::Standard);
/// let message = [1; 40];
/// let signature = key.sign(&message)?;
/// assert!(key.verifying_key().verify(&message, &signature).is_ok());
/// # Ok::<(), leansphincs::Error>(())
/// ```
pub struct SigningKey {
    seed: Seed,
    prf: [u8; 32],
    profile: Profile,
    public: VerifyingKey,
    kept: Vec<Hash>,
    surrogates: Vec<Hash>,
}

impl SigningKey {
    /// Deterministically derives a signing key from a 32-byte `seed` and [`Profile`].
    ///
    /// `seed` must come from a cryptographically secure random number generator. When the `std`
    /// feature is enabled, key generation runs in parallel across available CPU cores.
    #[must_use]
    pub fn from_seed(seed: &[u8; SEED_LEN], profile: Profile) -> Self {
        let b = profile.kept_height();
        let mut derived = [0; N + 32];
        #[allow(clippy::cast_possible_truncation, reason = "`b` is 10 or 20")]
        shake256(
            &[TAG, &[0; 8], &[b as u8], &adrs(0, 0, KEYS, 0, 0, 0), seed],
            &mut derived,
        );
        let p: Hash = core::array::from_fn(|i| derived[i]);
        let prf = core::array::from_fn(|i| derived[N + i]);
        derived.zeroize();

        let kept = wots_tree(&p, seed, 2, 0, b, threads::available());
        let mut surrogates = vec![[0; N]; LAYERS[2] - b];
        secrets(&p, seed, &adrs(2, 0, SURROGATE, 0, 0, 0), &mut surrogates);
        let node = tree_node(&p, 2, 0);
        let root = (surrogates.iter().zip(b + 1..)).fold(kept[1], |root, (surrogate, z)| {
            node(z, 0, [root, *surrogate].as_flattened())
        });

        Self {
            seed: *seed,
            prf,
            profile,
            public: VerifyingKey { p, root },
            kept,
            surrogates,
        }
    }

    /// Returns the corresponding [`VerifyingKey`].
    #[must_use]
    pub const fn verifying_key(&self) -> VerifyingKey {
        self.public
    }

    /// Returns the [`Profile`] this key was generated with.
    #[must_use]
    pub const fn profile(&self) -> Profile {
        self.profile
    }

    /// Deterministically signs a 40-byte `message`.
    ///
    /// Callers must stay within [`Profile::signature_limit`]; this crate does not count signatures.
    ///
    /// # Errors
    ///
    /// Returns [`Error::SearchExhausted`] if an internal search fails within 2<sup>32</sup> attempts.
    pub fn sign(&self, message: &[u8; MESSAGE_LEN]) -> Result<[u8; SIGNATURE_LEN], Error> {
        self.signature(message).ok_or(Error::SearchExhausted)
    }

    fn signature(&self, message: &[u8; MESSAGE_LEN]) -> Option<[u8; SIGNATURE_LEN]> {
        let (p, root) = (&self.public.p, &self.public.root);
        let mut sig = [0; SIGNATURE_LEN];

        let mut r: Hash = keccak256(&[&self.prf, p, FRAME, message]);
        let (index, indices) = (0..ATTEMPTS).find_map(|_| {
            let (index, indices) = digest(&r, p, root, message);
            let kept = position(p, index, 2).leaf < (1 << self.profile.kept_height());
            if !kept {
                increment(&mut r);
            }
            kept.then_some((index, indices))
        })?;
        sig[..N].copy_from_slice(&r);

        let mut m = fors_sign(position(p, index, 0), &self.seed, &indices, &mut sig[N..][..FORS_LEN]);
        let mut from = N + FORS_LEN;
        for (layer, height) in LAYERS.into_iter().enumerate() {
            let to = from + WOTS_LEN + height * N;
            m = self.sign_layer(position(p, index, layer), &m, &mut sig[from..to])?;
            from = to;
        }
        Some(sig)
    }

    fn sign_layer(&self, at: Position, m: &Hash, sig: &mut [u8]) -> Option<Hash> {
        let (wots, path) = sig.split_at_mut(WOTS_LEN);
        wots_sign(at, &self.seed, m, wots)?;
        if at.layer < 2 {
            let tree = wots_tree(at.p, &self.seed, at.layer, at.tree, LAYERS[at.layer], 1);
            siblings(&tree, at.leaf, path);
            Some(tree[1])
        } else {
            let (kept, surrogates) = path.split_at_mut(self.profile.kept_height() * N);
            siblings(&self.kept, at.leaf, kept);
            surrogates.copy_from_slice(self.surrogates.as_flattened());
            Some(self.public.root)
        }
    }

    fn erase(&mut self) {
        self.seed.zeroize();
        self.prf.zeroize();
    }
}

fn increment(r: &mut Hash) {
    for byte in r.iter_mut().rev() {
        *byte = byte.wrapping_add(1);
        if *byte != 0 {
            break;
        }
    }
}

impl Drop for SigningKey {
    fn drop(&mut self) {
        self.erase();
    }
}

impl zeroize::ZeroizeOnDrop for SigningKey {}

impl fmt::Debug for SigningKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("SigningKey")
            .field("profile", &self.profile)
            .field("verifying_key", &self.public)
            .finish_non_exhaustive()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ending(fill: u8, end: [u8; 3]) -> Hash {
        core::array::from_fn(|i| if i < N - 3 { fill } else { end[i + 3 - N] })
    }

    fn next(mut r: Hash) -> Hash {
        increment(&mut r);
        r
    }

    #[test]
    fn the_next_randomizer_carries() {
        assert_eq!(next(ending(7, [0x12, 0x34, 0x56])), ending(7, [0x12, 0x34, 0x57]));
        assert_eq!(next(ending(7, [0x12, 0x34, 0xff])), ending(7, [0x12, 0x35, 0x00]));
        assert_eq!(next(ending(7, [0x12, 0xff, 0xff])), ending(7, [0x13, 0x00, 0x00]));
        assert_eq!(next([0xff; N]), [0; N]);
    }

    #[test]
    fn erases_its_secrets() {
        let mut key = SigningKey::from_seed(&[0x5a; SEED_LEN], Profile::Standard);
        assert_eq!(key.seed, [0x5a; SEED_LEN]);
        assert_ne!(key.prf, [0; 32]);
        key.erase();
        assert_eq!((key.seed, key.prf), ([0; SEED_LEN], [0; 32]));
    }
}
