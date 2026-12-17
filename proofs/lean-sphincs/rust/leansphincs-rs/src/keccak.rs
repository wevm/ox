const RATE: usize = 136;
const RATE_LANES: usize = RATE / 8;

#[rustfmt::skip]
#[allow(clippy::unreadable_literal, reason = "standard 16-hex-digit Keccak round constant notation")]
const RC: [u64; 24] = [
    0x0000000000000001, 0x0000000000008082, 0x800000000000808a, 0x8000000080008000,
    0x000000000000808b, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
    0x000000000000008a, 0x0000000000000088, 0x0000000080008009, 0x000000008000000a,
    0x000000008000808b, 0x800000000000008b, 0x8000000000008089, 0x8000000000008003,
    0x8000000000008002, 0x8000000000000080, 0x000000000000800a, 0x800000008000000a,
    0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
];

type State = [u64; 25];

// Kept out-of-line with `&RC` and in-place ρ/π/χ so all 25 lanes stay in registers.
#[inline(never)]
fn keccak_f(state: &mut State) {
    let mut s = *state;
    for &rc in &RC {
        let c0 = s[0] ^ s[5] ^ s[10] ^ s[15] ^ s[20];
        let c1 = s[1] ^ s[6] ^ s[11] ^ s[16] ^ s[21];
        let c2 = s[2] ^ s[7] ^ s[12] ^ s[17] ^ s[22];
        let c3 = s[3] ^ s[8] ^ s[13] ^ s[18] ^ s[23];
        let c4 = s[4] ^ s[9] ^ s[14] ^ s[19] ^ s[24];

        let d0 = c4 ^ c1.rotate_left(1);
        s[0] ^= d0;
        s[5] ^= d0;
        s[10] ^= d0;
        s[15] ^= d0;
        s[20] ^= d0;

        let d1 = c0 ^ c2.rotate_left(1);
        s[1] ^= d1;
        s[6] ^= d1;
        s[11] ^= d1;
        s[16] ^= d1;
        s[21] ^= d1;

        let d2 = c1 ^ c3.rotate_left(1);
        s[2] ^= d2;
        s[7] ^= d2;
        s[12] ^= d2;
        s[17] ^= d2;
        s[22] ^= d2;

        let d3 = c2 ^ c4.rotate_left(1);
        s[3] ^= d3;
        s[8] ^= d3;
        s[13] ^= d3;
        s[18] ^= d3;
        s[23] ^= d3;

        let d4 = c3 ^ c0.rotate_left(1);
        s[4] ^= d4;
        s[9] ^= d4;
        s[14] ^= d4;
        s[19] ^= d4;
        s[24] ^= d4;

        let t = s[1];
        s[1] = s[6].rotate_left(44);
        s[6] = s[9].rotate_left(20);
        s[9] = s[22].rotate_left(61);
        s[22] = s[14].rotate_left(39);
        s[14] = s[20].rotate_left(18);
        s[20] = s[2].rotate_left(62);
        s[2] = s[12].rotate_left(43);
        s[12] = s[13].rotate_left(25);
        s[13] = s[19].rotate_left(8);
        s[19] = s[23].rotate_left(56);
        s[23] = s[15].rotate_left(41);
        s[15] = s[4].rotate_left(27);
        s[4] = s[24].rotate_left(14);
        s[24] = s[21].rotate_left(2);
        s[21] = s[8].rotate_left(55);
        s[8] = s[16].rotate_left(45);
        s[16] = s[5].rotate_left(36);
        s[5] = s[3].rotate_left(28);
        s[3] = s[18].rotate_left(21);
        s[18] = s[17].rotate_left(15);
        s[17] = s[11].rotate_left(10);
        s[11] = s[7].rotate_left(6);
        s[7] = s[10].rotate_left(3);
        s[10] = t.rotate_left(1);

        for row in [0, 5, 10, 15, 20] {
            let (a0, a1) = (s[row], s[row + 1]);
            s[row] = a0 ^ (!a1 & s[row + 2]);
            s[row + 1] = a1 ^ (!s[row + 2] & s[row + 3]);
            s[row + 2] ^= !s[row + 3] & s[row + 4];
            s[row + 3] ^= !s[row + 4] & a0;
            s[row + 4] ^= !a0 & a1;
        }

        s[0] ^= rc;
    }
    *state = s;
}

#[inline]
fn xor_block(state: &mut State, block: &[u8; RATE]) {
    for (lane, chunk) in state[..RATE_LANES].iter_mut().zip(block.as_chunks::<8>().0) {
        *lane ^= u64::from_le_bytes(*chunk);
    }
}

