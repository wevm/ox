import { AbiParameters } from 'ox'
import { describe, expect, test } from 'vitest'
import { address } from '../../../test/constants/addresses.js'

describe('encodePacked', () => {
  test.each([
    {
      types: [],
      values: [],
      expected: '0x',
    },
    {
      types: ['address'],
      values: [address.vitalik],
      expected: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
    },
    {
      types: ['string'],
      values: ['hello world'],
      expected: '0x68656c6c6f20776f726c64',
    },
    {
      types: ['bytes'],
      values: ['0xdeadbeef'],
      expected: '0xdeadbeef',
    },
    {
      types: ['bool'],
      values: [true],
      expected: '0x01',
    },
    {
      types: ['uint'],
      values: [69420n],
      expected:
        '0x0000000000000000000000000000000000000000000000000000000000010f2c',
    },
    {
      types: ['uint8'],
      values: [200],
      expected: '0xc8',
    },
    {
      types: ['uint48'],
      values: [20123120],
      expected: '0x000001330df0',
    },
    {
      types: ['uint128'],
      values: [20123120n],
      expected: '0x00000000000000000000000001330df0',
    },
    {
      types: ['int'],
      values: [69420n],
      expected:
        '0x0000000000000000000000000000000000000000000000000000000000010f2c',
    },
    {
      types: ['int'],
      values: [-69420n],
      expected:
        '0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffef0d4',
    },
    {
      types: ['int8'],
      values: [121],
      expected: '0x79',
    },
    {
      types: ['int8'],
      values: [-121],
      expected: '0x87',
    },
    {
      types: ['int48'],
      values: [121231],
      expected: '0x00000001d98f',
    },
    {
      types: ['int48'],
      values: [-1212311],
      expected: '0xffffffed8069',
    },
    {
      types: ['int128'],
      values: [12312312],
      expected: '0x00000000000000000000000000bbdef8',
    },
    {
      types: ['int128'],
      values: [-121231231211],
      expected: '0xffffffffffffffffffffffe3c60e3715',
    },
    {
      types: ['bytes'],
      values: ['0xdeadbeef'],
      expected: '0xdeadbeef',
    },
    {
      types: ['bytes4'],
      values: ['0xdeadbeef'],
      expected: '0xdeadbeef',
    },
    {
      types: ['bytes8'],
      values: ['0xdeadeefdeaadbeef'],
      expected: '0xdeadeefdeaadbeef',
    },
    {
      types: ['bytes16'],
      values: ['0xdeadeefdeaadbeefdeadeefdeaadbeef'],
      expected: '0xdeadeefdeaadbeefdeadeefdeaadbeef',
    },
    {
      types: ['address[]'],
      values: [[address.vitalik, address.usdcHolder]],
      expected:
        '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078',
    },
    {
      types: ['address[2]'],
      values: [[address.vitalik, address.usdcHolder]],
      expected:
        '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078',
    },
    {
      types: ['address[][]'],
      values: [[[address.vitalik, address.usdcHolder], [address.burn]]],
      expected:
        '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c0780000000000000000000000000000000000000000000000000000000000000000',
    },
    {
      types: ['string[]'],
      values: [['hello', 'world']],
      expected: '0x68656c6c6f776f726c64',
    },
    {
      types: ['string[][]'],
      values: [[['hello', 'world'], ['lol']]],
      expected: '0x68656c6c6f776f726c646c6f6c',
    },
    {
      types: ['bytes[]'],
      values: [['0xdead', '0xbeef']],
      expected: '0xdeadbeef',
    },
    {
      types: ['bytes[]'],
      values: [['0x', '0xbeef']],
      expected: '0xbeef',
    },
    {
      types: ['bytes[]'],
      values: [[]],
      expected: '0x',
    },
    {
      types: ['bool[]'],
      values: [[true, false, true]],
      expected:
        '0x000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001',
    },
    {
      types: ['uint[]'],
      values: [[69420n, 42069n]],
      expected:
        '0x0000000000000000000000000000000000000000000000000000000000010f2c000000000000000000000000000000000000000000000000000000000000a455',
    },
    {
      types: ['uint8[]'],
      values: [[200, 201]],
      expected:
        '0x00000000000000000000000000000000000000000000000000000000000000c800000000000000000000000000000000000000000000000000000000000000c9',
    },
    {
      types: ['int[]'],
      values: [[20123120n, 20123121n]],
      expected:
        '0x0000000000000000000000000000000000000000000000000000000001330df00000000000000000000000000000000000000000000000000000000001330df1',
    },
    {
      types: ['bytes4[]'],
      values: [['0xdeadbeef', '0xcafebabe']],
      expected:
        '0xdeadbeef00000000000000000000000000000000000000000000000000000000cafebabe00000000000000000000000000000000000000000000000000000000',
    },
    {
      types: ['bytes16[]'],
      values: [
        [
          '0xdeadbeefdeadbeefdeadbeefdeadbeef',
          '0xcafebabecafebabecafebabecafebabe',
        ],
      ],
      expected:
        '0xdeadbeefdeadbeefdeadbeefdeadbeef00000000000000000000000000000000cafebabecafebabecafebabecafebabe00000000000000000000000000000000',
    },
    {
      types: ['address', 'string'],
      values: [address.vitalik, 'hello world'],
      expected:
        '0xd8da6bf26964af9d7eed9e03e53415d37aa9604568656c6c6f20776f726c64',
    },
    {
      types: ['address', 'string', 'bytes4[]'],
      values: [address.vitalik, 'hello world', ['0xdeadbeef', '0xcafebabe']],
      expected:
        '0xd8da6bf26964af9d7eed9e03e53415d37aa9604568656c6c6f20776f726c64deadbeef00000000000000000000000000000000000000000000000000000000cafebabe00000000000000000000000000000000000000000000000000000000',
    },
  ])(
    "encodePacked($types, $values) -> '$expected'",
    ({ types, values, expected }) => {
      expect(AbiParameters.encodePacked(types, values)).toBe(expected)
    },
  )

  test('integer array elements at their declared bounds', () => {
    expect(
      AbiParameters.encodePacked(
        ['uint8[]', 'int8[]', 'uint64[]', 'uint256[]', 'int256[]'],
        [
          [0, 255],
          [-128, 127],
          [2n ** 64n - 1n],
          [2n ** 256n - 1n],
          [-(2n ** 255n), 2n ** 255n - 1n],
        ],
      ),
    ).toMatchInlineSnapshot(
      `"0x000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80000000000000000000000000000000000000000000000000000000000000007f000000000000000000000000000000000000000000000000ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80000000000000000000000000000000000000000000000000000000000000007fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"`,
    )
  })

  test('error: integer array element out of range', () => {
    expect(() =>
      AbiParameters.encodePacked(['uint8[]'], [[256]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`256\` is not in safe 8-bit unsigned integer range (\`0\` to \`255\`)]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['uint8[]'], [[-1]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`-1\` is not in safe 8-bit unsigned integer range (\`0\` to \`255\`)]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['int8[]'], [[-129]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`-129\` is not in safe 8-bit signed integer range (\`-128\` to \`127\`)]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['int8[]'], [[128]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`128\` is not in safe 8-bit signed integer range (\`-128\` to \`127\`)]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['int8[1][]'], [[[128]]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`128\` is not in safe 8-bit signed integer range (\`-128\` to \`127\`)]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['uint64[]'], [[2n ** 64n]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.IntegerOutOfRangeError: Number \`18446744073709551616n\` is not in safe 64-bit unsigned integer range (\`0n\` to \`18446744073709551615n\`)]`,
    )
  })

  test('error: invalid address', () => {
    expect(() =>
      AbiParameters.encodePacked(['address'], ['0xdeadbeef']),
    ).toThrowErrorMatchingInlineSnapshot(`
    [Address.InvalidAddressError: Address "0xdeadbeef" is invalid.

    Details: Address is not a 20 byte (40 hexadecimal character) value.]
  `)
  })

  test('error: length mismatch', () => {
    expect(
      // @ts-expect-error
      () => AbiParameters.encodePacked(['address'], [address.vitalik, '0x']),
    ).toThrowErrorMatchingInlineSnapshot(`
    [AbiParameters.LengthMismatchError: ABI encoding parameters/values length mismatch.
    Expected length (parameters): 1
    Given length (values): 2]
  `)
  })

  test('error: bytes size mismatch', () => {
    expect(() =>
      AbiParameters.encodePacked(['bytes8'], ['0xdeadbeef']),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.BytesSizeMismatchError: Size of bytes "0xdeadbeef" (bytes4) does not match expected size (bytes8).]`,
    )
  })

  test('behavior: left-pads odd-length bytesN before checking the width', () => {
    expect(
      AbiParameters.encodePacked(['bytes1', 'bytes2'], ['0xa', '0xabc']),
    ).toMatchInlineSnapshot(`"0x0a0abc"`)
    expect(
      AbiParameters.encodePacked(['bytes2[]'], [['0xabc']]),
    ).toMatchInlineSnapshot(
      `"0x0abc000000000000000000000000000000000000000000000000000000000000"`,
    )
  })

  test('error: odd-length bytesN exceeding the declared width', () => {
    expect(() =>
      AbiParameters.encodePacked(['bytes2'], ['0x12345']),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.BytesSizeMismatchError: Size of bytes "0x012345" (bytes3) does not match expected size (bytes2).]`,
    )
  })

  test('error: odd-length bytes', () => {
    expect(() =>
      AbiParameters.encodePacked(['bytes', 'uint8'], ['0x123', 1]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x123"\` is an odd length (3 nibbles).

      It must be an even length.]
    `)
    expect(() =>
      AbiParameters.encodePacked(['bytes[]'], [['0x0123', '0x123']]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x123"\` is an odd length (3 nibbles).

      It must be an even length.]
    `)
  })

  test('error: unsupported type', () => {
    expect(
      // @ts-expect-error
      () => AbiParameters.encodePacked(['function'], ['0x']),
    ).toThrowErrorMatchingInlineSnapshot(
      '[AbiParameters.InvalidTypeError: Type `function` is not a valid ABI Type.]',
    )
  })

  test('error: fixed-array length mismatch', () => {
    expect(() =>
      // @ts-expect-error
      AbiParameters.encodePacked(['uint8[2]'], [[1]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.ArrayLengthMismatchError: Array length mismatch for type \`uint8[2]\`. Expected: \`2\`. Given: \`1\`.]`,
    )
    expect(() =>
      // @ts-expect-error
      AbiParameters.encodePacked(['uint256[2]'], [[1n, 2n, 3n]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.ArrayLengthMismatchError: Array length mismatch for type \`uint256[2]\`. Expected: \`2\`. Given: \`3\`.]`,
    )
    expect(() =>
      AbiParameters.encodePacked(['uint8[0]'], [[1]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.ArrayLengthMismatchError: Array length mismatch for type \`uint8[0]\`. Expected: \`0\`. Given: \`1\`.]`,
    )
    expect(() =>
      // @ts-expect-error
      AbiParameters.encodePacked(['uint8[2][]'], [[[1, 2], [3]]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.ArrayLengthMismatchError: Array length mismatch for type \`uint8[2]\`. Expected: \`2\`. Given: \`1\`.]`,
    )
    expect(() =>
      // @ts-expect-error
      AbiParameters.encodePacked(['uint8[][2]'], [[[1]]]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiParameters.ArrayLengthMismatchError: Array length mismatch for type \`uint8[][2]\`. Expected: \`2\`. Given: \`1\`.]`,
    )
  })

  test('fixed-size and dynamic arrays', () => {
    expect(
      AbiParameters.encodePacked(
        ['uint8[2][]', 'uint8[][2]', 'uint8[0]', 'uint8[]'],
        [
          [
            [1, 2],
            [3, 4],
          ],
          [[5], []],
          [],
          [],
        ],
      ),
    ).toMatchInlineSnapshot(
      `"0x00000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000000000000000000005"`,
    )
  })
})

describe('from', () => {
  test('default', () => {
    {
      const abiItem = AbiParameters.from([
        {
          name: 'spender',
          type: 'address',
        },
        {
          name: 'amount',
          type: 'uint256',
        },
      ])
      expect(abiItem).toMatchInlineSnapshot(`
      [
        {
          "name": "spender",
          "type": "address",
        },
        {
          "name": "amount",
          "type": "uint256",
        },
      ]
    `)
    }

    {
      const abiItem = AbiParameters.from('address spender, uint256 amount')
      expect(abiItem).toMatchInlineSnapshot(`
      [
        {
          "name": "spender",
          "type": "address",
        },
        {
          "name": "amount",
          "type": "uint256",
        },
      ]
    `)
    }

    {
      const abiItem = AbiParameters.from([
        'struct Foo { address owner; address spender; uint256 amount; }',
        'Foo foo, address bar',
      ])
      expect(abiItem).toMatchInlineSnapshot(`
      [
        {
          "components": [
            {
              "name": "owner",
              "type": "address",
            },
            {
              "name": "spender",
              "type": "address",
            },
            {
              "name": "amount",
              "type": "uint256",
            },
          ],
          "name": "foo",
          "type": "tuple",
        },
        {
          "name": "bar",
          "type": "address",
        },
      ]
    `)
    }
  })
})

describe('format', () => {
  test('default', () => {
    const parameters = AbiParameters.from([
      {
        name: 'spender',
        type: 'address',
      },
      {
        name: 'amount',
        type: 'uint256',
      },
    ])
    const formatted = AbiParameters.format(parameters)
    expect(formatted).toMatchInlineSnapshot(`"address spender, uint256 amount"`)
  })
})

test('exports', () => {
  expect(Object.keys(AbiParameters)).toMatchInlineSnapshot(`
    [
      "decode",
      "encode",
      "encodePacked",
      "format",
      "from",
      "DataSizeTooSmallError",
      "ZeroDataError",
      "ArrayLengthMismatchError",
      "BytesSizeMismatchError",
      "LengthMismatchError",
      "InvalidArrayError",
      "InvalidTypeError",
    ]
  `)
})
