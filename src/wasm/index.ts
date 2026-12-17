/** @entrypointCategory WASM */

/**
 * WASM implementations of Ox's supported cryptographic primitives, compiled
 * from C.
 *
 * Install it during startup. WASM must be compiled asynchronously, so the
 * `await` lives there. Every cryptographic call afterwards is synchronous.
 *
 * :::note
 * Performance varies by primitive, input size, runtime, and processor. Run
 * `pnpm bench:engines` to compare the available implementations on your target
 * machine.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine, Hash } from 'ox/wasm'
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
 * WASM implementations of Ox's supported Ed25519 primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Ed25519 } from 'ox/wasm'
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
 * WASM implementations of Ox's supported hash primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Hash } from 'ox/wasm'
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
 * WASM implementations of Ox's synchronous PBKDF2-HMAC-SHA256 and scrypt
 * primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Keystore } from 'ox/wasm'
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
 * WASM implementation of Ox's KZG interface, backed by c-kzg-4844.
 *
 * This module is not installed into [`Engine`](/api/Engine). Create an explicit
 * instance, pass it anywhere that accepts `Kzg.Kzg`, and dispose it when done.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Setups } from 'ox/trusted-setups'
 * import { Kzg } from 'ox/wasm'
 *
 * const kzg = await Kzg.create({
 *   trustedSetup: Setups.mainnet
 * })
 *
 * kzg.dispose()
 * ```
 *
 * @category Crypto
 */
export * as Kzg from './Kzg.js'

/**
 * WASM implementation of [`LeanSphincs`](/api/LeanSphincs), leanSPHINCS
 * signatures, checked against vectors of its Lean specification. It hashes
 * two Keccak lanes at once with WASM SIMD.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * Install this provider individually. [`Engine.install`](/api/Engine/install)
 * leaves it out, since it needs WASM SIMD and the other providers do not.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { LeanSphincs } from 'ox/wasm'
 *
 * await Engine.install({ LeanSphincs: LeanSphincs.engine() })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as LeanSphincs from './LeanSphincs.js'

/**
 * WASM implementations of Ox's supported ML-DSA-44 primitives, backed by
 * [mldsa-native](https://github.com/pq-code-package/mldsa-native).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { MlDsa44 } from 'ox/wasm'
 *
 * await Engine.install({ MlDsa44: MlDsa44.engine() })
 *
 * MlDsa44.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as MlDsa44 from './MlDsa44.js'

/**
 * WASM implementations of Ox's supported ML-DSA-65 primitives, backed by
 * [mldsa-native](https://github.com/pq-code-package/mldsa-native).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { MlDsa65 } from 'ox/wasm'
 *
 * await Engine.install({ MlDsa65: MlDsa65.engine() })
 *
 * MlDsa65.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as MlDsa65 from './MlDsa65.js'

/**
 * WASM implementations of Ox's supported ML-DSA-87 primitives, backed by
 * [mldsa-native](https://github.com/pq-code-package/mldsa-native).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { MlDsa87 } from 'ox/wasm'
 *
 * await Engine.install({ MlDsa87: MlDsa87.engine() })
 *
 * MlDsa87.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as MlDsa87 from './MlDsa87.js'

/**
 * WASM implementation of Ox's BIP-39 seed derivation.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Mnemonic } from 'ox/wasm'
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
 * WASM implementations of deterministic Secp256k1 primitives.
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { Secp256k1 } from 'ox/wasm'
 *
 * await Engine.install({ Secp256k1: Secp256k1.engine() })
 *
 * Secp256k1.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as Secp256k1 from './Secp256k1.js'

/**
 * WASM implementations of Ox's supported SLH-DSA-SHA2-128s primitives, backed
 * by [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_128s } from 'ox/wasm'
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
 * @category Post Quantum
 */
export * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'

/**
 * WASM implementations of Ox's supported SLH-DSA-SHA2-256s primitives, backed
 * by [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaSha2_256s } from 'ox/wasm'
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
 * @category Post Quantum
 */
export * as SlhDsaSha2_256s from './SlhDsaSha2_256s.js'

/**
 * WASM implementations of Ox's supported SLH-DSA-SHAKE-128s primitives, backed
 * by [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaShake128s } from 'ox/wasm'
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
 * @category Post Quantum
 */
export * as SlhDsaShake128s from './SlhDsaShake128s.js'

/**
 * WASM implementations of Ox's supported SLH-DSA-SHAKE-256s primitives, backed
 * by [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * This provider is installed by [`Engine.install`](/api/Engine/install), or
 * can be installed individually.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { SlhDsaShake256s } from 'ox/wasm'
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
 * @category Post Quantum
 */
export * as SlhDsaShake256s from './SlhDsaShake256s.js'

/**
 * WASM implementations of Ox's supported X25519 primitives.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { Engine } from 'ox'
 * import { X25519 } from 'ox/wasm'
 *
 * await Engine.install({ X25519: X25519.engine() })
 *
 * X25519.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Crypto
 */
export * as X25519 from './X25519.js'
