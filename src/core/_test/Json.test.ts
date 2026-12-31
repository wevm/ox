import { Json } from 'ox'
import { describe, expect, test } from 'vitest'

test('exports', () => {
  expect(Object.keys(Json)).toMatchInlineSnapshot(`
    [
      "canonicalize",
      "parse",
      "stringify",
    ]
  `)
})

describe('Json.canonicalize', () => {
  test('default', () => {
    expect(Json.canonicalize({ b: 2, a: 1 })).toBe('{"a":1,"b":2}')
  })

  test('nested objects', () => {
    expect(Json.canonicalize({ z: [3, { y: 1, x: 2 }], a: 'hello' })).toBe(
      '{"a":"hello","z":[3,{"x":2,"y":1}]}',
    )
  })

  test('primitives', () => {
    expect(Json.canonicalize(null)).toBe('null')
    expect(Json.canonicalize(true)).toBe('true')
    expect(Json.canonicalize(false)).toBe('false')
    expect(Json.canonicalize('hello')).toBe('"hello"')
    expect(Json.canonicalize(42)).toBe('42')
  })

  test('number: -0 serializes as 0', () => {
    expect(Json.canonicalize(-0)).toBe('0')
  })

  test('number: trailing zeros removed', () => {
    expect(Json.canonicalize(4.5)).toBe('4.5')
  })

  test('number: NaN throws', () => {
    expect(() => Json.canonicalize(Number.NaN)).toThrow(
      'Cannot canonicalize non-finite number',
    )
  })

  test('number: Infinity throws', () => {
    expect(() => Json.canonicalize(Number.POSITIVE_INFINITY)).toThrow(
      'Cannot canonicalize non-finite number',
    )
  })

  test('bigint throws', () => {
    expect(() => Json.canonicalize(69n as any)).toThrow(
      'Cannot canonicalize bigint',
    )
  })

  test('undefined properties are omitted', () => {
    expect(Json.canonicalize({ a: 1, b: undefined, c: 3 })).toBe(
      '{"a":1,"c":3}',
    )
  })

  test('behavior: values without a JSON form, and `toJSON`', () => {
    // Keys are already sorted, so `JSON.stringify` writes the canonical form.
    const values = [
      [1, undefined, () => 1, Symbol('x')],
      { a: () => 1, b: Symbol('x'), c: 1 },
      new Date(0),
      { toJSON: () => ({ a: 1 }) },
      [{ a: new Date(0) }],
      // `toJSON` gets the key, the index in an array, or `''` at the root.
      { a: { toJSON: (key: string) => key } },
      [{ toJSON: (key: string) => key }],
      { toJSON: (key: string) => key },
    ]
    for (const value of values)
      expect(Json.canonicalize(value)).toBe(JSON.stringify(value))
  })

  test('rfc 8785: sorting', () => {
    // Test from RFC 8785 Section 3.2.3
    // Verifies that keys are sorted by UTF-16 code unit value
    const input = {
      '\u20ac': 'Euro Sign',
      '\r': 'Carriage Return',
      '\ufb33': 'Hebrew Letter Dalet With Dagesh',
      '1': 'One',
      '\ud83d\ude00': 'Emoji: Grinning Face',
      '\u0080': 'Control',
      '\u00f6': 'Latin Small Letter O With Diaeresis',
    }
    const result = Json.canonicalize(input)
    const keys = [...result.matchAll(/"([^"\\]|\\.)*"\s*:/g)].map((m) =>
      JSON.parse(m[0].slice(0, -1)),
    )
    expect(keys).toEqual([
      '\r',
      '1',
      '\u0080',
      '\u00f6',
      '\u20ac',
      '\ud83d\ude00',
      '\ufb33',
    ])
  })

  test('rfc 8785: primitives', () => {
    expect(
      Json.canonicalize({
        numbers: [333333333.3333333, 1e30, 4.5, 0.002, 1e-27],
        literals: [null, true, false],
      }),
    ).toBe(
      '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27]}',
    )
  })
})

