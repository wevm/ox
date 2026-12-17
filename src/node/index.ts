/** @entrypointCategory Node */

/**
 * Node.js implementations of Ox's supported cryptographic primitives, backed
 * by `node:crypto`.
 *
 * Import this entrypoint only in Node.js. Its static `node:crypto` dependency
 * is intentionally kept outside Ox's runtime-neutral entrypoint.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox/node'
 *
 * await Engine.install()
 *
 * Hash.sha256('0xdeadbeef')
 * ```
 *
 * @category Crypto
 */
export * as Engine from './Engine.js'

/**
 * Ox's Ed25519 API and its supported Node.js engine primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Ed25519 } from 'ox/node'
 *
 * await Engine.install({ Ed25519: Ed25519.engine() })
 *
 * Ed25519.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as Ed25519 from './Ed25519.js'

/**
 * SLH-DSA engines backed by [fastslhdsa](https://github.com/gakonst/fastslhdsa),
 * an optional peer dependency with a native addon, for all four parameter sets.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { FastSlhDsa } from 'ox/node'
 *
 * await FastSlhDsa.install({ threads: 'auto' })
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @category Crypto
 */
export * as FastSlhDsa from './FastSlhDsa.js'

/**
 * Ox's hash API and its supported Node.js engine primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Hash } from 'ox/node'
 *
 * await Engine.install({ Hash: Hash.engine() })
 *
 * Hash.sha256('0xdeadbeef')
 * ```
 *
 * @category Crypto
 */
export * as Hash from './Hash.js'

/**
 * Ox's keystore API and its supported Node.js engine primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Keystore } from 'ox/node'
 *
 * await Engine.install({ Keystore: Keystore.engine() })
 *
 * Keystore.pbkdf2({ password: 'testpassword' })
 * ```
 *
 * @category Crypto
 */
export * as Keystore from './Keystore.js'

/**
 * Ox's leanSPHINCS API and its native engine: a Node-API binding of the C that
 * `ox/wasm` compiles, which hashes up to eight Keccak lanes at once with AVX2,
 * AVX-512 or the Arm SHA3 extension.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { LeanSphincs } from 'ox/node'
 *
 * await Engine.install({
 *   LeanSphincs: LeanSphincs.engine({
 *     path: './leansphincs.node'
 *   })
 * })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as LeanSphincs from './LeanSphincs.js'

/**
 * Ox's mnemonic API and its Node.js BIP-39 seed engine primitive.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Mnemonic } from 'ox/node'
 *
 * await Engine.install({ Mnemonic: Mnemonic.engine() })
 *
 * Mnemonic.toSeed(
 *   'test test test test test test test test test test test junk'
 * )
 * ```
 *
 * @category Crypto
 */
export * as Mnemonic from './Mnemonic.js'

/**
 * Ox's P256 API and its Node.js public-key derivation engine primitive.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { P256 } from 'ox/node'
 *
 * await Engine.install({ P256: P256.engine() })
 *
 * P256.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as P256 from './P256.js'

/**
 * Ox's SLH-DSA-SHA2-128s API and its Node.js engine primitives, backed by
 * OpenSSL through `node:crypto` (Node.js 24.8 or later), which signs with
 * fresh randomness. For fastslhdsa, use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_128s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaSha2_128s: SlhDsaSha2_128s.engine()
 * })
 *
 * SlhDsaSha2_128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @category Crypto
 */
export * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'

/**
 * Ox's SLH-DSA-SHA2-256s API and its Node.js engine primitives, backed by
 * OpenSSL through `node:crypto` (Node.js 24.8 or later), which signs with
 * fresh randomness. For fastslhdsa, use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_256s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaSha2_256s: SlhDsaSha2_256s.engine()
 * })
 *
 * SlhDsaSha2_256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @category Crypto
 */
export * as SlhDsaSha2_256s from './SlhDsaSha2_256s.js'

/**
 * Ox's SLH-DSA-SHAKE-128s API and its Node.js engine primitives, backed by
 * OpenSSL through `node:crypto` (Node.js 24.8 or later), which signs with
 * fresh randomness. For fastslhdsa, use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaShake128s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaShake128s: SlhDsaShake128s.engine()
 * })
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @category Crypto
 */
export * as SlhDsaShake128s from './SlhDsaShake128s.js'

/**
 * Ox's SLH-DSA-SHAKE-256s API and its Node.js engine primitives, backed by
 * OpenSSL through `node:crypto` (Node.js 24.8 or later), which signs with
 * fresh randomness. For fastslhdsa, use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaShake256s } from 'ox/node'
 *
 * await Engine.install({
 *   SlhDsaShake256s: SlhDsaShake256s.engine()
 * })
 *
 * SlhDsaShake256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...'
 * })
 * ```
 *
 * @category Crypto
 */
export * as SlhDsaShake256s from './SlhDsaShake256s.js'

/**
 * Ox's X25519 API and its supported Node.js engine primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { X25519 } from 'ox/node'
 *
 * await Engine.install({ X25519: X25519.engine() })
 *
 * X25519.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as X25519 from './X25519.js'
