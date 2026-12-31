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
 * @param replacer - A function that transforms the results, or an array of the object keys to keep. A function is passed the key and value of the property, and must return the value to be used in the JSON string. If this function returns `undefined`, the property is not included in the resulting JSON string. An array keeps only the listed object keys, like `JSON.stringify`. Unlike `JSON.stringify`, integer-like keys come out in ascending order, and each object's listed values are read before any of them is serialized.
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
    // Read like `JSON.stringify` reads its list: by index up to the initial
    // length, keeping strings, numbers, and boxed strings and numbers.
    const keys: string[] = []
    // `ToLength`, as `JSON.stringify` applies to the list's length.
    const length = Math.min(
      Math.max(Math.trunc(Number(replacer.length)) || 0, 0),
      Number.MAX_SAFE_INTEGER,
    )
    for (let i = 0; i < length; i++) {
      const item: unknown = replacer[i]
      const key =
        typeof item === 'string' || typeof item === 'number'
          ? String(item)
          : isBoxedKey(item)
            ? String(item)
            : undefined
      if (key !== undefined && !keys.includes(key)) keys.push(key)
    }
    // Each object is serialized as a copy holding only the listed keys, read
    // before `JSON.stringify` reads the others, so getters and `toJSON` hooks of
    // excluded properties never run.
    const copies = new WeakMap<object, object>()
    return JSON.stringify(
      value,
      (_key, value) => {
        if (typeof value === 'bigint') return value.toString() + bigIntSuffix
        if (
          typeof value !== 'object' ||
          value === null ||
          Array.isArray(value) ||
          isSerializedAsIs(value)
        )
          return value
        // One copy per object keeps cycle detection; it is refilled on each
        // occurrence so a shared object's values are read again.
        let copy = copies.get(value) as Record<string, unknown> | undefined
        if (copy) for (const key of keys) delete copy[key]
        else {
          // Without a prototype, so an own `__proto__` key is kept.
          copy = Object.create(null) as Record<string, unknown>
          copies.set(value, copy)
        }
        for (const key of keys) {
          const item = value[key]
          if (item !== undefined) copy[key] = item
        }
        return copy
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

// Whether `JSON.stringify` handles `value` itself rather than as an object: a
// raw JSON value, or a boxed `Number`, `String`, `Boolean`, or `BigInt` from any
// realm, recognized by its internal slot as `JSON.stringify` does. Objects whose
// prototype is `Object.prototype` skip the slot checks, which throw for every
// other object.
function isSerializedAsIs(value: object): boolean {
  if ((JSON as { isRawJSON?: (value: unknown) => boolean }).isRawJSON?.(value))
    return true
  if (Object.getPrototypeOf(value) === Object.prototype) return false
  for (const valueOf of [
    () => Number.prototype.valueOf.call(value),
    () => String.prototype.valueOf.call(value),
    () => Boolean.prototype.valueOf.call(value),
    () => BigInt.prototype.valueOf.call(value),
  ])
    try {
      valueOf()
      return true
    } catch {}
  return false
}

// Whether a replacer list entry is a boxed `String` or `Number`, which
// `JSON.stringify` accepts as a key.
function isBoxedKey(item: unknown): boolean {
  if (typeof item !== 'object' || item === null) return false
  for (const valueOf of [
    () => String.prototype.valueOf.call(item),
    () => Number.prototype.valueOf.call(item),
  ])
    try {
      valueOf()
      return true
    } catch {}
  return false
}