describe('Json.parse', () => {
  test('default', () => {
    expect(
      Json.parse(
        '{"foo":"bar","baz":{"value1":"69#__bigint","value2":"14124912949129519293629939492394239492349523949321#__bigint","value3":420}}',
      ),
    ).toMatchInlineSnapshot(`
    {
      "baz": {
        "value1": 69n,
        "value2": 14124912949129519293629939492394239492349523949321n,
        "value3": 420,
      },
      "foo": "bar",
    }
  `)
  })

  test('args: replacer', () => {
    expect(
      Json.parse(
        '{"foo":"bar","baz":{"value1":"69#__bigint","value2":"14124912949129519293629939492394239492349523949321#__bigint","value3":420}}',
        (key, value) => {
          if (key === 'value1') return value * 2n
          return value
        },
      ),
    ).toMatchInlineSnapshot(`
    {
      "baz": {
        "value1": 69n,
        "value2": 14124912949129519293629939492394239492349523949321n,
        "value3": 420,
      },
      "foo": "bar",
    }
  `)
  })
})

describe('Json.parse behavior', () => {
  test('behavior: escaped bigint marker', () => {
    expect(Json.parse('{"a":"\\u0036\\u0039#__bigint"}')).toEqual({ a: 69n })
  })

  test('behavior: untrusted string that is not a bigint', () => {
    expect(Json.parse('{"a":"x#__bigint"}')).toEqual({ a: 'x#__bigint' })
  })

  test('behavior: marker text is read as `BigInt` reads it', () => {
    const texts = [
      '',
      ' 12 ',
      '\t-5\n',
      '+5',
      '0x1f',
      '0X1F',
      '0b101',
      '0o17',
      '-0x1',
      '+0b1',
      '0x',
      '1_000',
      '1e3',
      '1.5',
      '1n',
      '0o8',
      '-',
      'x',
    ]
    for (const text of texts) {
      const expected = (() => {
        try {
          return BigInt(text)
        } catch {
          return `${text}#__bigint`
        }
      })()
      expect(Json.parse(JSON.stringify([`${text}#__bigint`]))).toEqual([
        expected,
      ])
    }
  })
})

