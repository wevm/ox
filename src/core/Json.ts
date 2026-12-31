import type * as Errors from './Errors.js'

const bigIntSuffix = '#__bigint'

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
 * const json = Json.canonicalize({
 *   z: [3, { y: 1, x: 2 }],
 *   a: 'hello'
 * })
 * // @log: '{"a":"hello","z":[3,{"x":2,"y":1}]}'
 * ```
 *
 * @param value - The value to canonicalize.
 * @returns The canonical JSON string.
 */
export function canonicalize(value: unknown): string {
  const result = canonicalizeInner(value)
  if (result === undefined)
    throw new TypeError(
      `Cannot canonicalize value of type \`${typeof value}\`.`,
    )
  return result
}

function canonicalizeInner(value: unknown): string | undefined {
  if (value === null || typeof value === 'boolean' || typeof value === 'string')
    return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value))
      throw new TypeError('Cannot canonicalize non-finite number')
    return Object.is(value, -0) ? '0' : JSON.stringify(value)
  }
  if (typeof value === 'bigint')
    throw new TypeError('Cannot canonicalize bigint')
  if (Array.isArray(value)) {
    const items = value.map((item) => {
      const v = canonicalizeInner(item)
      // Per JSON.stringify semantics, unsupported array slots become `null`.
      return v === undefined ? 'null' : v
    })
    return `[${items.join(',')}]`
  }
  if (typeof value === 'object') {
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<string[]>((acc, key) => {
        const v = (value as Record<string, unknown>)[key]
        const inner = canonicalizeInner(v)
        if (inner !== undefined) acc.push(`${JSON.stringify(key)}:${inner}`)
        return acc
      }, [])
    return `{${entries.join(',')}}`
  }
  return undefined
}

export declare namespace canonicalize {
  type ErrorType = Errors.GlobalErrorType
}

/**
 * Parses a JSON string, with support for `bigint`.
 *
 * @example
 * ```ts twoslash
 * import { Json } from 'ox'
 *
 * const json = Json.parse(
 *   '{"foo":"bar","baz":"69420694206942069420694206942069420694206942069420#__bigint"}'
 * )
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
  reviver?: (this: any, key: string, value: any) => any,
) {
  // Fast path: when the bigint sentinel is absent, skip the reviver wrapper
  // entirely. `JSON.parse` is dramatically faster without a reviver because
  // engines avoid materializing intermediate values for every key.
  if (!string.includes(bigIntSuffix)) {
    if (typeof reviver === 'function') return JSON.parse(string, reviver)
    return JSON.parse(string)
  }
  return JSON.parse(string, (key, value_) => {
    const value = value_
    if (typeof value === 'string' && value.endsWith(bigIntSuffix))
      return BigInt(value.slice(0, -bigIntSuffix.length))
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
 *   baz: 69420694206942069420694206942069420694206942069420n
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
    | null,
  space?: string | number,
) {
  if (Array.isArray(replacer)) {
    const keys: string[] = []
    for (const key of replacer)
      if (
        (typeof key === 'string' || typeof key === 'number') &&
        !keys.includes(String(key))
      )
        keys.push(String(key))
    // Each object is serialized through a view that exposes only the listed
    // keys, in list order, and reads them only as they are serialized, as with a
    // native array replacer. One view per object keeps cycle detection.
    const views = new WeakMap<object, object>()
    return JSON.stringify(
      value,
      (_key, value) => {
        if (typeof value === 'bigint') return value.toString() + bigIntSuffix
        if (
          typeof value !== 'object' ||
          value === null ||
          Array.isArray(value) ||
          isBoxedPrimitive(value)
        )
          return value
        let view = views.get(value)
        if (!view) {
          view = new Proxy(
            {},
            {
              get: (_, key) => Reflect.get(value, key),
              getOwnPropertyDescriptor: () => ({
                configurable: true,
                enumerable: true,
              }),
              ownKeys: () => keys,
            },
          )
          views.set(value, view)
        }
        return view
      },
      space,
    )
  }
  return JSON.stringify(
    value,
    function (key, value) {
      // `JSON.stringify` calls a replacer with the object holding the value as `this`.
      if (typeof replacer === 'function')
        value = replacer.call(this, key, value)
      if (typeof value === 'bigint') return value.toString() + bigIntSuffix
      return value
    },
    space,
  )
}

export declare namespace stringify {
  type ErrorType = Errors.GlobalErrorType
}

// Whether `value` is a boxed `Number`, `String`, or `Boolean` from any realm,
// which `JSON.stringify` serializes as a primitive.
function isBoxedPrimitive(value: object): boolean {
  try {
    switch (Object.prototype.toString.call(value)) {
      case '[object Number]':
        Number.prototype.valueOf.call(value)
        return true
      case '[object String]':
        String.prototype.valueOf.call(value)
        return true
      case '[object Boolean]':
        Boolean.prototype.valueOf.call(value)
        return true
      default:
        return false
    }
  } catch {
    return false
  }
}
