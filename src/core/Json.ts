import type * as Errors from './Errors.js'

const bigIntSuffix = '#__bigint'

/** Text `BigInt` accepts once surrounding whitespace is trimmed. */
const bigIntPattern = /^(?:[+-]?\d+|0[bB][01]+|0[oO][0-7]+|0[xX][\da-fA-F]+)?$/

/**
 * Serializes a value to a canonical JSON string as defined by
 * [RFC 8785 (JSON Canonicalization Scheme)](https://www.rfc-editor.org/rfc/rfc8785).
 *
 * - Object keys are sorted recursively by UTF-16 code unit comparison.
 * - Primitives are serialized per ECMAScript rules (no trailing zeros on numbers, etc.).
 * - No whitespace is inserted.
 *
 * @example
 * ```ts twoslash
 * import { Json } from 'ox'
 *
 * const json = Json.canonicalize({ b: 2, a: 1 })
 * // @log: '{"a":1,"b":2}'
 * ```
 *
 * @example
 * ```ts twoslash
 * import { Json } from 'ox'
 *
 * const json = Json.canonicalize({ z: [3, { y: 1, x: 2 }], a: 'hello' })
 * // @log: '{"a":"hello","z":[3,{"x":2,"y":1}]}'
 * ```
 *
 * @param value - The value to canonicalize.
 * @returns The canonical JSON string.
 */
export function canonicalize(value: unknown): string {
  return serialize(value, '')
}

export declare namespace canonicalize {
  type ErrorType = Errors.GlobalErrorType
}

// Serializes a value found under `key` (its index in an array, `''` at the root), which
// `JSON.stringify` passes to `toJSON`.
function serialize(value: unknown, key: string): string {
  // Like `JSON.stringify`, serialize what `toJSON` returns (e.g. for a `Date`).
  const json =
    typeof (value as { toJSON?: unknown } | null | undefined)?.toJSON ===
    'function'
      ? (value as { toJSON(key: string): unknown }).toJSON(key)
      : value
  if (json === null || typeof json === 'boolean' || typeof json === 'string')
    return JSON.stringify(json)
  if (typeof json === 'number') {
    if (!Number.isFinite(json))
      throw new TypeError('Cannot canonicalize non-finite number')
    return Object.is(json, -0) ? '0' : JSON.stringify(json)
  }
  if (typeof json === 'bigint')
    throw new TypeError('Cannot canonicalize bigint')
  // Like `JSON.stringify`, write `null` for array items that have no JSON
  // form (`undefined`, functions, symbols) and omit such object members.
  if (Array.isArray(json))
    return `[${json.map((item, index) => serialize(item, String(index)) ?? 'null').join(',')}]`
  if (typeof json === 'object') {
    const entries = Object.keys(json)
      .sort()
      .reduce<string[]>((acc, member) => {
        const v = serialize((json as Record<string, unknown>)[member], member)
        if (v !== undefined) acc.push(`${JSON.stringify(member)}:${v}`)
        return acc
      }, [])
    return `{${entries.join(',')}}`
  }
  return undefined as never
}

/**
 * Parses a JSON string, with support for `bigint`.
 *
 * @example
 * ```ts twoslash
 * import { Json } from 'ox'
 *
 * const json = Json.parse('{"foo":"bar","baz":"69420694206942069420694206942069420694206942069420#__bigint"}')
 * // @log: {
 * // @log:   foo: 'bar',
 * // @log:   baz: 69420694206942069420694206942069420694206942069420n
 * // @log: }
 * ```
 *
 * @param string - The value to parse.
 * @param reviver - A function that transforms the results.
 * @returns The parsed value.
 */
export function parse(
  string: string,
  reviver?: ((this: any, key: string, value: any) => any) | undefined,
) {
  // Without a reviver, text that cannot hold the bigint marker (neither
  // literally nor through a `\u` escape) parses without the reviver wrapper.
  if (
    typeof reviver !== 'function' &&
    typeof string === 'string' &&
    !string.includes(bigIntSuffix) &&
    !string.includes('\\u')
  )
    return JSON.parse(string)
  return JSON.parse(string, (key, value_) => {
    const value = value_
    if (typeof value === 'string' && value.endsWith(bigIntSuffix)) {
      // Check the text before calling `BigInt`, so that a string that is not
      // a bigint (e.g. untrusted text) is kept without throwing and catching.
      const text = value.slice(0, -bigIntSuffix.length).trim()
      if (bigIntPattern.test(text))
        try {
          return BigInt(text)
        } catch {
          // Too large for a bigint, so keep the string.
        }
    }
    return typeof reviver === 'function' ? reviver(key, value) : value
  })
}

export declare namespace parse {
  type ErrorType = Errors.GlobalErrorType
}

/**
 * Stringifies a value to its JSON representation, with support for `bigint`.
 *
 * @example
 * ```ts twoslash
 * import { Json } from 'ox'
 *
 * const json = Json.stringify({
 *   foo: 'bar',
 *   baz: 69420694206942069420694206942069420694206942069420n,
 * })
 * // @log: '{"foo":"bar","baz":"69420694206942069420694206942069420694206942069420#__bigint"}'
 * ```
 *
 * @param value - The value to stringify.
 * @param replacer - A function that transforms the results, or an array of the object keys to keep. A function is passed the key and value of the property, and must return the value to be used in the JSON string. If this function returns `undefined`, the property is not included in the resulting JSON string. An array keeps only the listed object keys, in the array's order, like `JSON.stringify`.
 * @param space - A string or number that determines the indentation of the JSON string. If it is a number, it indicates the number of spaces to use as indentation; if it is a string (e.g. `'\t'`), it uses the string as the indentation character.
 * @returns The JSON string.
 */
export function stringify(
  value: any,
  replacer?:
    | ((this: any, key: string, value: any) => any)
    | readonly (number | string)[]
    | null
    | undefined,
  space?: string | number | undefined,
) {
  if (Array.isArray(replacer)) {
    const keys = [...new Set(replacer.map(String))]
    return JSON.stringify(
      value,
      (_key, value) => {
        if (typeof value === 'bigint') return value.toString() + bigIntSuffix
        // Copy only the listed keys before `JSON.stringify` reads the others, so
        // getters and `toJSON` hooks of excluded properties never run. Like
        // `JSON.stringify`, this reads every listed key, enumerable or not, in
        // list order, into an object without a prototype so `__proto__` is kept.
        if (
          typeof value === 'object' &&
          value !== null &&
          !Array.isArray(value) &&
          !(value instanceof Boolean) &&
          !(value instanceof Number) &&
          !(value instanceof String)
        ) {
          const filtered = Object.create(null)
          for (const key of keys) {
            const item = value[key]
            if (item !== undefined) filtered[key] = item
          }
          return filtered
        }
        return value
      },
      space,
    )
  }
  return JSON.stringify(
    value,
    function (key, value) {
      // `JSON.stringify` calls a replacer with the object holding the value as `this`.
      if (typeof replacer === 'function') return replacer.call(this, key, value)
      if (typeof value === 'bigint') return value.toString() + bigIntSuffix
      return value
    },
    space,
  )
}

export declare namespace stringify {
  type ErrorType = Errors.GlobalErrorType
}
