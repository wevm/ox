/**
 * SLH-DSA primitives backed by [fastslhdsa](https://github.com/gakonst/fastslhdsa),
 * an optional peer dependency with a native addon, for all four SLH-DSA
 * modules.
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
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @category Post Quantum
 */
export * as FastSlhDsa from './FastSlhDsa.js'

/**
 * Native implementation of [`LeanSphincs`](/api/LeanSphincs): a Node-API
 * binding of the C that `ox/wasm` compiles, which hashes up to eight Keccak
 * lanes at once with AVX2, AVX-512 or the Arm SHA3 extension.
 *
 * :::warning
 * `LeanSphincs` is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { LeanSphincs } from 'ox'
 * import { LeanSphincs as Node } from 'ox/node'
 *
 * await Node.install({ path: './leansphincs.node' })
 *
 * LeanSphincs.getPublicKey({ privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as LeanSphincs from './LeanSphincs.js'

/**
 * Node.js implementations of Ox's SLH-DSA-SHA2-128s primitives, backed by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged). For fastslhdsa,
 * use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_128s } from 'ox'
 * import { SlhDsaSha2_128s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaSha2_128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'

/**
 * Node.js implementations of Ox's SLH-DSA-SHA2-256s primitives, backed by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged). For fastslhdsa,
 * use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_256s } from 'ox'
 * import { SlhDsaSha2_256s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaSha2_256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaSha2_256s from './SlhDsaSha2_256s.js'

/**
 * Node.js implementations of Ox's SLH-DSA-SHAKE-128s primitives, backed by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged). For fastslhdsa,
 * use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { SlhDsaShake128s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaShake128s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaShake128s from './SlhDsaShake128s.js'

/**
 * Node.js implementations of Ox's SLH-DSA-SHAKE-256s primitives, backed by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged). For fastslhdsa,
 * use `FastSlhDsa`.
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake256s } from 'ox'
 * import { SlhDsaShake256s as Node } from 'ox/node'
 *
 * await Node.install()
 *
 * SlhDsaShake256s.sign({
 *   payload: '0xdeadbeef',
 *   privateKey: '0x...',
 * })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaShake256s from './SlhDsaShake256s.js'