#[inline]
fn squeeze_block(state: &State, out: &mut [u8]) {
    let (chunks, rem) = out.as_chunks_mut::<8>();
    for (chunk, &lane) in chunks.iter_mut().zip(state) {
        *chunk = lane.to_le_bytes();
    }
    if !rem.is_empty() {
        rem.copy_from_slice(&state[chunks.len()].to_le_bytes()[..rem.len()]);
    }
}

// Out-of-line so the rare multi-block path does not bloat single-block callers.
#[inline(never)]
fn sponge(suffix: u8, parts: &[&[u8]], out: &mut [u8]) {
    let mut state: State = [0; 25];
    let mut block = [0; RATE];
    let mut at = 0;
    for mut part in parts.iter().copied() {
        while !part.is_empty() {
            let (now, later) = part.split_at(part.len().min(RATE - at));
            block[at..at + now.len()].copy_from_slice(now);
            (at, part) = (at + now.len(), later);
            if at == RATE {
                xor_block(&mut state, &block);
                keccak_f(&mut state);
                at = 0;
            }
        }
    }
    block[at..].fill(0);
    block[at] ^= suffix;
    block[RATE - 1] ^= 0x80;
    xor_block(&mut state, &block);
    for out_block in out.chunks_mut(RATE) {
        keccak_f(&mut state);
        squeeze_block(&state, out_block);
    }
    // The seed passes through here and Keccak-f is invertible; wipe both buffers.
    #[cfg(feature = "signing")]
    {
        zeroize::Zeroize::zeroize(&mut block);
        zeroize::Zeroize::zeroize(&mut state);
    }
}

#[inline]
pub fn keccak256<const L: usize>(parts: &[&[u8]]) -> [u8; L] {
    const { assert!(L <= 32) };
    let mut total = 0_usize;
    for part in parts {
        total = total.saturating_add(part.len());
    }
    if total < RATE {
        let mut block = [0; RATE];
        let mut at = 0;
        for part in parts {
            block[at..at + part.len()].copy_from_slice(part);
            at += part.len();
        }
        block[at] = 0x01;
        block[RATE - 1] |= 0x80;
        let mut state: State = [0; 25];
        xor_block(&mut state, &block);
        keccak_f(&mut state);
        let mut out = [0; L];
        squeeze_block(&state, &mut out);
        out
    } else {
        let mut out = [0; L];
        sponge(0x01, parts, &mut out);
        out
    }
}

#[cfg_attr(
    not(feature = "signing"),
    allow(dead_code, reason = "only used by the signer to derive secrets")
)]
pub fn shake256(parts: &[&[u8]], out: &mut [u8]) {
    sponge(0x1f, parts, out);
}

// Width >= 4 prevents LLVM from unrolling `0..W` before auto-vectorizing `keccak_f_batch`.
#[cfg(feature = "signing")]
pub const BATCH: usize = 8;

