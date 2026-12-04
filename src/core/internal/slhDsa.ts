import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { shake128_32, shake256_64 } from '@noble/hashes/sha3.js'
import * as Bytes from '../Bytes.js'
import * as Hash from '../Hash.js'
import type { SlhDsaPrehash } from './engine.js'

/**
 * Resolves the `@noble/hashes` prehash function for a HashSLH-DSA prehash name.
 *
 * @internal
 */
export function getPrehash(prehash: SlhDsaPrehash) {
  switch (prehash) {
    case 'sha256':
      return sha256
    case 'sha512':
      return sha512
    case 'shake128':
      return shake128_32
    case 'shake256':
      return shake256_64
  }
}

/**
 * Derives a deterministic keygen seed of `size` bytes using HMAC-SHA256 in
 * counter mode with big-endian 32-bit counters starting at 0.
 *
 * @internal
 */
export function deriveSeed(
  input: Uint8Array,
  domain: Uint8Array,
  size: number,
): Uint8Array {
  const out = new Uint8Array(size)
  let offset = 0
  for (let counter = 0; offset < size; counter++) {
    const chunk = Hash.hmac256(
      input,
      Bytes.concat(domain, Bytes.fromNumber(counter, { size: 4 })),
      { as: 'Bytes' },
    )
    const take = Math.min(chunk.length, size - offset)
    out.set(chunk.subarray(0, take), offset)
    chunk.fill(0)
    offset += take
  }
  return out
}
