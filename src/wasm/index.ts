/**
 * WASM implementations of Ox's SLH-DSA-SHA2-128s primitives, backed by
 * [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_128s } from 'ox/wasm'
 *
 * await SlhDsaSha2_128s.install()
 *
 * SlhDsaSha2_128s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'

/**
 * WASM implementations of Ox's SLH-DSA-SHAKE-256s primitives, backed by
 * [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake256s } from 'ox/wasm'
 *
 * await SlhDsaShake256s.install()
 *
 * SlhDsaShake256s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaShake256s from './SlhDsaShake256s.js'
