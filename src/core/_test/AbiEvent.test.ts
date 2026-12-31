import { Abi, AbiEvent, AbiItem, AbiParameters, Hash, Hex } from 'ox'
import { describe, expect, test } from 'vitest'
import { wagmiContractConfig } from '../../../test/constants/abis.js'
import { address } from '../../../test/constants/addresses.js'
import { anvilMainnet } from '../../../test/prool.js'

describe('assertArgs', () => {
  test('behavior: integer number and bigint arguments', () => {
    const abiEvent = AbiEvent.from(
      'event Deposit(uint8 indexed tier, uint256 amount)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: AbiParameters.encode(AbiParameters.from('uint256'), [5n]),
      topics: [
        AbiEvent.getSelector(abiEvent),
        AbiParameters.encode(AbiParameters.from('uint8'), [1]),
      ],
    })

    AbiEvent.assertArgs(abiEvent, args, { amount: 5, tier: 1n } as never)
    AbiEvent.assertArgs(abiEvent, args, { amount: [4, 5], tier: [1n] } as never)
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, { tier: 2n } as never),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Deposit(uint8 indexed tier, uint256 amount)
      Expected Arguments: 
        tier:    1
        amount:  5
      Given Arguments: 
        tier:  2]
    `)
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, { amount: 5.5 } as never),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Deposit(uint8 indexed tier, uint256 amount)
      Expected Arguments: 
        tier:    1
        amount:  5
      Given Arguments: 
        amount:  5.5]
    `)
  })

  test('behavior: non-indexed `string` and `bytes`', () => {
    const abiEvent = AbiEvent.from(
      'event Message(string indexed topic, string text, bytes data, bytes32 key)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: AbiParameters.encode(AbiParameters.from('string, bytes, bytes32'), [
        'hello',
        '0xabcd',
        `0x${'ab'.repeat(32)}`,
      ]),
      topics: [
        AbiEvent.getSelector(abiEvent),
        Hash.keccak256(Hex.fromString('greeting')),
      ],
    })

    AbiEvent.assertArgs(abiEvent, args, {
      data: '0xABCD',
      key: `0x${'AB'.repeat(32)}`,
      text: 'hello',
      topic: 'greeting',
    })
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, { text: 'goodbye' }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Message(string indexed topic, string text, bytes data, bytes32 key)
      Expected Arguments: 
        topic:  0xb6b19d010a6e0901db334da92e3eed820e0244fba35be613232ddf8d2ee39391
        text:   hello
        data:   0xabcd
        key:    0xabababababababababababababababababababababababababababababababab
      Given Arguments: 
        text:  goodbye]
    `)
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, { data: '0xab' }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Message(string indexed topic, string text, bytes data, bytes32 key)
      Expected Arguments: 
        topic:  0xb6b19d010a6e0901db334da92e3eed820e0244fba35be613232ddf8d2ee39391
        text:   hello
        data:   0xabcd
        key:    0xabababababababababababababababababababababababababababababababab
      Given Arguments: 
        data:  0xab]
    `)
  })

  test('default', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    AbiEvent.assertArgs(abiEvent, args, {
      from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      to: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      value: 1n,
    })
  })

  test('default', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed, address indexed, uint256)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    AbiEvent.assertArgs(abiEvent, args, [
      '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      1n,
    ])
  })

  test('error: args mismatch, named', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      ],
    })

    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, {
        from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
        to: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        value: 1n,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

    Event: event Transfer(address indexed from, address indexed to, uint256 value)
    Expected Arguments: 
      from:   0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      to:     0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad
      value:  1
    Given Arguments: 
      from:   0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad
      to:     0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      value:  1]
  `)
  })

  test('error: args mismatch, unnamed', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed, address indexed, uint256)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, [
        '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

    Event: event Transfer(address indexed, address indexed, uint256)
    Expected Arguments: 
      0:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      1:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      2:  1
    Given Arguments: 
      0:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad]
  `)
  })

  test('behavior: named + unnamed inputs', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed, uint256)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        AbiEvent.getSelector(abiEvent),
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      ],
    })
    AbiEvent.assertArgs(abiEvent, args, {
      1: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      2: 1n,
      from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
    })
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, {
        1: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Transfer(address indexed from, address indexed, uint256)
      Expected Arguments: 
        1:     0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad
        2:     1
        from:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      Given Arguments: 
        1:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac]
    `)
  })

  test('error: args mismatch, positional and keyed', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        AbiEvent.getSelector(abiEvent),
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      ],
    })
    expect(() =>
      // @ts-expect-error
      AbiEvent.assertArgs(abiEvent, args, [
        '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Transfer(address indexed from, address indexed to, uint256 value)
      Expected Arguments: 
        from:   0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
        to:     0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad
        value:  1
      Given Arguments: 
        0:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac]
    `)
    expect(() =>
      AbiEvent.assertArgs(
        abiEvent,
        [
          '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
          '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
          1n,
        ],
        { from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac' },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

      Event: event Transfer(address indexed from, address indexed to, uint256 value)
      Expected Arguments: 
        0:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
        1:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad
        2:  1
      Given Arguments: 
        from:  0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac]
    `)
  })

  test('behavior: filter without values', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const args = [
      '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
      1n,
    ]
    AbiEvent.assertArgs(abiEvent, args, {})
    AbiEvent.assertArgs(abiEvent, args, { from: undefined, to: null })
  })

  test('error: args mismatch, string', () => {
    const abiEvent = AbiEvent.from('event Transfer(string indexed a)')
    const args = AbiEvent.decode(abiEvent, {
      topics: [
        '0x7cebee4ee226a36ff8751d9d69bb8265f5138c825f8c25d7ebdd60d972ffe5be',
        '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
      ],
    })
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, {
        a: '0xdeadbeef',
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

    Event: event Transfer(string indexed a)
    Expected Arguments: 
      a:  0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8
    Given Arguments: 
      a:  0xdeadbeef]
  `)
  })

  test('error: input not found, named', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(() =>
      AbiEvent.assertArgs(abiEvent, args, {
        // @ts-expect-error
        a: 'b',
        from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad',
        to: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        value: 1n,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.InputNotFoundError: Parameter "a" not found on \`event Transfer(address indexed from, address indexed to, uint256 value)\`.]`,
    )
  })

  test('error: input not found, unnamed', () => {
    const abiEvent = AbiEvent.from(
      'event Transfer(address indexed, address indexed, uint256)',
    )
    const args = AbiEvent.decode(abiEvent, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(() =>
      // @ts-expect-error
      AbiEvent.assertArgs(abiEvent, args, [
        '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        1n,
        1n,
      ]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.InputNotFoundError: Parameter "3" not found on \`event Transfer(address indexed, address indexed, uint256)\`.]`,
    )
  })

  test('error: provided args, but no actual event args', () => {
    const abiEvent = AbiEvent.from('event Transfer()')
    const args = AbiEvent.decode(abiEvent, {
      topics: [
        '0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0',
      ],
    })
    expect(() =>
      // @ts-expect-error
      AbiEvent.assertArgs(abiEvent, args, {
        from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678az',
        to: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        value: 1n,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEvent.ArgsMismatchError: Given arguments do not match the expected arguments.

    Event: event Transfer()
    Expected Arguments: None
    Given Arguments: 
      from:   0xa5cc3c03994db5b0d9a5eedd10cabab0813678az
      to:     0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac
      value:  1]
  `)
  })
  test('behavior: indexed `string` and `bytes` against uppercase topics', () => {
    const event = AbiEvent.from(
      'event E(string indexed name, bytes indexed data)',
    )
    const upper = (hex: Hex.Hex) => `0x${hex.slice(2).toUpperCase()}` as const
    const args = AbiEvent.decode(event, {
      data: '0x',
      topics: [
        AbiEvent.getSelector(event),
        upper(Hash.keccak256(Hex.fromString('gm'))),
        upper(Hash.keccak256('0x1234')),
      ],
    })
    const matches = (matchArgs: Record<string, unknown>) => {
      try {
        AbiEvent.assertArgs(event, args, matchArgs as never)
        return true
      } catch {
        return false
      }
    }
    expect([
      matches({ name: 'gm' }),
      matches({ data: '0x1234' }),
      matches({ name: 'gn' }),
    ]).toMatchInlineSnapshot(`
      [
        true,
        true,
        false,
      ]
    `)
  })

  test('behavior: `tuple` and array arguments', () => {
    // The topics below were emitted by a solc 0.8.24 contract (wevm/viem#5834),
    // so they check Solidity's own in-place encoding of indexed values.
    const abi = Abi.from([
      'event WithTuple((uint256 x, uint256 y) indexed p, uint256 n)',
      'event WithFixedArray(uint256[3] indexed a, uint256 n)',
      'event WithDynArray(uint256[] indexed a, uint256 n)',
      'event WithStringArray(string[2] indexed a, uint256 n)',
      'event WithNested((string name, uint256[] values) indexed v, uint256 n)',
      'event WithData((uint256 x, uint256 y) p, uint256[] a)',
    ])
    const logs = {
      WithData: {
        data: AbiParameters.encode(
          AbiParameters.from(['(uint256 x, uint256 y) p', 'uint256[] a']),
          [{ x: 1n, y: 2n }, [3n, 4n]],
        ),
        topics: [AbiEvent.getSelector(abi[5])],
      },
      WithDynArray: {
        data: '0x0000000000000000000000000000000000000000000000000000000000000005',
        topics: [
          '0xb5f9247b5d0b615289edf1d86f205cea32575169af6d66ce43a62f5c6dffdb51',
          '0x24cd397636bedc6cf9b490d0edd57c769c19b367fb7d5c2344ae1ddc7d21c144',
        ],
      },
      WithFixedArray: {
        data: '0x0000000000000000000000000000000000000000000000000000000000000004',
        topics: [
          '0xf5f5d9ab41f4d51c805a2f491ea7255c192aa415bf245c84d58f9c354aff40b9',
          '0x6e0c627900b24bd432fe7b1f713f1b0744091a646a9fe4a65a18dfed21f2949c',
        ],
      },
      WithNested: {
        data: '0x0000000000000000000000000000000000000000000000000000000000000007',
        topics: [
          '0x574ccd50b68990052f543fd5a7541602e199365b8c52dcbca85f264c3b18779c',
          '0x14ab30742d986d60c0441aa53466741fcf9cdce0a1f8c4d30ff12b171d10dec3',
        ],
      },
      WithStringArray: {
        data: '0x0000000000000000000000000000000000000000000000000000000000000006',
        topics: [
          '0x64480121b2ebeb7eb5266bb9720ad282ffd7a247cf1a69f9831bd2669512c3f5',
          '0xec503acd2f5b8395d778ead6068e4dff0b21beb8f55fc559e660857d57f0c112',
        ],
      },
      WithTuple: {
        data: '0x0000000000000000000000000000000000000000000000000000000000000003',
        topics: [
          '0x332c8ece5564b4edc78944e662abca592063cfa2fcd22a710c3799420a244ab6',
          '0xE90B7BCEB6E7DF5418FB78D8EE546E97C83A08BBCCC01A0644D599CCD2A7C2E0',
        ],
      },
    } as const
    const matches = (
      name: keyof typeof logs,
      matchArgs: Record<string, unknown>,
    ) => {
      const event = AbiEvent.fromAbi(abi, name)
      try {
        AbiEvent.assertArgs(
          event,
          AbiEvent.decode(event, logs[name]),
          matchArgs as never,
        )
        return true
      } catch {
        return false
      }
    }

    expect({
      dynArray: matches('WithDynArray', { a: [7n, 8n] }),
      dynArrayAlternatives: matches('WithDynArray', { a: [[7n], [7n, 8n]] }),
      dynArrayMismatch: matches('WithDynArray', { a: [7n] }),
      fixedArray: matches('WithFixedArray', { a: [1n, 2n, 3n] }),
      fixedArrayMismatch: matches('WithFixedArray', { a: [1n, 2n, 4n] }),
      nested: matches('WithNested', { v: { name: 'gm', values: [1n, 2n] } }),
      nestedMismatch: matches('WithNested', {
        v: { name: 'gm', values: [1n, 3n] },
      }),
      nonIndexed: matches('WithData', { a: [3n, 4n], p: { x: 1n, y: 2n } }),
      nonIndexedMismatch: matches('WithData', { p: { x: 1n, y: 3n } }),
      stringArray: matches('WithStringArray', { a: ['alpha', 'beta'] }),
      stringArrayMismatch: matches('WithStringArray', {
        a: ['alpha', 'gamma'],
      }),
      tuple: matches('WithTuple', { p: { x: 1n, y: 2n } }),
      tupleAlternatives: matches('WithTuple', {
        p: [
          { x: 9n, y: 9n },
          { x: 1n, y: 2n },
        ],
      }),
      tupleHash: matches('WithTuple', {
        p: '0xe90b7bceb6e7df5418fb78d8ee546e97c83a08bbccc01a0644d599ccd2a7c2e0',
      }),
      tupleMismatch: matches('WithTuple', { p: { x: 1n, y: 3n } }),
    }).toMatchInlineSnapshot(`
      {
        "dynArray": true,
        "dynArrayAlternatives": true,
        "dynArrayMismatch": false,
        "fixedArray": true,
        "fixedArrayMismatch": false,
        "nested": true,
        "nestedMismatch": false,
        "nonIndexed": true,
        "nonIndexedMismatch": false,
        "stringArray": true,
        "stringArrayMismatch": false,
        "tuple": true,
        "tupleAlternatives": true,
        "tupleHash": true,
        "tupleMismatch": false,
      }
    `)
  })
})

describe('decode', () => {
  test('behavior: anonymous event', () => {
    const abiEvent = AbiEvent.from({
      anonymous: true,
      inputs: [
        { indexed: false, name: 'note', type: 'string' },
        { indexed: true, name: 'from', type: 'address' },
        { indexed: true, name: 'id', type: 'uint256' },
      ],
      name: 'Message',
      type: 'event',
    })
    const log = {
      data: AbiParameters.encode([{ type: 'string' }], ['hello']),
      topics: [
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x0000000000000000000000000000000000000000000000000000000000000001',
      ],
    } as const

    expect(AbiEvent.decode(abiEvent, log)).toMatchInlineSnapshot(`
      {
        "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "id": 1n,
        "note": "hello",
      }
    `)
  })

  test('behavior: anonymous event without indexed inputs', () => {
    const abiEvent = AbiEvent.from({
      anonymous: true,
      inputs: [{ indexed: false, name: 'note', type: 'string' }],
      name: 'Note',
      type: 'event',
    })

    expect(
      AbiEvent.decode(abiEvent, {
        data: AbiParameters.encode([{ type: 'string' }], ['hello']),
        topics: [],
      }),
    ).toMatchInlineSnapshot(`
      {
        "note": "hello",
      }
    `)
  })

  test('error: anonymous event with a missing topic', () => {
    const abiEvent = AbiEvent.from({
      anonymous: true,
      inputs: [
        { indexed: false, name: 'note', type: 'string' },
        { indexed: true, name: 'from', type: 'address' },
        { indexed: true, name: 'id', type: 'uint256' },
      ],
      name: 'Message',
      type: 'event',
    })

    expect(() =>
      AbiEvent.decode(abiEvent, {
        data: AbiParameters.encode([{ type: 'string' }], ['hello']),
        topics: [
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.TopicsMismatchError: Expected a topic for indexed event parameter "id" for "event Message(string note, address indexed from, uint256 indexed id)".]`,
    )
  })

  test('behavior: named', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    const decoded = AbiEvent.decode(transfer, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(decoded).toMatchInlineSnapshot(`
    {
      "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "value": 1n,
    }
  `)
  })

  test('behavior: unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed, address indexed, uint256)',
    )
    const decoded = AbiEvent.decode(transfer, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(decoded).toMatchInlineSnapshot(`
    [
      "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      1n,
    ]
  `)
  })

  test('behavior: named + unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256)',
    )
    const decoded = AbiEvent.decode(transfer, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(decoded).toMatchInlineSnapshot(`
    {
      "2": 1n,
      "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
    }
  `)
  })

  test('behavior: named + unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed, uint256 value)',
    )
    const decoded = AbiEvent.decode(transfer, {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(decoded).toMatchInlineSnapshot(`
    {
      "1": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "value": 1n,
    }
  `)
  })

  test('behavior: named + unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed, uint256 value, uint256)',
    )
    const decoded = AbiEvent.decode(transfer, {
      data: '0x00000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0x9ed053bb818ff08b8353cd46f78db1f0799f31c9e4458fdb425c10eccd2efc44',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    })
    expect(decoded).toMatchInlineSnapshot(`
    {
      "1": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "3": 1n,
      "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      "value": 1n,
    }
  `)
  })

  test('behavior: string inputs', () => {
    const transfer = AbiEvent.from('event Transfer(string indexed a)')

    const decoded = AbiEvent.decode(transfer, {
      topics: [
        '0x7cebee4ee226a36ff8751d9d69bb8265f5138c825f8c25d7ebdd60d972ffe5be',
        '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
      ],
    })

    expect(decoded).toMatchInlineSnapshot(`
    {
      "a": "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
    }
  `)
  })

  test('error: topics mismatch, named', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address to, uint256 indexed value)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.TopicsMismatchError: Expected a topic for indexed event parameter "value" for "event Transfer(address indexed from, address to, uint256 indexed value)".]`,
    )
  })

  test('error: topic is not 32 bytes', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 indexed value)',
    )
    const topics = [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
    ] as const

    expect(AbiEvent.decode(transfer, { topics })).toMatchInlineSnapshot(`
      {
        "from": "0xd8da6bf26964af9d7eed9e03e53415d37aa96045",
        "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "value": 1000000000000000000n,
      }
    `)
    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [topics[0], topics[1], `${topics[2]}00`, topics[3]],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.TopicSizeMismatchError: Topic for indexed event parameter "to" of "event Transfer(address indexed from, address indexed to, uint256 indexed value)" must be 32 bytes.

      Topic: 0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600 (33 bytes)]
    `)
    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [topics[0], topics[1], topics[2], '0x01'],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.TopicSizeMismatchError: Topic for indexed event parameter "value" of "event Transfer(address indexed from, address indexed to, uint256 indexed value)" must be 32 bytes.

      Topic: 0x01 (1 bytes)]
    `)
  })

  test('error: topics mismatch, unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed, address, uint256 indexed)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.TopicsMismatchError: Expected a topic for indexed event parameter for "event Transfer(address indexed, address, uint256 indexed)".]`,
    )
  })

  test('error: data mismatch', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address to, uint256 value)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        data: '0x0000000000000000000000000000000000000000000000000000000023c34600',
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
          '0x00000000000000000000000070e8a65d014918798ba424110d5df658cde1cc58',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
    [AbiEvent.DataMismatchError: Data size of 32 bytes is too small for non-indexed event parameters.

    Non-indexed Parameters: (address to, uint256 value)
    Data:   0x0000000000000000000000000000000000000000000000000000000023c34600 (32 bytes)]
  `,
    )
  })

  test('error: data mismatch', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address to, uint256 value)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
          '0x00000000000000000000000070e8a65d014918798ba424110d5df658cde1cc58',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
    [AbiEvent.DataMismatchError: Data size of 0 bytes is too small for non-indexed event parameters.

    Non-indexed Parameters: (address to, uint256 value)
    Data:   0x (0 bytes)]
  `,
    )
  })

  test('error: invalid data size', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        data: '0x01',
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
          '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
    [AbiEvent.DataMismatchError: Data size of 1 bytes is too small for non-indexed event parameters.

    Non-indexed Parameters: (uint256 value)
    Data:   0x01 (1 bytes)]
  `,
    )
  })

  test('error: invalid boolean', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, bool sender)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        data: '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        topics: [
          '0x3da3cd3cf420c78f8981e7afeefa0eab1f0de0eb56e78ad9ba918ed01c0b402f',
          '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
          '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
    [Bytes.InvalidBytesBooleanError: Bytes value \`221,242,82,173,27,226,200,155,105,194,176,104,252,55,141,170,149,43,167,241,99,196,161,22,40,245,90,77,245,35,179,239\` is not a valid boolean.

    The bytes array must contain a single byte of either a \`0\` or \`1\` value.]
  `,
    )
  })

  test('error: event selector topic mismatch', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, bool sender)',
    )

    expect(() =>
      AbiEvent.decode(transfer, {
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
          '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
    [AbiEvent.SelectorTopicMismatchError: topics[0]="0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef" does not match the expected topics[0]="0x3da3cd3cf420c78f8981e7afeefa0eab1f0de0eb56e78ad9ba918ed01c0b402f".

    Event: event Transfer(address indexed from, address indexed to, bool sender)
    Selector: 0x3da3cd3cf420c78f8981e7afeefa0eab1f0de0eb56e78ad9ba918ed01c0b402f]
  `,
    )
  })

  test('behavior: overload with abi', () => {
    const abi = Abi.from([
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    ])
    const log = {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    } as const

    // Test both overload patterns
    const abiEvent = AbiEvent.fromAbi(abi, 'Transfer')
    const decoded1 = AbiEvent.decode(abiEvent, log)
    const decoded2 = AbiEvent.decode(abi, 'Transfer', log)

    expect(decoded1).toEqual(decoded2)
    expect(decoded2).toMatchInlineSnapshot(`
      {
        "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "value": 1n,
      }
    `)
  })

  test('behavior: overload with hex selector', () => {
    const abi = Abi.from([
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    ])
    const log = {
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    } as const

    // Test with hex selector
    const decoded = AbiEvent.decode(
      abi,
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      log,
    )

    expect(decoded).toMatchInlineSnapshot(`
      {
        "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "value": 1n,
      }
    `)
  })

  test('behavior: with overloads, zero-input and named', () => {
    const abi = Abi.from(['event Foo()', 'event Foo(address indexed who)'])
    const log = {
      topics: [
        AbiEvent.getSelector('event Foo(address indexed who)'),
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    } as const

    expect(AbiEvent.decode(abi, 'Foo', log)).toMatchInlineSnapshot(`
      {
        "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      }
    `)
    expect(
      AbiEvent.decode(AbiEvent.fromAbi(abi, 'Foo'), log),
    ).toMatchInlineSnapshot(`
        {
          "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        }
      `)
    expect(
      AbiEvent.decode(abi, 'Foo', {
        topics: [AbiEvent.getSelector('event Foo()')],
      }),
    ).toMatchInlineSnapshot(`undefined`)
  })

  test('behavior: with overloads, anonymous and named', () => {
    const abi = Abi.from([
      { anonymous: true, inputs: [], name: 'Foo', type: 'event' },
      {
        inputs: [{ indexed: true, name: 'who', type: 'address' }],
        name: 'Foo',
        type: 'event',
      },
    ])
    const log = {
      topics: [
        AbiEvent.getSelector('event Foo(address indexed who)'),
        '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      ],
    } as const

    expect(AbiEvent.decode(abi, 'Foo', log)).toMatchInlineSnapshot(`
      {
        "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      }
    `)
    expect(
      AbiEvent.decode(AbiEvent.fromAbi(abi, 'Foo'), log),
    ).toMatchInlineSnapshot(`
        {
          "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        }
      `)
    // Without a selector match, the log decodes with the event picked by name.
    expect(AbiEvent.decode(abi, 'Foo', { topics: [] })).toMatchInlineSnapshot(
      `undefined`,
    )
  })

  test('behavior: with overloads, two named', () => {
    const abi = Abi.from([
      'event Deposit(address indexed who, uint256 amount)',
      'event Deposit(address indexed who, uint256 amount, bytes32 indexed ref)',
    ])
    const [deposit, depositWithRef] = abi

    expect(
      AbiEvent.decode(abi, 'Deposit', {
        data: '0x0000000000000000000000000000000000000000000000000000000000000005',
        topics: [
          AbiEvent.getSelector(depositWithRef),
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
          '0x1111111111111111111111111111111111111111111111111111111111111111',
        ],
      }),
    ).toMatchInlineSnapshot(`
      {
        "amount": 5n,
        "ref": "0x1111111111111111111111111111111111111111111111111111111111111111",
        "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      }
    `)
    expect(
      AbiEvent.decode(abi, 'Deposit', {
        data: '0x0000000000000000000000000000000000000000000000000000000000000005',
        topics: [
          AbiEvent.getSelector(deposit),
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        ],
      }),
    ).toMatchInlineSnapshot(`
      {
        "amount": 5n,
        "who": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
      }
    `)
  })

  test('behavior: with overloads sharing a selector', () => {
    // Indexed inputs are not part of a selector: ERC-20 and ERC-721 `Transfer`
    // share one, so only the log tells them apart.
    const abi = Abi.from([
      'event Transfer(address indexed from, address indexed to, uint256 value)',
      'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
    ])
    const topics = [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ad',
    ] as const

    expect([
      AbiEvent.decode(abi, 'Transfer', {
        data: '0x0000000000000000000000000000000000000000000000000000000000000005',
        topics,
      }),
      AbiEvent.decode(abi, 'Transfer', {
        data: '0x',
        topics: [
          ...topics,
          '0x0000000000000000000000000000000000000000000000000000000000000007',
        ],
      }),
    ]).toMatchInlineSnapshot(`
      [
        {
          "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad",
          "value": 5n,
        },
        {
          "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad",
          "tokenId": 7n,
        },
      ]
    `)
  })

  test('behavior: uppercase selector topic', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )
    expect(
      AbiEvent.decode(transfer, {
        data: '0x0000000000000000000000000000000000000000000000000000000000000001',
        topics: [
          '0xDDF252AD1BE2C89B69C2B068FC378DAA952BA7F163C4A11628F55A4DF523B3EF',
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ad',
        ],
      }),
    ).toMatchInlineSnapshot(`
      {
        "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "to": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ad",
        "value": 1n,
      }
    `)
  })

  test('error: with overloads, selector topic matches no overload', () => {
    const abi = Abi.from([
      'event Deposit(address indexed who, uint256 amount)',
      'event Deposit(address indexed who, uint256 amount, bytes32 indexed ref)',
    ])

    expect(() =>
      AbiEvent.decode(abi, 'Deposit', {
        data: '0x0000000000000000000000000000000000000000000000000000000000000005',
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEvent.SelectorTopicMismatchError: topics[0]="0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef" does not match the expected topics[0]="0xe1fffcc4923d04b559f4d29a8bfc6cda04eb5b0d3c460751c2402c5c5cc9109c".

      Event: event Deposit(address indexed who, uint256 amount)
      Selector: 0xe1fffcc4923d04b559f4d29a8bfc6cda04eb5b0d3c460751c2402c5c5cc9109c]
    `)
  })
})

describe('encode', () => {
  test('behavior: anonymous event', () => {
    const abiEvent = AbiEvent.from({
      anonymous: true,
      inputs: [
        { indexed: false, name: 'note', type: 'string' },
        { indexed: true, name: 'from', type: 'address' },
        { indexed: true, name: 'id', type: 'uint256' },
      ],
      name: 'Message',
      type: 'event',
    })

    expect(
      AbiEvent.encode(abiEvent, {
        from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
        id: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "topics": [
          "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          "0x0000000000000000000000000000000000000000000000000000000000000001",
        ],
      }
    `)
    expect(AbiEvent.encode(abiEvent)).toMatchInlineSnapshot(`
      {
        "topics": [],
      }
    `)
  })

  test('behavior: anonymous event round-trips through decode', () => {
    const abiEvent = AbiEvent.from({
      anonymous: true,
      inputs: [
        { indexed: false, name: 'note', type: 'string' },
        { indexed: true, name: 'from', type: 'address' },
        { indexed: true, name: 'id', type: 'uint256' },
      ],
      name: 'Message',
      type: 'event',
    })
    const { topics } = AbiEvent.encode(abiEvent, {
      from: '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      id: 1n,
    })

    expect(
      AbiEvent.decode(abiEvent, {
        data: AbiParameters.encode([{ type: 'string' }], ['hello']),
        topics: topics as readonly Hex.Hex[],
      }),
    ).toMatchInlineSnapshot(`
      {
        "from": "0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "id": 1n,
        "note": "hello",
      }
    `)
  })

  test('default', () => {
    const transfer = AbiEvent.from('event Transfer()')
    expect(AbiEvent.encode(transfer)).toMatchInlineSnapshot(`
    {
      "topics": [
        "0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0",
      ],
    }
  `)
  })

  test('behavior: no hash', () => {
    const transfer = AbiEvent.from('event Transfer()')
    expect(
      AbiEvent.encode({ ...transfer, hash: undefined }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0",
      ],
    }
  `)
  })

  test('behavior: multiple inputs, no args', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed a, address indexed b, uint256 c)',
    )
    expect(AbiEvent.encode(transfer)).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
      ],
    }
  `)
  })

  test('behavior: multiple inputs, with args, named', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed a, address indexed b, uint256 c)',
    )

    expect(
      AbiEvent.encode(transfer, {
        a: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        null,
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        b: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        null,
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: '0x0000000000000000000000000000000000000000',
        b: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: null,
        b: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        null,
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: ['0x0000000000000000000000000000000000000000', address.vitalik],
        b: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        [
          "0x0000000000000000000000000000000000000000000000000000000000000000",
          "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
        ],
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)
  })

  test('behavior: multiple inputs, with args, unnamed', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed, address indexed, uint256 )',
    )

    expect(
      AbiEvent.encode(transfer, ['0x0000000000000000000000000000000000000000']),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        null,
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, [
        null,
        '0x0000000000000000000000000000000000000000',
      ]),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        null,
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, [
        '0x0000000000000000000000000000000000000000',
        '0x0000000000000000000000000000000000000000',
      ]),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, [
        ['0x0000000000000000000000000000000000000000', address.vitalik],
        '0x0000000000000000000000000000000000000000',
      ]),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        [
          "0x0000000000000000000000000000000000000000000000000000000000000000",
          "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
        ],
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)
  })

  test('behavior: multiple inputs, with args, partially named', () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed a, address indexed, uint256 c)',
    )

    expect(
      AbiEvent.encode(transfer, {
        a: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        null,
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        1: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        null,
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: '0x0000000000000000000000000000000000000000',
        1: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: null,
        1: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        null,
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)

    expect(
      AbiEvent.encode(transfer, {
        a: ['0x0000000000000000000000000000000000000000', address.vitalik],
        1: '0x0000000000000000000000000000000000000000',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        [
          "0x0000000000000000000000000000000000000000000000000000000000000000",
          "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
        ],
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ],
    }
  `)
  })

  test('behavior: string inputs', () => {
    const transfer = AbiEvent.from('event Transfer(string indexed a, string b)')

    expect(
      AbiEvent.encode(transfer, {
        a: 'hello',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0x89525573e05dbc5f7f7f72e98f8145459e8b183e54c819fa7029f09a04115d89",
        "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
      ],
    }
  `)
  })

  test('behavior: leading non-indexed inputs', () => {
    const transfer = AbiEvent.from(
      'event Transfer(uint256 a, string indexed b)',
    )

    expect(
      AbiEvent.encode(transfer, {
        b: 'hello',
      }),
    ).toMatchInlineSnapshot(`
    {
      "topics": [
        "0x9060fea662832699cca863409e283b48eb088414dc780c4d43afe69caefee4b5",
        "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
      ],
    }
  `)
  })

  test('behavior: network', async () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 indexed value)',
    )

    const { topics } = AbiEvent.encode(transfer)

    const logs = await anvilMainnet.request({
      method: 'eth_getLogs',
      params: [
        {
          address: '0xfba3912ca04dd458c843e2ee08967fc04f3579c2',
          fromBlock: Hex.fromNumber(19760235n),
          toBlock: Hex.fromNumber(19760240n),
          topics,
        },
      ],
    })

    expect(AbiEvent.decode(transfer, logs[0]!)).toMatchInlineSnapshot(`
    {
      "from": "0x0000000000000000000000000000000000000000",
      "to": "0x0c04d9e9278ec5e4d424476d3ebec70cb5d648d1",
      "value": 603n,
    }
  `)
  })

  test('error: tuple input', () => {
    const transfer = AbiEvent.from(
      'event Transfer((string) indexed a, string b)',
    )

    expect(() =>
      AbiEvent.encode(transfer, {
        a: ['hello'],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.FilterTypeNotSupportedError: Filter type "tuple" is not supported.]`,
    )
  })

  test('error: array input', () => {
    const transfer = AbiEvent.from(
      'event Transfer(uint256[] indexed a, string b)',
    )

    expect(() =>
      AbiEvent.encode(transfer, {
        a: [1n],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiEvent.FilterTypeNotSupportedError: Filter type "uint256[]" is not supported.]`,
    )
  })

  test('behavior: narrow indexed args at their type bounds', () => {
    const event = AbiEvent.from(
      'event Foo(int8 indexed a, uint8 indexed b, bytes4 indexed c)',
    )
    expect(
      AbiEvent.encode(event, { a: -128, b: 255, c: '0x01020304' }),
    ).toMatchInlineSnapshot(`
        {
          "topics": [
            "0xd6e31c53a9a68addf818ebcdb6a5b6f8a18be2d94c1c57fb0f1d4c8014bbbe8c",
            "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80",
            "0x00000000000000000000000000000000000000000000000000000000000000ff",
            "0x0102030400000000000000000000000000000000000000000000000000000000",
          ],
        }
      `)
    expect(AbiEvent.encode(event, { a: 127, b: 0 })).toMatchInlineSnapshot(`
      {
        "topics": [
          "0xd6e31c53a9a68addf818ebcdb6a5b6f8a18be2d94c1c57fb0f1d4c8014bbbe8c",
          "0x000000000000000000000000000000000000000000000000000000000000007f",
          "0x0000000000000000000000000000000000000000000000000000000000000000",
          null,
        ],
      }
    `)
  })

  test('error: indexed integer out of range', () => {
    const event = AbiEvent.from('event Foo(int8 indexed a, uint8 indexed b)')
    expect(() =>
      AbiEvent.encode(event, { a: 128 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`128\` is not in safe 8-bit signed integer range (\`-128\` to \`127\`)]`,
    )
    expect(() =>
      AbiEvent.encode(event, { a: -129 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`-129\` is not in safe 8-bit signed integer range (\`-128\` to \`127\`)]`,
    )
    expect(() =>
      AbiEvent.encode(event, { b: 256 }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`256\` is not in safe 8-bit unsigned integer range (\`0\` to \`255\`)]`,
    )
  })

  test('error: indexed bytesN size mismatch', () => {
    const event = AbiEvent.from(
      'event Foo(bytes4 indexed a, bytes32 indexed b)',
    )
    expect(() =>
      AbiEvent.encode(event, { a: '0x0102030405' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.BytesSizeMismatchError: Size of bytes "0x0102030405" (bytes5) does not match expected size (bytes4).]`,
    )
    expect(() =>
      AbiEvent.encode(event, { a: '0x0102' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.BytesSizeMismatchError: Size of bytes "0x0102" (bytes2) does not match expected size (bytes4).]`,
    )
    expect(() =>
      AbiEvent.encode(event, { b: `0x${'11'.repeat(31)}` }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.BytesSizeMismatchError: Size of bytes "0x11111111111111111111111111111111111111111111111111111111111111" (bytes31) does not match expected size (bytes32).]`,
    )
  })

  test('error: odd-length indexed bytesN arg', () => {
    const event = AbiEvent.from(
      'event Foo(bytes4 indexed a, bytes32 indexed b)',
    )
    expect(() =>
      AbiEvent.encode(event, { a: '0x1234567' }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x1234567"\` is an odd length (7 nibbles).

      It must be an even length.]
    `)
    expect(() =>
      AbiEvent.encode(event, { b: `0x${'1'.repeat(63)}` }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x111111111111111111111111111111111111111111111111111111111111111"\` is an odd length (63 nibbles).

      It must be an even length.]
    `)
  })

  test('behavior: network', async () => {
    const transfer = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    )

    const { topics } = AbiEvent.encode(transfer)

    const logs = await anvilMainnet.request({
      method: 'eth_getLogs',
      params: [{ topics }],
    })

    expect(AbiEvent.decode(transfer, logs[0]!)).toMatchInlineSnapshot(`
    {
      "from": "0x634cf119d1964b88a426e1e782bd09f37b51d949",
      "to": "0xb77c2290c5e5acd8ca4778876b3caae593741bab",
      "value": 714357880932609n,
    }
  `)
  })

  test('https://github.com/wevm/viem/issues/3278', () => {
    const event = AbiEvent.from('event test(uint32 indexed val)')
    expect(
      AbiEvent.encode(event, {
        val: 0,
      }),
    ).toMatchInlineSnapshot(`
      {
        "topics": [
          "0xe3cff634ef3ac1857ee74821b8b4103c803384af6152771eef3a2a92bdda6db6",
          "0x0000000000000000000000000000000000000000000000000000000000000000",
        ],
      }
    `)
  })

  test('behavior: overload with abi', () => {
    const abi = Abi.from([
      'event Transfer(address indexed from, address indexed to, uint256 value)',
    ])

    // Test both overload patterns
    const abiEvent = AbiEvent.fromAbi(abi, 'Transfer')
    const result1 = AbiEvent.encode(abiEvent, {
      from: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
    })
    const result2 = AbiEvent.encode(abi, 'Transfer', {
      from: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
    })

    expect(result1).toEqual(result2)
    expect(result2).toMatchInlineSnapshot(`
      {
        "topics": [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
        ],
      }
    `)
  })

  test('behavior: overload with abi - no args', () => {
    const abi = Abi.from(['event Transfer()'])

    // Test both overload patterns
    const abiEvent = AbiEvent.fromAbi(abi, 'Transfer')
    const result1 = AbiEvent.encode(abiEvent)
    const result2 = AbiEvent.encode(abi, 'Transfer')

    expect(result1).toEqual(result2)
    expect(result2).toMatchInlineSnapshot(`
      {
        "topics": [
          "0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0",
        ],
      }
    `)
  })

  test('behavior: overload with array args', () => {
    const abi = Abi.from([
      'event Transfer(address indexed, address indexed, uint256)',
    ])

    // Test both overload patterns with unnamed args
    const abiEvent = AbiEvent.fromAbi(abi, 'Transfer')
    const result1 = AbiEvent.encode(abiEvent, [
      '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
    ])
    const result2 = AbiEvent.encode(abi, 'Transfer', [
      '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
    ])

    expect(result1).toEqual(result2)
    expect(result2).toMatchInlineSnapshot(`
      {
        "topics": [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
        ],
      }
    `)
  })
})

describe('format', () => {
  test('default', () => {
    const transfer = AbiEvent.from({
      type: 'event',
      name: 'Transfer',
      inputs: [
        { name: 'from', type: 'address', indexed: true },
        { name: 'to', type: 'address', indexed: true },
        { name: 'value', type: 'uint256' },
      ],
    })
    const formatted = AbiEvent.format(transfer)
    expect(formatted).toMatchInlineSnapshot(
      `"event Transfer(address indexed from, address indexed to, uint256 value)"`,
    )
  })
})

describe('from', () => {
  test('default', () => {
    {
      const abiItem = AbiEvent.from({
        type: 'event',
        name: 'Transfer',
        inputs: [
          { name: 'from', type: 'address', indexed: true },
          { name: 'to', type: 'address', indexed: true },
          { name: 'value', type: 'uint256' },
        ],
      })
      expect(abiItem).toMatchInlineSnapshot(`
      {
        "hash": "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "inputs": [
          {
            "indexed": true,
            "name": "from",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "to",
            "type": "address",
          },
          {
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Transfer",
        "type": "event",
      }
    `)
    }

    {
      const abiItem = AbiEvent.from(
        'event Transfer(address indexed from, address indexed to, uint256 value)',
      )
      expect(abiItem).toMatchInlineSnapshot(`
      {
        "hash": "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "inputs": [
          {
            "indexed": true,
            "name": "from",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "to",
            "type": "address",
          },
          {
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Transfer",
        "type": "event",
      }
    `)
    }
  })

  test('options: prepare', () => {
    const abiItem = AbiEvent.from(
      {
        type: 'event',
        name: 'Transfer',
        inputs: [
          { name: 'from', type: 'address', indexed: true },
          { name: 'to', type: 'address', indexed: true },
          { name: 'value', type: 'uint256' },
        ],
      },
      { prepare: false },
    )
    expect(abiItem).toMatchInlineSnapshot(`
    {
      "inputs": [
        {
          "indexed": true,
          "name": "from",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "to",
          "type": "address",
        },
        {
          "name": "value",
          "type": "uint256",
        },
      ],
      "name": "Transfer",
      "type": "event",
    }
  `)
  })
})

describe('fromAbi', () => {
  test('behavior: an item of another type shares the name', () => {
    const abi = Abi.from(['function Foo(uint256 a)', 'event Foo(uint256 a)'])
    expect(AbiItem.format(AbiEvent.fromAbi(abi, 'Foo'))).toMatchInlineSnapshot(
      `"event Foo(uint256 a)"`,
    )
    expect(() =>
      AbiEvent.fromAbi(Abi.from(['function Foo(uint256 a)']) as Abi.Abi, 'Foo'),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI event with name "Foo" not found.]`,
    )
  })

  test('default', () => {
    expect(
      AbiEvent.fromAbi(wagmiContractConfig.abi, 'Approval'),
    ).toMatchInlineSnapshot(`
    {
      "anonymous": false,
      "hash": "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
      "inputs": [
        {
          "indexed": true,
          "name": "owner",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "approved",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "tokenId",
          "type": "uint256",
        },
      ],
      "name": "Approval",
      "type": "event",
    }
  `)
  })

  test('behavior: prepare = false', () => {
    expect(
      AbiEvent.fromAbi(wagmiContractConfig.abi, 'Approval', {
        prepare: false,
      }),
    ).toMatchInlineSnapshot(`
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "name": "owner",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "approved",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "tokenId",
          "type": "uint256",
        },
      ],
      "name": "Approval",
      "type": "event",
    }
  `)
  })

  test('behavior: name (hash)', () => {
    const item = AbiEvent.fromAbi(wagmiContractConfig.abi, 'Approval')
    expect(
      AbiEvent.fromAbi(wagmiContractConfig.abi, AbiEvent.getSelector(item)),
    ).toMatchInlineSnapshot(`
    {
      "anonymous": false,
      "hash": "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
      "inputs": [
        {
          "indexed": true,
          "name": "owner",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "approved",
          "type": "address",
        },
        {
          "indexed": true,
          "name": "tokenId",
          "type": "uint256",
        },
      ],
      "name": "Approval",
      "type": "event",
    }
  `)
  })

  test('error: no matching name', () => {
    expect(() =>
      // @ts-expect-error
      AbiEvent.fromAbi(wagmiContractConfig.abi, 'approve'),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI event with name "approve" not found.]`,
    )
  })

  test('error: no matching name', () => {
    expect(() =>
      AbiEvent.fromAbi([] as readonly unknown[], 'Approved'),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI item with name "Approved" not found.]`,
    )
  })

  test('error: no matching data', () => {
    expect(() =>
      AbiEvent.fromAbi([], '0xdeadbeef'),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI item with name "0xdeadbeef" not found.]`,
    )
  })

  test('behavior: overloads', () => {
    const abi = Abi.from([
      'event Bar()',
      'event Foo(address indexed)',
      'event Foo(uint256 indexed)',
    ])
    const item = AbiEvent.fromAbi(abi, 'Foo')
    expect(item).toMatchInlineSnapshot(`
    {
      "hash": "0xe773a60b784586770a963a70fa6ba2bdf31c462939b6ba36852ed45f5f722358",
      "inputs": [
        {
          "indexed": true,
          "type": "address",
        },
      ],
      "name": "Foo",
      "overloads": [
        {
          "inputs": [
            {
              "indexed": true,
              "type": "uint256",
            },
          ],
          "name": "Foo",
          "type": "event",
        },
      ],
      "type": "event",
    }
  `)
  })

  test('behavior: overloads: no inputs', () => {
    const abi = Abi.from(['event Bar()', 'event Foo()', 'event Foo(uint256)'])
    const item = AbiEvent.fromAbi(abi, 'Foo')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0xbfb4ebcfff8f360b39de1de85df1edc256d63337b743120bf6e2e2144b973d38",
        "inputs": [],
        "name": "Foo",
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "Foo",
            "type": "event",
          },
        ],
        "type": "event",
      }
    `)
  })

  test('overloads: no args', () => {
    const abi = Abi.from(['event Bar()', 'event Foo(uint256)', 'event Foo()'])
    const item = AbiEvent.fromAbi(abi, 'Foo')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0xbfb4ebcfff8f360b39de1de85df1edc256d63337b743120bf6e2e2144b973d38",
        "inputs": [],
        "name": "Foo",
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "Foo",
            "type": "event",
          },
        ],
        "type": "event",
      }
    `)
  })

  test('behavior: overloads: different types', () => {
    const abi = Abi.from([
      'event Mint()',
      'event Mint(uint256)',
      'event Mint(string)',
    ])
    const item = AbiEvent.fromAbi(abi, 'Mint')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x34c73884fbbb790762253ae313e57da96c00670344647f0cb8d41ee92b9f1971",
        "inputs": [],
        "name": "Mint",
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "Mint",
            "type": "event",
          },
          {
            "inputs": [
              {
                "type": "string",
              },
            ],
            "name": "Mint",
            "type": "event",
          },
        ],
        "type": "event",
      }
    `)

    const item_2 = AbiEvent.fromAbi(abi, 'Mint', {
      args: [420n],
    })
    expect(item_2).toMatchInlineSnapshot(`
    {
      "hash": "0x07883703ed0e86588a40d76551c92f8a4b329e3bf19765e0e6749473c1a84665",
      "inputs": [
        {
          "type": "uint256",
        },
      ],
      "name": "Mint",
      "type": "event",
    }
  `)

    const item_3 = AbiEvent.fromAbi(abi, 'Mint', {
      args: ['foo'],
    })
    expect(item_3).toMatchInlineSnapshot(`
    {
      "hash": "0xc5e1d731c47dbd6a8c38e6ee9137792904eae9d20174034d1dc9a5781a0f855b",
      "inputs": [
        {
          "type": "string",
        },
      ],
      "name": "Mint",
      "type": "event",
    }
  `)
  })

  test('behavior: overloads: ambiguious types', () => {
    expect(() =>
      AbiEvent.fromAbi(
        Abi.from(['event Foo(address)', 'event Foo(bytes20)']),
        'Foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

    \`bytes20\` in \`Foo(bytes20)\`, and
    \`address\` in \`Foo(address)\`

    These types encode differently and cannot be distinguished at runtime.
    Remove one of the ambiguous items in the ABI.]
  `)

    expect(() =>
      AbiEvent.fromAbi(
        Abi.from([
          'event Foo(string)',
          'event Foo(uint)',
          'event Foo(address)',
        ]),
        'Foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

    \`address\` in \`Foo(address)\`, and
    \`string\` in \`Foo(string)\`

    These types encode differently and cannot be distinguished at runtime.
    Remove one of the ambiguous items in the ABI.]
  `)

    expect(
      AbiEvent.fromAbi(
        Abi.from([
          'event Foo(string)',
          'event Foo(uint)',
          'event Foo(address)',
        ]),
        'Foo',
        {
          // 21 bytes (invalid address)
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251eee'],
        },
      ),
    ).toMatchInlineSnapshot(`
    {
      "hash": "0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a",
      "inputs": [
        {
          "type": "string",
        },
      ],
      "name": "Foo",
      "type": "event",
    }
  `)

    expect(
      AbiEvent.fromAbi(
        Abi.from([
          'event Foo(string)',
          'event Foo(uint)',
          'event Foo(address)',
        ]),
        'Foo',
        {
          // non-hex (invalid address)
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251z'],
        },
      ),
    ).toMatchInlineSnapshot(`
    {
      "hash": "0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a",
      "inputs": [
        {
          "type": "string",
        },
      ],
      "name": "Foo",
      "type": "event",
    }
  `)

    expect(() =>
      AbiEvent.fromAbi(
        Abi.from([
          'event Foo(address)',
          'event Foo(uint)',
          'event Foo(string)',
        ]),
        'Foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

    \`string\` in \`Foo(string)\`, and
    \`address\` in \`Foo(address)\`

    These types encode differently and cannot be distinguished at runtime.
    Remove one of the ambiguous items in the ABI.]
  `)
  })
})

describe('getSelector', () => {
  test('default', () => {
    expect(
      AbiEvent.getSelector(
        'event Transfer( address indexed from, address indexed to, uint256 value)',
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
    expect(
      AbiEvent.getSelector(
        'event Transfer(address indexed from, address indexed to, uint256 value)',
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
    expect(
      AbiEvent.getSelector(
        'Transfer(address indexed from, address indexed to, uint256 value)',
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
  })

  test('behavior: from `AbiEvent`', () => {
    expect(
      AbiEvent.getSelector(
        AbiEvent.from(
          'event Transfer(address indexed from, address indexed to, uint256 value)',
        ),
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
  })
})

test('exports', () => {
  expect(Object.keys(AbiEvent)).toMatchInlineSnapshot(`
    [
      "assertArgs",
      "decode",
      "encode",
      "format",
      "from",
      "fromAbi",
      "getSelector",
      "ArgsMismatchError",
      "InputNotFoundError",
      "DataMismatchError",
      "TopicsMismatchError",
      "TopicSizeMismatchError",
      "SelectorTopicMismatchError",
      "FilterTypeNotSupportedError",
    ]
  `)
})