// Transposed as `[[u64; W]; 25]` so LLVM auto-vectorizes the inner `0..W` loop.
#[cfg(feature = "signing")]
#[inline(never)]
fn keccak_f_batch<const W: usize>(states: &mut [[u64; W]; 25]) {
    for &rc in &RC {
        for k in 0..W {
            let c0 = states[0][k] ^ states[5][k] ^ states[10][k] ^ states[15][k] ^ states[20][k];
            let c1 = states[1][k] ^ states[6][k] ^ states[11][k] ^ states[16][k] ^ states[21][k];
            let c2 = states[2][k] ^ states[7][k] ^ states[12][k] ^ states[17][k] ^ states[22][k];
            let c3 = states[3][k] ^ states[8][k] ^ states[13][k] ^ states[18][k] ^ states[23][k];
            let c4 = states[4][k] ^ states[9][k] ^ states[14][k] ^ states[19][k] ^ states[24][k];

            let d0 = c4 ^ c1.rotate_left(1);
            let d1 = c0 ^ c2.rotate_left(1);
            let d2 = c1 ^ c3.rotate_left(1);
            let d3 = c2 ^ c4.rotate_left(1);
            let d4 = c3 ^ c0.rotate_left(1);

            let b0 = states[0][k] ^ d0;
            let b1 = (states[6][k] ^ d1).rotate_left(44);
            let b2 = (states[12][k] ^ d2).rotate_left(43);
            let b3 = (states[18][k] ^ d3).rotate_left(21);
            let b4 = (states[24][k] ^ d4).rotate_left(14);

            let b5 = (states[3][k] ^ d3).rotate_left(28);
            let b6 = (states[9][k] ^ d4).rotate_left(20);
            let b7 = (states[10][k] ^ d0).rotate_left(3);
            let b8 = (states[16][k] ^ d1).rotate_left(45);
            let b9 = (states[22][k] ^ d2).rotate_left(61);

            let b10 = (states[1][k] ^ d1).rotate_left(1);
            let b11 = (states[7][k] ^ d2).rotate_left(6);
            let b12 = (states[13][k] ^ d3).rotate_left(25);
            let b13 = (states[19][k] ^ d4).rotate_left(8);
            let b14 = (states[20][k] ^ d0).rotate_left(18);

            let b15 = (states[4][k] ^ d4).rotate_left(27);
            let b16 = (states[5][k] ^ d0).rotate_left(36);
            let b17 = (states[11][k] ^ d1).rotate_left(10);
            let b18 = (states[17][k] ^ d2).rotate_left(15);
            let b19 = (states[23][k] ^ d3).rotate_left(56);

            let b20 = (states[2][k] ^ d2).rotate_left(62);
            let b21 = (states[8][k] ^ d3).rotate_left(55);
            let b22 = (states[14][k] ^ d4).rotate_left(39);
            let b23 = (states[15][k] ^ d0).rotate_left(41);
            let b24 = (states[21][k] ^ d1).rotate_left(2);

            states[0][k] = (b0 ^ (!b1 & b2)) ^ rc;
            states[1][k] = b1 ^ (!b2 & b3);
            states[2][k] = b2 ^ (!b3 & b4);
            states[3][k] = b3 ^ (!b4 & b0);
            states[4][k] = b4 ^ (!b0 & b1);

            states[5][k] = b5 ^ (!b6 & b7);
            states[6][k] = b6 ^ (!b7 & b8);
            states[7][k] = b7 ^ (!b8 & b9);
            states[8][k] = b8 ^ (!b9 & b5);
            states[9][k] = b9 ^ (!b5 & b6);

            states[10][k] = b10 ^ (!b11 & b12);
            states[11][k] = b11 ^ (!b12 & b13);
            states[12][k] = b12 ^ (!b13 & b14);
            states[13][k] = b13 ^ (!b14 & b10);
            states[14][k] = b14 ^ (!b10 & b11);

            states[15][k] = b15 ^ (!b16 & b17);
            states[16][k] = b16 ^ (!b17 & b18);
            states[17][k] = b17 ^ (!b18 & b19);
            states[18][k] = b18 ^ (!b19 & b15);
            states[19][k] = b19 ^ (!b15 & b16);

            states[20][k] = b20 ^ (!b21 & b22);
            states[21][k] = b21 ^ (!b22 & b23);
            states[22][k] = b22 ^ (!b23 & b24);
            states[23][k] = b23 ^ (!b24 & b20);
            states[24][k] = b24 ^ (!b20 & b21);
        }
    }
}

#[cfg(feature = "signing")]
#[inline]
pub fn keccak256_batch3<const W: usize, const A: usize, const B: usize, const C: usize, const L: usize>(
    a: &[u8; A],
    b: &[[u8; B]; W],
    c: &[[u8; C]; W],
) -> [[u8; L]; W] {
    const { assert!(A + B + C < RATE && L <= 32) };
    let shared_lanes = const { A / 8 };
    let used_lanes = const { (A + B + C + 1).div_ceil(8) };

    let mut block = [0; RATE];
    block[..A].copy_from_slice(a);
    block[A + B + C] = 0x01;
    block[RATE - 1] |= 0x80;

    let mut states = [[0; W]; 25];
    for (lane, chunk) in states[..shared_lanes].iter_mut().zip(block.as_chunks::<8>().0) {
        *lane = [u64::from_le_bytes(*chunk); W];
    }
    if used_lanes < RATE_LANES {
        states[RATE_LANES - 1] = [0x80_u64 << 56; W];
    }
    for k in 0..W {
        block[A..A + B].copy_from_slice(&b[k]);
        block[A + B..A + B + C].copy_from_slice(&c[k]);
        let chunks = block.as_chunks::<8>().0;
        for (lane, chunk) in states[shared_lanes..used_lanes]
            .iter_mut()
            .zip(&chunks[shared_lanes..used_lanes])
        {
            lane[k] = u64::from_le_bytes(*chunk);
        }
    }
    keccak_f_batch(&mut states);
    let mut outs = [[0; L]; W];
    for (k, out) in outs.iter_mut().enumerate() {
        let (chunks, rem) = out.as_chunks_mut::<8>();
        for (lane_idx, chunk) in chunks.iter_mut().enumerate() {
            *chunk = states[lane_idx][k].to_le_bytes();
        }
        if !rem.is_empty() {
            rem.copy_from_slice(&states[chunks.len()][k].to_le_bytes()[..rem.len()]);
        }
    }
    outs
}

