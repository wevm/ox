import { readFileSync } from 'node:fs'
import { Bytes, Engine, Hash, Hex } from 'ox'
import { Hash as WasmHash } from 'ox/wasm'
import { describe, expect, test } from 'vp/test'

const vectors = JSON.parse(
  readFileSync(
    new URL('../../../test/vectors/lean/keccak256.json', import.meta.url),
    'utf8',
  ),
)

/**
 * Vectors from the FIPS 202 transcription in `proofs/lean/OxProofs/Keccak`.
 * `digest` is `KECCAK[512](M, 256)` computed by the bit-level spec, for message
 * lengths around the 136-byte rate; `sha3` is FIPS 202 SHA3-256 of the same
 * message, which differs only in the domain suffix and must not come back.
 * Every engine path Ox has for Keccak-256 is checked: the default
 * (`@noble/hashes`) one-shot and incremental hashers, the WASM engine's raw
 * primitives, and `Hash.keccak256` with the WASM engine installed.
 */

type Vector = {
  digest: Hex.Hex
  error?: string | undefined
  message: Hex.Hex
  name: string
  sha3: Hex.Hex
}

const keccakVectors = vectors as readonly Vector[]

/** Splits `bytes` into chunks that straddle the 136-byte rate unevenly. */
function chunks(bytes: Bytes.Bytes) {
  const sizes = [1, 135, 2, 136, 7, 64]
  const out: Bytes.Bytes[] = []
  for (let offset = 0, index = 0; offset < bytes.length; index++) {
    const size = sizes[index % sizes.length]!
    out.push(bytes.subarray(offset, offset + size))
    offset += size
  }
  return out
}

describe('keccak256', () => {
  test('vectors are well formed', () => {
    expect(keccakVectors.length).toBeGreaterThan(40)
    for (const vector of keccakVectors) expect(vector.error).toBeUndefined()
  })

  test('default engine: matches the FIPS 202 spec, not SHA3-256', () => {
    for (const { digest, message, sha3 } of keccakVectors) {
      expect(Hash.keccak256(message)).toBe(digest)
      expect(Hash.keccak256(Bytes.fromHex(message), { as: 'Hex' })).toBe(digest)
      expect(digest).not.toBe(sha3)
    }
  })

  test('wasm engine: matches the FIPS 202 spec', async () => {
    const engine = await WasmHash.engine()
    for (const { digest, message } of keccakVectors)
      expect(Hex.fromBytes(engine.keccak256(Bytes.fromHex(message)))).toBe(
        digest,
      )
  })

  test('wasm engine installed: `Hash.keccak256` matches the FIPS 202 spec', async () => {
    const engine = { Hash: await WasmHash.engine() }
    Engine.with(engine, () => {
      for (const { digest, message } of keccakVectors)
        expect(Hash.keccak256(message)).toBe(digest)
    })
  })
})

describe('createKeccak256', () => {
  test('default engine: chunked updates across the rate match the spec', () => {
    for (const { digest, message } of keccakVectors) {
      const hasher = Hash.createKeccak256()
      for (const chunk of chunks(Bytes.fromHex(message))) hasher.update(chunk)
      expect(hasher.digest()).toBe(digest)
    }
  })

  test('wasm engine installed: chunked updates across the rate match the spec', async () => {
    const engine = { Hash: await WasmHash.engine() }
    Engine.with(engine, () => {
      for (const { digest, message } of keccakVectors) {
        const hasher = Hash.createKeccak256()
        for (const chunk of chunks(Bytes.fromHex(message))) hasher.update(chunk)
        expect(hasher.digest()).toBe(digest)
      }
    })
  })
})
