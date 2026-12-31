import { Hex, TypedData } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as typedData from '../../../test/constants/typedData.js'
import { caches } from '../internal/caches.js'

describe('assert', () => {
  test('default', () => {
    TypedData.assert({
      domain: {
        name: 'Ether!',
        version: '1',
        chainId: 1n,
        verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
      },
      primaryType: 'Mail',
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Mail: [
          { name: 'from', type: 'Person' },
          { name: 'to', type: 'Person' },
          { name: 'contents', type: 'string' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'wallet', type: 'address' },
        ],
      },
      message: {
        from: {
          name: 'Cow',
          wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
        },
        to: {
          name: 'Bob',
          wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
        },
        contents: 'Hello, Bob!',
      },
    })
  })

  test('negative uint', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -1,
          },
          to: {
            name: 'Bob',
            favoriteNumber: -50,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[Hex.IntegerOutOfRangeError: Number `-1` is not in safe 8-bit unsigned integer range (`0` to `255`)]',
    )
  })

  test('uint overflow', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: 256,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[Hex.IntegerOutOfRangeError: Number `256` is not in safe 8-bit unsigned integer range (`0` to `255`)]',
    )
  })

  test('int underflow', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'int8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -129,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[Hex.IntegerOutOfRangeError: Number `-129` is not in safe 8-bit signed integer range (`-128` to `127`)]',
    )
  })

  test('invalid address', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            wallet: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            wallet: '0x000000000000000000000000000000000000z',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Address.InvalidAddressError: Address "0x000000000000000000000000000000000000z" is invalid.

      Details: Address is not a 20 byte (40 hexadecimal character) value.]
    `)
  })

  test('bytes size mismatch', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'hash', type: 'bytes32' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            hash: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            hash: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.BytesSizeMismatchError: Expected bytes32, got bytes20.]',
    )
  })

  test('bytes odd length', () => {
    expect(() =>
      TypedData.assert({
        message: { hash: '0x123' },
        primaryType: 'Foo',
        types: {
          EIP712Domain: [],
          Foo: [{ name: 'hash', type: 'bytes2' }],
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x123"\` is an odd length (3 nibbles).

      It must be an even length.]
    `)
  })

  test('domain: invalid', () => {
    expect(() =>
      TypedData.assert({
        domain: 'foo' as never,
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
      [TypedData.InvalidDomainError: Invalid domain ""foo"".

      Must be a valid EIP-712 domain.]
    `,
    )
  })

  test('domain: invalid chainId', () => {
    expect(() =>
      TypedData.assert({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: -1n,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[Hex.IntegerOutOfRangeError: Number `-1n` is not in safe 256-bit unsigned integer range (`0n` to `115792089237316195423570985008687907853269984665640564039457584007913129639935n`)]',
    )
  })

  test('domain: invalid contract', () => {
    expect(() =>
      TypedData.assert({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1n,
          verifyingContract: '0xCczCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Address.InvalidAddressError: Address "0xCczCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC" is invalid.

      Details: Address is not a 20 byte (40 hexadecimal character) value.]
    `)
  })

  test('EIP712Domain as primaryType', () => {
    TypedData.assert({
      domain: {
        name: 'Ether!',
        version: '1',
        chainId: 1n,
        verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
      },
      primaryType: 'EIP712Domain',
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Mail: [
          { name: 'from', type: 'Person' },
          { name: 'to', type: 'Person' },
          { name: 'contents', type: 'string' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'wallet', type: 'address' },
        ],
      },
    })
  })

  test('primaryType: does not exist in types', () => {
    expect(() =>
      TypedData.assert({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'hash', type: 'bytes32' },
          ],
        },
        // @ts-expect-error
        primaryType: 'Foo',
        message: {
          from: {
            name: 'Cow',
            hash: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            hash: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [TypedData.InvalidPrimaryTypeError: Invalid primary type \`Foo\` must be one of \`["EIP712Domain","Mail","Person"]\`.

      Check that the primary type is a key in \`types\`.]
    `)
  })

  test('struct type not valid', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'address', type: 'address' },
          ],
          address: [],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            address: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            address: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [TypedData.InvalidStructTypeError: Struct type "address" is invalid.

      Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.]
    `)
  })

  test('fixed-array length mismatch', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Foo: [{ name: 'addresses', type: 'address[2]' }],
        },
        primaryType: 'Foo',
        message: {
          addresses: ['0x0000000000000000000000000000000000000001'] as any,
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidArrayLengthError: Expected fixed-length array `address[2]` for field `addresses` to have 2 elements, got 1.]',
    )
  })

  test('non-array value for array type', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
          Foo: [{ name: 'people', type: 'Person[]' }],
        },
        primaryType: 'Foo',
        message: {
          people: 'oops' as any,
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidArrayError: Value for field `people` of type `Person[]` is not an array. Got `string`.]',
    )
  })

  test.each([
    { value: 5, kind: 'number' },
    { value: 5n, kind: 'bigint' },
    { value: true, kind: 'boolean' },
    { value: {}, kind: 'object' },
    { value: ['a'], kind: 'array' },
  ])('non-string value ($kind) in string field', ({ value, kind }) => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [{ name: 'contents', type: 'string' }],
        },
        primaryType: 'Mail',
        message: { contents: value } as any,
      }),
    ).toThrowError(
      `Value for field \`contents\` of type \`string\` is not a string. Got \`${kind}\`.`,
    )
  })

  test('missing string field is left to the encoder', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [{ name: 'contents', type: 'string' }],
        },
        primaryType: 'Mail',
        message: {} as any,
      }),
    ).not.toThrow()
  })

  test('null string field', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [{ name: 'contents', type: 'string' }],
        },
        primaryType: 'Mail',
        message: {
          contents: null,
        } as any,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidStringError: Value for field `contents` of type `string` is not a string. Got `null`.]',
    )
  })

  test('non-string value in string array', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [{ name: 'tags', type: 'string[]' }],
        },
        primaryType: 'Mail',
        message: {
          tags: ['a', 5],
        } as any,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidStringError: Value for field `tags` of type `string` is not a string. Got `number`.]',
    )
  })

  test('invalid array element', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Foo: [{ name: 'addresses', type: 'address[]' }],
        },
        primaryType: 'Foo',
        message: {
          addresses: ['0xnot-an-address'],
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Address.InvalidAddressError: Address "0xnot-an-address" is invalid.

      Details: Address is not a 20 byte (40 hexadecimal character) value.]
    `)
  })

  test('uint array element overflow', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Foo: [{ name: 'amounts', type: 'uint8[]' }],
        },
        primaryType: 'Foo',
        message: {
          amounts: [256n] as any,
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.IntegerOutOfRangeError: Number \`256n\` is not in safe 8-bit unsigned integer range (\`0n\` to \`255n\`)]
    `)
  })
  test.each([
    '1Order',
    '_Order',
    'bytesInfo',
    'Foo$Bar',
    'intent',
    'interval',
    'uintPair',
  ])('struct type: %s', (type) => {
    TypedData.assert({
      types: {
        Order: [{ name: 'inner', type }],
        [type]: [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Order',
      message: { inner: { amount: 1n } },
    } as any)
  })

  test.each([
    'address',
    'bool',
    'bytes',
    'bytes32',
    'bytes32[]',
    'bytes33',
    'Foo.Bar',
    'int',
    'int8',
    'int8[2]',
    'string',
    'uint',
    'uint256',
    'uint256 ',
    'uint256[]',
    'uint7',
  ])('invalid struct type: %s', (type) => {
    expect(() =>
      TypedData.assert({
        types: {
          Order: [{ name: 'inner', type }],
          [type]: [{ name: 'amount', type: 'uint256' }],
        },
        primaryType: 'Order',
        message: { inner: { amount: 1n } },
      } as any),
    ).toThrowError(`Struct type "${type}" is invalid.`)
  })

  test('invalid struct type: array element', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Message: [{ name: 'contents', type: 'bytes32[]' }],
          bytes32: [],
        },
        primaryType: 'Message',
        message: { contents: [Hex.padLeft('0x11', 32)] },
      } as any),
    ).toThrowErrorMatchingInlineSnapshot(`
      [TypedData.InvalidStructTypeError: Struct type "bytes32" is invalid.

      Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.]
    `)
  })

  test.each([
    'bytes0',
    'bytes33',
    'int0',
    'int7',
    'uint08',
    'uint7',
    'uint7[]',
    'uint264',
    'uint264[2]',
  ])('invalid type: %s', (type) => {
    expect(() =>
      TypedData.assert({
        types: {
          Message: [{ name: 'amount', type }],
        },
        primaryType: 'Message',
        message: {
          amount: type.includes('[')
            ? [1n, 2n]
            : type.startsWith('bytes')
              ? '0x'
              : 1n,
        },
      } as any),
    ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
  })

  test('invalid type: alias', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Message: [{ name: 'amount', type: 'uint' }],
        },
        primaryType: 'Message',
        message: { amount: 1n },
      } as any),
    ).toThrowErrorMatchingInlineSnapshot(`
      [TypedData.InvalidTypeError: Type "uint" is not a valid EIP-712 type.

      Use "uint256" instead.]
    `)
  })

  test('invalid type: undefined struct', () => {
    expect(() =>
      TypedData.assert({
        types: {
          Mail: [{ name: 'from', type: 'Person' }],
        },
        primaryType: 'Mail',
        message: { from: { name: 'Cow' } },
      } as any),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TypedData.InvalidTypeError: Type "Person" is not a valid EIP-712 type.]`,
    )
  })

  test.each(['bytes0', 'Foo', 'uint', 'uint7', 'uint7[]'])(
    'invalid type in array element struct: %s',
    (type) => {
      for (const to of ['Person[]', 'Person[][]', 'Person[2]'])
        expect(() =>
          TypedData.assert({
            types: {
              Mail: [{ name: 'to', type: to }],
              Person: [{ name: 'x', type }],
            },
            primaryType: 'Mail',
            message: { to: [] },
          } as any),
        ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
    },
  )

  test.each(['__proto__', 'constructor', 'hasOwnProperty', 'toString'])(
    'invalid type: %s',
    (type) => {
      expect(() =>
        TypedData.assert({
          types: {
            Message: [{ name: 'value', type }],
          },
          primaryType: 'Message',
          message: { value: {} },
        } as any),
      ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
    },
  )
})

describe('domainSeparator', () => {
  test('default', () => {
    expect(
      TypedData.domainSeparator(typedData.basic.domain),
    ).toMatchInlineSnapshot(
      `"0x2fdf3441fcaf4f30c7e16292b258a5d7054a4e2e00dbd7b7d2f467f2b8fb9413"`,
    )
  })

  test('behavior: string chainId', () => {
    const domain = {
      name: 'Ether Mail',
      verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
    } as const

    expect(
      TypedData.domainSeparator({ ...domain, chainId: 1 }),
    ).toMatchInlineSnapshot(
      `"0xcbea6135f3930521627c49608c80b1e98ac5e9966ebf71d0d52f39fa5acc7a58"`,
    )
    expect(
      TypedData.domainSeparator({ ...domain, chainId: '1' } as never),
    ).toMatchInlineSnapshot(
      `"0xcbea6135f3930521627c49608c80b1e98ac5e9966ebf71d0d52f39fa5acc7a58"`,
    )
  })
})

describe('encode', () => {
  test('default', () => {
    expect(
      TypedData.encode({
        ...typedData.basic,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x19012fdf3441fcaf4f30c7e16292b258a5d7054a4e2e00dbd7b7d2f467f2b8fb9413c52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e"`,
    )
  })

  test('complex', () => {
    expect(
      TypedData.encode({
        ...typedData.complex,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x19011788ede5301fb0c4b95dda42eabe811ba83dc3cde96087b00c9b72a4d26a379ac2972c4c4323c6d7ee73e319350f290c6549b6eb516b5e535412841334233215"`,
    )
  })

  test('no domain', () => {
    expect(
      TypedData.encode({
        ...typedData.complex,
        domain: undefined,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x19016192106f129ce05c9075d319c1fa6ea9b3ae37cbd0c1ef92e2be7137bb07baa1c2972c4c4323c6d7ee73e319350f290c6549b6eb516b5e535412841334233215"`,
    )
    expect(
      TypedData.encode({
        ...typedData.complex,
        domain: {},
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x19016192106f129ce05c9075d319c1fa6ea9b3ae37cbd0c1ef92e2be7137bb07baa1c2972c4c4323c6d7ee73e319350f290c6549b6eb516b5e535412841334233215"`,
    )
  })

  test('domain: empty name', () => {
    expect(
      TypedData.encode({
        ...typedData.complex,
        domain: { name: '' },
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x190196d6b4b58ef5c06dfaf375adc42ff615f90c055921386f4140a4c91caa786a91c2972c4c4323c6d7ee73e319350f290c6549b6eb516b5e535412841334233215"`,
    )
  })

  test('minimal valid typed message', () => {
    const encoded = TypedData.encode({
      types: {
        EIP712Domain: [],
      },
      primaryType: 'EIP712Domain',
      domain: {},
    })

    expect(encoded).toMatchInlineSnapshot(
      `"0x19016192106f129ce05c9075d319c1fa6ea9b3ae37cbd0c1ef92e2be7137bb07baa1"`,
    )
  })

  test('typed message with a domain separator that uses all fields.', () => {
    const encoded = TypedData.encode({
      types: {
        EIP712Domain: [
          {
            name: 'name',
            type: 'string',
          },
          {
            name: 'version',
            type: 'string',
          },
          {
            name: 'chainId',
            type: 'uint256',
          },
          {
            name: 'verifyingContract',
            type: 'address',
          },
          {
            name: 'salt',
            type: 'bytes32',
          },
        ],
      },
      primaryType: 'EIP712Domain',
      domain: {
        name: 'example.metamask.io',
        version: '1',
        chainId: 1n,
        verifyingContract: '0x0000000000000000000000000000000000000000',
        salt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
      },
    })

    expect(encoded).toMatchInlineSnapshot(
      `"0x190162d1d3234124be639f11bfcb3c421b50cc645b88e2aca76f3a6ddf860a94e5b1"`,
    )
  })

  test('typed message with only custom domain separator fields', () => {
    const encoded = TypedData.encode({
      types: {
        EIP712Domain: [
          {
            name: 'customName',
            type: 'string',
          },
          {
            name: 'customVersion',
            type: 'string',
          },
          {
            name: 'customChainId',
            type: 'uint256',
          },
          {
            name: 'customVerifyingContract',
            type: 'address',
          },
          {
            name: 'customSalt',
            type: 'bytes32',
          },
          {
            name: 'extraField',
            type: 'string',
          },
        ],
      },
      primaryType: 'EIP712Domain',
      domain: {
        customName: 'example.metamask.io',
        customVersion: '1',
        customChainId: 1n,
        customVerifyingContract: '0x0000000000000000000000000000000000000000',
        customSalt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
        extraField: 'stuff',
      },
    })

    expect(encoded).toMatchInlineSnapshot(
      `"0x1901e4e2a795578f2e89fbd7a0b67e17df4b7791a6c47054b423ea27f1076f56bd4a"`,
    )
  })

  test('typed message with data', () => {
    const encoded = TypedData.encode({
      types: {
        EIP712Domain: [
          {
            name: 'name',
            type: 'string',
          },
          {
            name: 'version',
            type: 'string',
          },
          {
            name: 'chainId',
            type: 'uint256',
          },
          {
            name: 'verifyingContract',
            type: 'address',
          },
          {
            name: 'salt',
            type: 'bytes32',
          },
        ],
        Message: [{ name: 'data', type: 'string' }],
      },
      primaryType: 'Message',
      domain: {
        name: 'example.metamask.io',
        version: '1',
        chainId: 1n,
        verifyingContract: '0x0000000000000000000000000000000000000000',
        salt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
      },
      message: {
        data: 'Hello!',
      },
    })

    expect(encoded).toMatchInlineSnapshot(
      `"0x190162d1d3234124be639f11bfcb3c421b50cc645b88e2aca76f3a6ddf860a94e5b115d2c54cdaa22a6a3a8dbd89086b2ffcf0853857db9bcf1541765a8f769a63ba"`,
    )
  })
})

describe('encodeType', () => {
  test('default', () => {
    expect(
      TypedData.encodeType({
        ...typedData.basic,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"Mail(Person from,Person to,string contents)Person(string name,address wallet)"`,
    )
  })

  test('behavior: long run of array suffixes', { timeout: 5_000 }, () => {
    expect(
      TypedData.encodeType({
        primaryType: 'Foo',
        types: { Foo: [{ name: 'a', type: `${'[]'.repeat(50_000)}x` }] },
      }).length,
    ).toMatchInlineSnapshot(`100008`)
  })
})

describe('extractEip712DomainTypes', () => {
  const FULL_DOMAIN = {
    name: 'example.metamask.io',
    version: '1',
    chainId: 1,
    verifyingContract: '0x0000000000000000000000000000000000000000',
    salt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
  } as const

  test('basic', () => {
    expect(TypedData.extractEip712DomainTypes(FULL_DOMAIN))
      .toMatchInlineSnapshot(`
    [
      {
        "name": "name",
        "type": "string",
      },
      {
        "name": "version",
        "type": "string",
      },
      {
        "name": "chainId",
        "type": "uint256",
      },
      {
        "name": "verifyingContract",
        "type": "address",
      },
      {
        "name": "salt",
        "type": "bytes32",
      },
    ]
  `)
  })

  test('partial', () => {
    expect(
      TypedData.extractEip712DomainTypes({
        ...FULL_DOMAIN,
        name: undefined,
        version: undefined,
      }),
    ).toMatchInlineSnapshot(`
    [
      {
        "name": "chainId",
        "type": "uint256",
      },
      {
        "name": "verifyingContract",
        "type": "address",
      },
      {
        "name": "salt",
        "type": "bytes32",
      },
    ]
  `)
  })

  test('empty', () => {
    expect(TypedData.extractEip712DomainTypes({})).toMatchInlineSnapshot('[]')
  })

  test('empty version', () => {
    expect(
      TypedData.extractEip712DomainTypes({ name: 'Ether Mail', version: '' }),
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "name",
          "type": "string",
        },
        {
          "name": "version",
          "type": "string",
        },
      ]
    `)
  })

  test('behavior: string chainId', () => {
    expect(
      TypedData.extractEip712DomainTypes({
        chainId: '1',
        name: 'Ether Mail',
      } as never),
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "name",
          "type": "string",
        },
        {
          "name": "chainId",
          "type": "uint256",
        },
      ]
    `)
  })

  test('behavior: empty verifyingContract and salt', () => {
    expect(
      TypedData.extractEip712DomainTypes({
        salt: '',
        verifyingContract: '',
      } as never),
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "verifyingContract",
          "type": "address",
        },
        {
          "name": "salt",
          "type": "bytes32",
        },
      ]
    `)
  })

  test('behavior: null and undefined fields are omitted', () => {
    expect(
      TypedData.extractEip712DomainTypes({
        chainId: undefined,
        name: null,
        salt: undefined,
        verifyingContract: null,
        version: undefined,
      } as never),
    ).toMatchInlineSnapshot(`[]`)
  })
})

describe('getSignPayload', () => {
  test('behavior: non-string value in string field', () => {
    // Previously hashed as the text "5", the same as `contents: '5'`.
    expect(() =>
      TypedData.getSignPayload({
        domain: { chainId: 1, name: 'Ether Mail', version: '1' },
        types: {
          Mail: [
            { name: 'from', type: 'address' },
            { name: 'contents', type: 'string' },
          ],
        },
        primaryType: 'Mail',
        message: {
          contents: 5,
          from: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
        } as any,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidStringError: Value for field `contents` of type `string` is not a string. Got `number`.]',
    )
  })

  test('default', () => {
    expect(
      TypedData.getSignPayload({
        ...typedData.basic,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x448f54762ef8ecccdc4d19bb7d467161383cd4b271617a8cee05c790eb745d74"`,
    )
  })

  test('complex', () => {
    expect(
      TypedData.getSignPayload({
        ...typedData.complex,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x9a74cb859ad30835ffb2da406423233c212cf6dd78e6c2c98b0c9289568954ae"`,
    )
  })

  test('no domain', () => {
    expect(
      TypedData.getSignPayload({
        ...typedData.complex,
        domain: undefined,
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x14ed1dbbfecbe5de3919f7ea47daafdf3a29dfbb60dd88d85509f79773d503a5"`,
    )
    expect(
      TypedData.getSignPayload({
        ...typedData.complex,
        domain: {},
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0x14ed1dbbfecbe5de3919f7ea47daafdf3a29dfbb60dd88d85509f79773d503a5"`,
    )
  })

  test('domain: empty name', () => {
    expect(
      TypedData.getSignPayload({
        ...typedData.complex,
        domain: { name: '' },
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0xc3f4f9ebd774352940f60aebbc83fcee20d0b17eb42bd1b20c91a748001ecb53"`,
    )
  })

  test('domain: empty version', () => {
    expect(
      TypedData.getSignPayload({
        ...typedData.complex,
        domain: { name: 'Ether Mail', version: '' },
        primaryType: 'Mail',
      }),
    ).toMatchInlineSnapshot(
      `"0xa437e12ee2fd4391429d9714be617951b7e69fb61dc520ad6fb8230d03b7508c"`,
    )
  })

  test('domain: bigint chainId produces same hash as number chainId', () => {
    const typedDataWithNumberChainId = {
      domain: {
        name: 'Test',
        version: '1',
        chainId: 1,
        verifyingContract: '0x0000000000000000000000000000000000000000',
      },
      types: {
        Message: [{ name: 'content', type: 'string' }],
      },
      primaryType: 'Message',
      message: {
        content: 'Hello World',
      },
    } as const

    const typedDataWithBigintChainId = {
      ...typedDataWithNumberChainId,
      domain: {
        ...typedDataWithNumberChainId.domain,
        chainId: 1n,
      },
    }

    const hashWithNumber = TypedData.getSignPayload(typedDataWithNumberChainId)
    const hashWithBigint = TypedData.getSignPayload(typedDataWithBigintChainId)

    expect(hashWithNumber).toBe(hashWithBigint)
  })

  test('domain: string chainId produces same hash as number chainId', () => {
    const value = {
      domain: {
        chainId: 1,
        name: 'Ether Mail',
        verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
      },
      message: { contents: 'Hello, Bob!' },
      primaryType: 'Mail',
      types: { Mail: [{ name: 'contents', type: 'string' }] },
    } as const
    const { chainId: _, ...domain } = value.domain

    expect(TypedData.getSignPayload(value)).toMatchInlineSnapshot(
      `"0x653cec21fbc0c9034d94bc61d4d36850d0455272dcec0d1655a008c81193701f"`,
    )
    expect(
      TypedData.getSignPayload({
        ...value,
        domain: { ...domain, chainId: '1' },
      } as never),
    ).toMatchInlineSnapshot(
      `"0x653cec21fbc0c9034d94bc61d4d36850d0455272dcec0d1655a008c81193701f"`,
    )
    expect(
      TypedData.getSignPayload({
        ...value,
        domain: { ...domain, chainId: '0x1' },
      } as never),
    ).toMatchInlineSnapshot(
      `"0x653cec21fbc0c9034d94bc61d4d36850d0455272dcec0d1655a008c81193701f"`,
    )
    expect(
      TypedData.getSignPayload({ ...value, domain }),
    ).toMatchInlineSnapshot(
      `"0xa892aed0abd1aabdd57495f612097d467c47042ae2dbe1a98be9c5291eee51fb"`,
    )
  })

  test('domain: string chainId survives a serialize round trip', () => {
    const value = {
      domain: { chainId: 1n, name: 'Ether Mail' },
      message: { contents: 'Hello, Bob!' },
      primaryType: 'Mail',
      types: { Mail: [{ name: 'contents', type: 'string' }] },
    } as const

    expect(
      TypedData.getSignPayload(JSON.parse(TypedData.serialize(value))),
    ).toBe(TypedData.getSignPayload(value))
  })

  test('domain: non-numeric string chainId', () => {
    expect(() =>
      TypedData.getSignPayload({
        domain: { chainId: 'abc', name: 'Ether Mail' },
        message: { contents: 'Hello, Bob!' },
        primaryType: 'Mail',
        types: { Mail: [{ name: 'contents', type: 'string' }] },
      } as never),
    ).toThrow(SyntaxError)
  })

  test('domain: empty verifyingContract', () => {
    expect(() =>
      TypedData.getSignPayload({
        domain: { name: 'Ether Mail', verifyingContract: '' },
        message: { contents: 'Hello, Bob!' },
        primaryType: 'Mail',
        types: { Mail: [{ name: 'contents', type: 'string' }] },
      } as never),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Address.InvalidAddressError: Address "" is invalid.

      Details: Address is not a 20 byte (40 hexadecimal character) value.]
    `)
  })

  test('domain: empty salt', () => {
    expect(() =>
      TypedData.getSignPayload({
        domain: { name: 'Ether Mail', salt: '' },
        message: { contents: 'Hello, Bob!' },
        primaryType: 'Mail',
        types: { Mail: [{ name: 'contents', type: 'string' }] },
      } as never),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TypedData.BytesSizeMismatchError: Expected bytes32, got bytes-1.]`,
    )
  })

  test('minimal valid typed message', () => {
    const payload = TypedData.getSignPayload({
      types: {
        EIP712Domain: [],
      },
      primaryType: 'EIP712Domain',
      domain: {},
    })

    expect(payload).toMatchInlineSnapshot(
      `"0x8d4a3f4082945b7879e2b55f181c31a77c8c0a464b70669458abbaaf99de4c38"`,
    )
  })

  test('typed message with a domain separator that uses all fields.', () => {
    const payload = TypedData.getSignPayload({
      types: {
        EIP712Domain: [
          {
            name: 'name',
            type: 'string',
          },
          {
            name: 'version',
            type: 'string',
          },
          {
            name: 'chainId',
            type: 'uint256',
          },
          {
            name: 'verifyingContract',
            type: 'address',
          },
          {
            name: 'salt',
            type: 'bytes32',
          },
        ],
      },
      primaryType: 'EIP712Domain',
      domain: {
        name: 'example.metamask.io',
        version: '1',
        chainId: 1n,
        verifyingContract: '0x0000000000000000000000000000000000000000',
        salt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
      },
    })

    expect(payload).toMatchInlineSnapshot(
      `"0x54ffed5209a17ac210ef3823740b3852ee9cd518b84ee39f0a3fa7f2f9b4205b"`,
    )
  })

  test('typed message with only custom domain separator fields', () => {
    const payload = TypedData.getSignPayload({
      types: {
        EIP712Domain: [
          {
            name: 'customName',
            type: 'string',
          },
          {
            name: 'customVersion',
            type: 'string',
          },
          {
            name: 'customChainId',
            type: 'uint256',
          },
          {
            name: 'customVerifyingContract',
            type: 'address',
          },
          {
            name: 'customSalt',
            type: 'bytes32',
          },
          {
            name: 'extraField',
            type: 'string',
          },
        ],
      },
      primaryType: 'EIP712Domain',
      domain: {
        customName: 'example.metamask.io',
        customVersion: '1',
        customChainId: 1n,
        customVerifyingContract: '0x0000000000000000000000000000000000000000',
        customSalt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
        extraField: 'stuff',
      },
    })

    expect(payload).toMatchInlineSnapshot(
      `"0x3efa3ef0305f56ba5bba62000500e29fe82c5314bca2f958c64e31b2498560f8"`,
    )
  })

  test('typed message with data', () => {
    const payload = TypedData.getSignPayload({
      types: {
        EIP712Domain: [
          {
            name: 'name',
            type: 'string',
          },
          {
            name: 'version',
            type: 'string',
          },
          {
            name: 'chainId',
            type: 'uint256',
          },
          {
            name: 'verifyingContract',
            type: 'address',
          },
          {
            name: 'salt',
            type: 'bytes32',
          },
        ],
        Message: [{ name: 'data', type: 'string' }],
      },
      primaryType: 'Message',
      domain: {
        name: 'example.metamask.io',
        version: '1',
        chainId: 1n,
        verifyingContract: '0x0000000000000000000000000000000000000000',
        salt: Hex.padRight(Hex.fromBytes(new Uint8Array([1, 2, 3]))),
      },
      message: {
        data: 'Hello!',
      },
    })

    expect(payload).toMatchInlineSnapshot(
      `"0xd2669f23b7849020ad41bcbff5b51372793f91320e0f901641945568ed7322be"`,
    )
  })
  test('struct type: prefixed by a Solidity type', () => {
    expect(
      TypedData.getSignPayload({
        domain: { name: 'Domain' },
        types: {
          Message: [{ name: 'intent', type: 'intent' }],
          intent: [{ name: 'amount', type: 'uint256' }],
        },
        primaryType: 'Message',
        message: { intent: { amount: 1n } },
      }),
    ).toMatchInlineSnapshot(
      `"0xcbeb995e95e87817f47e51736d0e5825644055cbcad196c2b26449ad78fd87ee"`,
    )
  })

  test('struct type: with $', () => {
    expect(
      TypedData.getSignPayload({
        domain: { name: 'Domain' },
        types: {
          Message: [{ name: 'order', type: 'Order$1' }],
          Order$1: [{ name: 'amount', type: 'uint256' }],
        },
        primaryType: 'Message',
        message: { order: { amount: 1n } },
      }),
    ).toMatchInlineSnapshot(
      `"0x97a137d1f96a18c6a214fd8e7b991ed7309ff25f223b68aa63a4670f9838a94a"`,
    )
  })

  test('struct type: with colon', () => {
    expect(
      TypedData.getSignPayload({
        domain: { name: 'Domain' },
        types: {
          'Order:1': [{ name: 'amount', type: 'uint256' }],
        },
        primaryType: 'Order:1',
        message: { amount: 1n },
      }),
    ).toMatchInlineSnapshot(
      `"0x3465390e0ea754dae581e653862bc7f8b71258ad85150e27ad18d87dd63fe6ab"`,
    )
  })
})

describe('hashDomain', () => {
  test('default', () => {
    expect(
      TypedData.hashDomain({
        ...typedData.basic,
        domain: typedData.basic.domain,
      }),
    ).toMatchInlineSnapshot(
      `"0x2fdf3441fcaf4f30c7e16292b258a5d7054a4e2e00dbd7b7d2f467f2b8fb9413"`,
    )
  })
})

describe('hashStruct', () => {
  test('behavior: non-string value in string field', () => {
    // Previously hashed as the text "[object Object]".
    expect(() =>
      TypedData.hashStruct({
        data: { contents: {} },
        primaryType: 'Mail',
        types: {
          Mail: [{ name: 'contents', type: 'string' }],
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      '[TypedData.InvalidStringError: Value for field `contents` of type `string` is not a string. Got `object`.]',
    )
  })

  test('default', () => {
    expect(
      TypedData.hashStruct({
        ...typedData.basic,
        primaryType: 'Mail',
        data: typedData.basic.message,
      }),
    ).toMatchInlineSnapshot(
      `"0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e"`,
    )
  })

  test('behavior: shared `typeHashes` cache produces identical hash and is populated', () => {
    const typeHashes = new Map<string, `0x${string}`>()
    const hash = TypedData.hashStruct({
      ...typedData.basic,
      primaryType: 'Mail',
      data: typedData.basic.message,
      typeHashes,
    })
    expect(hash).toBe(
      '0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e',
    )
    // Mail nests Person twice (from + to), so both should be cached.
    expect(typeHashes.has('Mail')).toBe(true)
    expect(typeHashes.has('Person')).toBe(true)

    // Re-using the populated cache yields the same hash.
    expect(
      TypedData.hashStruct({
        ...typedData.basic,
        primaryType: 'Mail',
        data: typedData.basic.message,
        typeHashes,
      }),
    ).toBe(hash)
  })

  test('behavior: long encoded types are not kept in the global cache', () => {
    caches.typeHash.clear()
    const fields = Array.from({ length: 300 }, (_, i) => ({
      name: 'field' + i,
      type: 'uint256',
    }))
    const data = Object.fromEntries(fields.map(({ name }) => [name, 1n]))
    TypedData.hashStruct({ data, primaryType: 'Long', types: { Long: fields } })
    expect(caches.typeHash.size).toBe(0)

    TypedData.hashStruct({
      ...typedData.basic,
      primaryType: 'Mail',
      data: typedData.basic.message,
    })
    expect(caches.typeHash.size).toBeGreaterThan(0)
  })
})

describe('serialize', () => {
  test('default', () => {
    expect(
      TypedData.serialize({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Foo',
        types: {
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{"name":"Ether!","version":"1","chainId":1,"verifyingContract":"0xcccccccccccccccccccccccccccccccccccccccc"},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9"},"primaryType":"Foo","types":{"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('with domain', () => {
    expect(
      TypedData.serialize({
        domain: {
          name: 'Ether!',
          version: '1',
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Foo',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'address', type: 'address' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{"name":"Ether!","version":"1","address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","chainId":1,"verifyingContract":"0xcccccccccccccccccccccccccccccccccccccccc"},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9"},"primaryType":"Foo","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"address","type":"address"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('domain as primary type', () => {
    expect(
      TypedData.serialize({
        domain: {
          name: 'Ether!',
          version: '1',
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'EIP712Domain',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'address', type: 'address' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{"name":"Ether!","version":"1","address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","chainId":1,"verifyingContract":"0xcccccccccccccccccccccccccccccccccccccccc"},"primaryType":"EIP712Domain","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"address","type":"address"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('no domain', () => {
    expect(
      TypedData.serialize({
        primaryType: 'Foo',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
            { name: 'a', type: 'uint32' },
            { name: 'b', type: 'uint256' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          a: 1,
          b: 420420420420420420420420420420420420420420n,
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9","a":1,"b":"420420420420420420420420420420420420420420"},"primaryType":"Foo","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"},{"name":"a","type":"uint32"},{"name":"b","type":"uint256"}]}}"`,
    )
  })
})

describe('validate', () => {
  test('behavior: non-string value in string field', () => {
    expect(
      TypedData.validate({
        types: {
          Mail: [{ name: 'contents', type: 'string' }],
        },
        primaryType: 'Mail',
        message: { contents: 5 } as any,
      }),
    ).toBe(false)
  })

  test('default', () => {
    expect(
      TypedData.validate({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1n,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toBe(true)
  })

  test('negative uint', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -1,
          },
          to: {
            name: 'Bob',
            favoriteNumber: -50,
          },
        },
      }),
    ).toBe(false)
  })

  test('uint overflow', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: 256,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toBe(false)
  })

  test('int underflow', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'int8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -129,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toBe(false)
  })

  test('invalid address', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            wallet: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            wallet: '0x000000000000000000000000000000000000z',
          },
        },
      }),
    ).toBe(false)
  })

  test('bytes size mismatch', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'hash', type: 'bytes32' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            hash: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            hash: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toBe(false)
  })

  test('domain: invalid chainId', () => {
    expect(
      TypedData.validate({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: -1n,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toBe(false)
  })

  test('domain: invalid contract', () => {
    expect(
      TypedData.validate({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1n,
          verifyingContract: '0xCczCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toBe(false)
  })

  test('EIP712Domain as primaryType', () => {
    expect(
      TypedData.validate({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1n,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'EIP712Domain',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
      }),
    ).toBe(true)
  })

  test('primaryType: does not exist in types', () => {
    expect(
      TypedData.validate({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'hash', type: 'bytes32' },
          ],
        },
        // @ts-expect-error
        primaryType: 'Foo',
        message: {
          from: {
            name: 'Cow',
            hash: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            hash: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toBe(false)
  })

  test('behavior: long run of array suffixes', { timeout: 5_000 }, () => {
    expect(
      TypedData.validate({
        domain: {},
        message: { a: 1 },
        primaryType: 'Foo',
        types: { Foo: [{ name: 'a', type: `${'[]'.repeat(50_000)}x` }] },
      } as never),
    ).toMatchInlineSnapshot('false')
  })
})

test('BytesSizeMismatchError', () => {
  expect(
    new TypedData.BytesSizeMismatchError({
      expectedSize: 69,
      givenSize: 420,
    }),
  ).toMatchInlineSnapshot(
    '[TypedData.BytesSizeMismatchError: Expected bytes69, got bytes420.]',
  )
})

test('InvalidPrimaryTypeError', () => {
  expect(
    new TypedData.InvalidPrimaryTypeError({
      primaryType: 'Boo',
      types: typedData.complex.types,
    }),
  ).toMatchInlineSnapshot(`
    [TypedData.InvalidPrimaryTypeError: Invalid primary type \`Boo\` must be one of \`["Name","Person","Mail"]\`.

    Check that the primary type is a key in \`types\`.]
  `)
})

test('exports', () => {
  expect(Object.keys(TypedData)).toMatchInlineSnapshot(`
    [
      "assert",
      "domainSeparator",
      "encode",
      "encodeType",
      "extractEip712DomainTypes",
      "getSignPayload",
      "hashDomain",
      "hashStruct",
      "serialize",
      "validate",
      "BytesSizeMismatchError",
      "InvalidDomainError",
      "InvalidPrimaryTypeError",
      "InvalidStructTypeError",
      "InvalidTypeError",
      "InvalidArrayError",
      "InvalidStringError",
      "InvalidArrayLengthError",
      "encodeData",
      "hashType",
      "encodeField",
      "findTypeDependencies",
    ]
  `)
})
