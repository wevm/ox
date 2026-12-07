/**
 * Node.js implementations of Ox's SLH-DSA-SHA2-128s primitives, backed by the
 * optional fastslhdsa peer dependency when it is installed, otherwise by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged).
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
 * Node.js implementations of Ox's SLH-DSA-SHA2-256s primitives, backed by the
 * optional fastslhdsa peer dependency when it is installed, otherwise by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged).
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
 * Node.js implementations of Ox's SLH-DSA-SHAKE-128s primitives, backed by the
 * optional fastslhdsa peer dependency when it is installed, otherwise by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged).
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
 * Node.js implementations of Ox's SLH-DSA-SHAKE-256s primitives, backed by the
 * optional fastslhdsa peer dependency when it is installed, otherwise by OpenSSL
 * through `node:crypto` (Node.js 24.8 or later, always hedged).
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