#[cfg(test)]
mod tests {
    use core::array;

    use super::*;

    #[allow(clippy::cast_possible_truncation, reason = "modulo 256")]
    fn ramp<const L: usize>() -> [u8; L] {
        array::from_fn(|i| i as u8)
    }

    fn hex<const L: usize>(digits: &str) -> [u8; L] {
        array::from_fn(|i| u8::from_str_radix(&digits[2 * i..2 * i + 2], 16).unwrap())
    }

    #[test]
    fn keccak256_known_answers() {
        let answers: [(&[u8], &str); 6] = [
            (b"", "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470"),
            (
                b"abc",
                "4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45",
            ),
            (
                &ramp::<135>(),
                "cbdfd9dee5faad3818d6b06f95a219fd290b0e1706f6a82e5a595b9ce9faca62",
            ),
            (
                &ramp::<136>(),
                "7ce759f1ab7f9ce437719970c26b0a66ff11fe3e38e17df89cf5d29c7d7f807e",
            ),
            (
                &ramp::<137>(),
                "ac73d4fae68b8453f764007c1a20ce95994187861f0c3227a3a8e99a73a3b1db",
            ),
            (
                &ramp::<300>(),
                "a679e749a6af300c36e7ff2255d220864eab27b382f9cfdc5aa4d13563ba36ff",
            ),
        ];
        for (message, answer) in answers {
            assert_eq!(keccak256::<32>(&[message]), hex(answer), "{} bytes", message.len());
        }
    }

    #[test]
    fn shake256_known_answers() {
        let mut out = [0; 32];
        shake256(&[b""], &mut out);
        assert_eq!(
            out,
            hex("46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f")
        );
        let mut out = [0; 648];
        shake256(&[&ramp::<72>()], &mut out);
        assert_eq!(
            out[..32],
            hex::<32>("2bb9aade91b40cfced14ad1fd7e26aa839b5140227fad20311d24db1578a8a55")
        );
        assert_eq!(
            out[616..],
            hex::<32>("18fab2ac4e1d31ffa840a48ac0088e08558968a0f5590ae073033c43f8b5c9e2")
        );
    }

    #[test]
    fn parts_are_concatenated() {
        let message = ramp::<300>();
        let whole: [u8; 32] = keccak256(&[&message]);
        for cuts in [[0, 0, 300], [1, 136, 137], [135, 136, 272], [100, 100, 299]] {
            let [a, b, c] = cuts;
            let parts = [&message[..a], &message[a..b], &message[b..c], &message[c..]];
            assert_eq!(keccak256(&parts), whole, "{cuts:?}");
        }
    }

    #[test]
    fn a_prefix_of_the_output_is_the_output_of_a_shorter_read() {
        let whole: [u8; 32] = keccak256(&[b"abc"]);
        assert_eq!(keccak256::<18>(&[b"abc"]), whole[..18]);
    }

    #[cfg(feature = "signing")]
    #[test]
    fn batched_keccak256_matches_scalar() {
        fn check<const W: usize, const A: usize, const B: usize, const C: usize>() {
            #[allow(clippy::cast_possible_truncation, reason = "test pattern modulo 256")]
            let a: [u8; A] = array::from_fn(|i| i as u8);
            let b: [[u8; B]; W] = array::from_fn(|k| {
                #[allow(clippy::cast_possible_truncation, reason = "test pattern modulo 256")]
                array::from_fn(|i| (i + 19 * k + 3) as u8)
            });
            let c: [[u8; C]; W] = array::from_fn(|k| {
                #[allow(clippy::cast_possible_truncation, reason = "test pattern modulo 256")]
                array::from_fn(|i| (i + 37 * k + 7) as u8)
            });
            let batched: [[u8; 18]; W] = keccak256_batch3(&a, &b, &c);
            for k in 0..W {
                assert_eq!(batched[k], keccak256::<18>(&[&a, &b[k], &c[k]]), "W={W}, k={k}");
            }
        }
        check::<2, 18, 22, 18>();
        check::<2, 58, 0, 4>();
        check::<2, 18, 22, 36>();
        check::<2, 18, 22, 95>();
        check::<4, 18, 22, 18>();
        check::<8, 18, 22, 18>();
        check::<8, 58, 0, 4>();
        check::<8, 18, 22, 36>();
        check::<8, 18, 22, 95>();
        // Multiples of 8 so the `0x01` padding byte opens a new lane.
        check::<8, 18, 22, 8>();
        check::<8, 16, 0, 0>();
    }
}
