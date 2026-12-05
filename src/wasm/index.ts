/**
 * WASM implementations of Ox's ML-DSA-87 primitives, backed by
 * [mldsa-native](https://github.com/pq-code-package/mldsa-native).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { MlDsa87 } from 'ox'
 * import { MlDsa87 as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * MlDsa87.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as MlDsa87 from './MlDsa87.js'

/**
 * WASM implementations of Ox's SLH-DSA-SHA2-128s primitives, backed by
 * [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaSha2_128s } from 'ox'
 * import { SlhDsaSha2_128s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaSha2_128s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaSha2_128s from './SlhDsaSha2_128s.js'

/**
 * WASM implementations of Ox's SLH-DSA-SHAKE-128s primitives, backed by
 * [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake128s } from 'ox'
 * import { SlhDsaShake128s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaShake128s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaShake128s from './SlhDsaShake128s.js'

/**
 * WASM implementations of Ox's SLH-DSA-SHAKE-256s primitives, backed by
 * [slhdsa-c](https://github.com/pq-code-package/slhdsa-c).
 *
 * @example
 * ```ts twoslash
 * // @noErrors
 * import { SlhDsaShake256s } from 'ox'
 * import { SlhDsaShake256s as Wasm } from 'ox/wasm'
 *
 * await Wasm.install()
 *
 * SlhDsaShake256s.sign({ payload: '0xdeadbeef', privateKey: '0x...' })
 * ```
 *
 * @category Post Quantum
 */
export * as SlhDsaShake256s from './SlhDsaShake256s.js'