describe('Json.stringify', () => {
  test('default', () => {
    const value = {
      foo: 'bar',
      baz: {
        value1: 69n,
        value2: 14124912949129519293629939492394239492349523949321n,
        value3: 420,
      },
    }
    const string = Json.stringify(value)
    expect(string).toEqual(
      '{"foo":"bar","baz":{"value1":"69#__bigint","value2":"14124912949129519293629939492394239492349523949321#__bigint","value3":420}}',
    )
    expect(Json.parse(string)).toEqual(value)
  })

  test('args: replacer', () => {
    expect(
      Json.stringify(
        {
          foo: 'bar',
          baz: {
            value: 69n,
          },
        },
        (key, value) => {
          if (key === 'value') {
            return `${value}!`
          }
          return value
        },
      ),
    ).toEqual('{"foo":"bar","baz":{"value":"69!"}}')
  })

  test('args: replacer (array) matches JSON.stringify', () => {
    const cases: [unknown, (number | string)[]][] = [
      [{ a: 1, b: 2, c: 3 }, ['c', 'a']],
      [new Error('request failed'), ['message']],
      [JSON.parse('{"__proto__":1,"keep":2}'), ['__proto__', 'keep']],
      [
        Object.create({ inherited: 1 }, { own: { value: 2 } }),
        ['own', 'inherited'],
      ],
      [{ a: { a: 1, b: 2 }, b: [{ a: 3, b: 4 }] }, ['a', 'a', 'b']],
      [{ a: undefined, b: () => {}, c: null }, ['a', 'b', 'c', 'missing']],
      [
        { undefined: 1, a: 2 },
        (() => {
          // A hole is not a key.
          const keys: string[] = []
          keys[1] = 'a'
          return keys
        })(),
      ],
      [Object.freeze({ a: 1, b: 2 }), ['b']],
      [
        { a: 1, b: 2 },
        new Proxy(['a', 'b'], {
          get: (target, key) =>
            key === 'length' ? 1.5 : Reflect.get(target, key),
        }),
      ],
      [
        { public: 1, secret: 2, boxed: 3 },
        Object.assign(['public', Object('boxed')], {
          *[Symbol.iterator]() {
            yield 'secret'
          },
        }),
      ],
      [
        {
          n: Object.assign(Object(7), { [Symbol.toStringTag]: 'CustomNumber' }),
          b: Object.setPrototypeOf(Object(false), null),
          d: new Date(0),
        },
        ['n', 'b', 'd'],
      ],
    ]
    for (const [value, replacer] of cases)
      expect(Json.stringify(value, replacer)).toBe(
        JSON.stringify(value, replacer),
      )
  })

  test.runIf('isRawJSON' in JSON)(
    'args: replacer (array) keeps raw JSON',
    () => {
      const rawJSON = (
        JSON as unknown as { rawJSON: (text: string) => unknown }
      ).rawJSON
      const value = { payload: rawJSON('12345678901234567890'), other: 1 }
      expect(Json.stringify(value, ['payload'])).toMatchInlineSnapshot(
        `"{"payload":12345678901234567890}"`,
      )
    },
  )

  test('args: replacer (array) rejects boxed bigints', () => {
    expect(() => Json.stringify({ n: Object(7n) }, ['n'])).toThrow(TypeError)
  })

  test('args: replacer (array) reads a shared object again', () => {
    let count = 0
    const shared = {
      get value() {
        return ++count
      },
    }
    expect(Json.stringify([shared, shared], ['value'])).toMatchInlineSnapshot(
      `"[{"value":1},{"value":2}]"`,
    )
  })

  test('args: replacer (array) detects cycles', () => {
    const value: Record<string, unknown> = { a: 1 }
    value.self = value
    expect(() => Json.stringify(value, ['self'])).toThrow(TypeError)
  })

  test('args: replacer (array) skips excluded values', () => {
    const value = {
      keep: 1,
      omitted: {
        toJSON() {
          throw new Error('unexpected')
        },
      },
      get hidden(): never {
        throw new Error('unexpected')
      },
    }
    expect(Json.stringify(value, ['keep'])).toMatchInlineSnapshot(
      `"{"keep":1}"`,
    )
    expect(
      Json.stringify({ n: Object(1), s: Object('a'), b: Object(true), x: 1 }, [
        'n',
        's',
        'b',
      ]),
    ).toMatchInlineSnapshot(`"{"n":1,"s":"a","b":true}"`)
  })

  test('args: replacer (array)', () => {
    expect(
      Json.stringify(
        {
          foo: 'bar',
          baz: { value: 69n, secret: 'should-be-omitted' },
          extra: 123,
        },
        ['foo', 'baz', 'value'],
      ),
    ).toMatchInlineSnapshot(`"{"foo":"bar","baz":{"value":"69#__bigint"}}"`)
    expect(
      Json.stringify(
        [
          { a: 1n, b: 2 },
          { a: 3, c: 4 },
        ],
        ['a'],
      ),
    ).toMatchInlineSnapshot(`"[{"a":"1#__bigint"},{"a":3}]"`)
    expect(
      Json.stringify({ 1: 'one', 2: 'two', 3: 'three' }, [1, 3]),
    ).toMatchInlineSnapshot(`"{"1":"one","3":"three"}"`)
    expect(
      Json.stringify({ '': 'secret', safe: { '': 'secret', a: 1 } }, [
        'safe',
        'a',
      ]),
    ).toMatchInlineSnapshot(`"{"safe":{"a":1}}"`)
    expect(Json.stringify({ a: 1, b: 2 }, ['a'], 2)).toMatchInlineSnapshot(`
      "{
        "a": 1
      }"
    `)
  })

  test('args: replacer reads the holder as `this`', () => {
    expect(
      Json.stringify(
        { at: new Date(0), id: 1 },
        function (this: Record<string, unknown>, key, value) {
          // `value` is the result of `toJSON`, `this[key]` is the original.
          return this[key] instanceof Date ? 'date' : value
        },
      ),
    ).toMatchInlineSnapshot(`"{"at":"date","id":1}"`)
  })

  test('args: space', () => {
    expect(
      Json.stringify(
        {
          foo: 'bar',
          baz: {
            value: 69n,
          },
        },
        null,
        2,
      ),
    ).toMatchInlineSnapshot(`
    "{
      "foo": "bar",
      "baz": {
        "value": "69#__bigint"
      }
    }"
  `)
  })
})
