//! leanSPHINCS, a stateless hash-based signature scheme for Ethereum.
#![no_std]
#![forbid(unsafe_code)]
#![warn(missing_docs)]

#[cfg(feature = "signing")]
extern crate alloc;
#[cfg(feature = "std")]
extern crate std;

mod hash;
mod keccak;
mod params;
#[cfg(feature = "signing")]
mod sign;
#[cfg(feature = "signing")]
mod threads;
mod verify;

use core::fmt;

pub use params::{MESSAGE_LEN, PUBLIC_KEY_LEN, SEED_LEN, SIGNATURE_LEN};
#[cfg(feature = "signing")]
pub use sign::{Profile, SigningKey};
pub use verify::VerifyingKey;

/// Errors returned by signing and verification operations.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum Error {
    /// The signature is not valid for the given message and verifying key.
    InvalidSignature,
    /// A signer search failed to find a valid candidate within 2<sup>32</sup> attempts.
    SearchExhausted,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::InvalidSignature => "invalid signature",
            Self::SearchExhausted => "a search of the signer found nothing in 2^32 attempts",
        })
    }
}

impl core::error::Error for Error {}
