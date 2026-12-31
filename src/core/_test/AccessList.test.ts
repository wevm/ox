import { AccessList, type Hex } from 'ox'
import { describe, expect, test } from 'vp/test'

describe('fromTupleList', () => {
  test('default', () => {
    expect(
      AccessList.fromTupleList([
        [
          '0x1234512345123451234512345123451234512345',
          [
            '0x1234512345123451234512345123451234512345123451234512345123423232',
          ],
        ],
      ]),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x1234512345123451234512345123451234512345",
          "storageKeys": [
            "0x1234512345123451234512345123451234512345123451234512345123423232",
          ],
        },
      ]
    `)
  })

  test('error: invalid storage key size', () => {
    expect(() =>
      AccessList.fromTupleList([
        [
          '0x1234512345123451234512345123451234512345',
          ['0x1234512345123451234512345123451234512345'],
        ],
      ]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccessList.InvalidStorageKeySizeError: Size for storage key "0x1234512345123451234512345123451234512345" is invalid. Expected 32 bytes. Got 20 bytes.]`,
    )
  })

  test('error: odd-length storage key', () => {
    expect(() =>
      AccessList.fromTupleList([
        ['0x1234512345123451234512345123451234512345', [`0x${'0'.repeat(63)}`]],
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x000000000000000000000000000000000000000000000000000000000000000"\` is an odd length (63 nibbles).

      It must be an even length.]
    `)
  })

  test('error: non-hex storage key', () => {
    expect(() =>
      AccessList.fromTupleList([
        ['0x1234512345123451234512345123451234512345', [`0x${'z'.repeat(64)}`]],
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidHexValueError: Value \`0xzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz\` is an invalid hex value.

      Hex values must start with \`"0x"\` and contain only hexadecimal characters (0-9, a-f, A-F).]
    `)
  })
})

describe('toTupleList', () => {
  test('when accessList is empty', () => {
    expect(AccessList.toTupleList([])).toEqual([])
  })

  test('when accessList contains in invalid Address', () => {
    expect(() =>
      AccessList.toTupleList([{ address: '0x123', storageKeys: [] }]),
    ).toThrowErrorMatchingInlineSnapshot(`
    [Address.InvalidAddressError: Address "0x123" is invalid.

    Details: Address is not a 20 byte (40 hexadecimal character) value.]
  `)
  })

  test('when accessList contains in invalid Storage Key', () => {
    const badKey = '0xI like cheese'
    expect(() =>
      AccessList.toTupleList([
        {
          address: '0x123',
          storageKeys: [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
            badKey,
          ],
        },
      ]),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AccessList.InvalidStorageKeySizeError: Size for storage key "0xI like cheese" is invalid. Expected 32 bytes. Got 7 bytes.]`,
    )
  })

  test('error: odd-length storage key', () => {
    expect(() =>
      AccessList.toTupleList([
        {
          address: '0x1234512345123451234512345123451234512345',
          storageKeys: [`0x${'0'.repeat(63)}`],
        },
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidLengthError: Hex value \`"0x000000000000000000000000000000000000000000000000000000000000000"\` is an odd length (63 nibbles).

      It must be an even length.]
    `)
  })

  test('error: unprefixed storage key', () => {
    expect(() =>
      AccessList.toTupleList([
        {
          address: '0x1234512345123451234512345123451234512345',
          storageKeys: ['a'.repeat(66) as Hex.Hex],
        },
      ]),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidHexValueError: Value \`aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\` is an invalid hex value.

      Hex values must start with \`"0x"\` and contain only hexadecimal characters (0-9, a-f, A-F).]
    `)
  })

  test('with valid accessList', () => {
    const accessList = [
      {
        address: '0x0000000000000000000000000000000000000000',
        storageKeys: [
          '0x0000000000000000000000000000000000000000000000000000000000000001',
          '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        ],
      },
    ] as const

    expect(AccessList.toTupleList(accessList)).toEqual([
      [
        '0x0000000000000000000000000000000000000000',
        [
          '0x0000000000000000000000000000000000000000000000000000000000000001',
          '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        ],
      ],
    ])
  })
})
