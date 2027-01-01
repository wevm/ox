import {
  Abi,
  AbiEvent,
  AbiFunction,
  AbiItem,
  AbiParameters,
  Bytes,
  Caches,
  Engine,
  type Hex,
} from 'ox'
import { describe, expect, test } from 'vp/test'
import {
  erc20Abi,
  seaportContractConfig,
  wagmiContractConfig,
} from '../../../test/constants/abis.js'
import {
  getAmbiguousTypes,
  isArgOfType,
  normalizeSignature,
} from '../internal/abiItem.js'
import { caches } from '../internal/caches.js'

describe('format', () => {
  test('default', () => {
    const abiItem = AbiItem.from({
      type: 'function',
      name: 'approve',
      stateMutability: 'nonpayable',
      inputs: [
        {
          name: 'spender',
          type: 'address',
        },
        {
          name: 'amount',
          type: 'uint256',
        },
      ],
      outputs: [{ type: 'bool' }],
    })
    const formatted = AbiItem.format(abiItem)
    expect(formatted).toMatchInlineSnapshot(
      `"function approve(address spender, uint256 amount) returns (bool)"`,
    )
  })
})

describe('from', () => {
  test('default', () => {
    {
      const abiItem = AbiItem.from({
        type: 'function',
        name: 'approve',
        stateMutability: 'nonpayable',
        inputs: [
          {
            name: 'spender',
            type: 'address',
          },
          {
            name: 'amount',
            type: 'uint256',
          },
        ],
        outputs: [{ type: 'bool' }],
      })
      expect(abiItem).toMatchInlineSnapshot(`
        {
          "hash": "0x095ea7b334ae44009aa867bfb386f5c3b4b443ac6f0ee573fa91c4608fbadfba",
          "inputs": [
            {
              "name": "spender",
              "type": "address",
            },
            {
              "name": "amount",
              "type": "uint256",
            },
          ],
          "name": "approve",
          "outputs": [
            {
              "type": "bool",
            },
          ],
          "stateMutability": "nonpayable",
          "type": "function",
        }
      `)
    }

    {
      const abiItem = AbiItem.from(
        'function approve(address spender, uint256 amount) returns (bool)',
      )
      expect(abiItem).toMatchInlineSnapshot(`
        {
          "hash": "0x095ea7b334ae44009aa867bfb386f5c3b4b443ac6f0ee573fa91c4608fbadfba",
          "inputs": [
            {
              "name": "spender",
              "type": "address",
            },
            {
              "name": "amount",
              "type": "uint256",
            },
          ],
          "name": "approve",
          "outputs": [
            {
              "type": "bool",
            },
          ],
          "stateMutability": "nonpayable",
          "type": "function",
        }
      `)
    }

    {
      const abiItem = AbiItem.from([
        'struct Foo { address owner; address spender; uint256 amount; }',
        'function approve(Foo foo) returns (bool)',
      ])
      expect(abiItem).toMatchInlineSnapshot(`
        {
          "hash": "0xe0ac316e47844d88260c3fd7bfe62c3348cee1a015524358c41abe32d0d91266",
          "inputs": [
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
          ],
          "name": "approve",
          "outputs": [
            {
              "type": "bool",
            },
          ],
          "stateMutability": "nonpayable",
          "type": "function",
        }
      `)
    }
  })

  test('options: prepare', () => {
    const abiItem = AbiItem.from(
      {
        type: 'function',
        name: 'approve',
        stateMutability: 'nonpayable',
        inputs: [
          {
            name: 'spender',
            type: 'address',
          },
          {
            name: 'amount',
            type: 'uint256',
          },
        ],
        outputs: [{ type: 'bool' }],
      },
      { prepare: false },
    )
    expect(abiItem).toMatchInlineSnapshot(`
      {
        "inputs": [
          {
            "name": "spender",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "approve",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })
})

describe('fromAbi', () => {
  test('default', () => {
    expect(AbiItem.fromAbi(wagmiContractConfig.abi, 'balanceOf'))
      .toMatchInlineSnapshot(`
      {
        "hash": "0x70a08231b98ef4ca268c9cc3f6b4590e4bfec28280db06bb5d45e689f2a360be",
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "balanceOf",
        "outputs": [
          {
            "name": "",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      }
    `)
  })

  test('behavior: prepare = false', () => {
    expect(
      AbiItem.fromAbi(wagmiContractConfig.abi, 'balanceOf', {
        prepare: false,
      }),
    ).toMatchInlineSnapshot(`
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "balanceOf",
        "outputs": [
          {
            "name": "",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      }
    `)
  })

  describe('behavior: data', () => {
    test('function', () => {
      const item = AbiItem.fromAbi(wagmiContractConfig.abi, 'approve')
      const data = AbiFunction.encodeData(item, [
        '0x0000000000000000000000000000000000000000',
        1n,
      ])
      expect(AbiItem.fromAbi(wagmiContractConfig.abi, data))
        .toMatchInlineSnapshot(`
        {
          "hash": "0x095ea7b334ae44009aa867bfb386f5c3b4b443ac6f0ee573fa91c4608fbadfba",
          "inputs": [
            {
              "name": "to",
              "type": "address",
            },
            {
              "name": "tokenId",
              "type": "uint256",
            },
          ],
          "name": "approve",
          "outputs": [],
          "stateMutability": "nonpayable",
          "type": "function",
        }
      `)
    })

    test('event', () => {
      const hash = AbiItem.getSignatureHash(
        AbiItem.fromAbi(seaportContractConfig.abi, 'CounterIncremented'),
      )
      expect(AbiItem.fromAbi(seaportContractConfig.abi, hash))
        .toMatchInlineSnapshot(`
        {
          "anonymous": false,
          "hash": "0x721c20121297512b72821b97f5326877ea8ecf4bb9948fea5bfcb6453074d37f",
          "inputs": [
            {
              "indexed": false,
              "name": "newCounter",
              "type": "uint256",
            },
            {
              "indexed": true,
              "name": "offerer",
              "type": "address",
            },
          ],
          "name": "CounterIncremented",
          "type": "event",
        }
      `)
    })

    test('error', () => {
      const selector = AbiItem.getSelector(
        AbiItem.fromAbi(seaportContractConfig.abi, 'BadSignatureV'),
      )
      expect(AbiItem.fromAbi(seaportContractConfig.abi, selector))
        .toMatchInlineSnapshot(`
        {
          "hash": "0x1f003d0ab3c21a082e88d5c936eb366321476aa1508b9238066e9f135aa38772",
          "inputs": [
            {
              "name": "v",
              "type": "uint8",
            },
          ],
          "name": "BadSignatureV",
          "type": "error",
        }
      `)
    })
  })

  test('no matching name', () => {
    expect(() =>
      AbiItem.fromAbi([] as readonly unknown[], 'balanceOf', {
        args: ['0x0000000000000000000000000000000000000000'],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI item with name "balanceOf" not found.]`,
    )
  })

  test('no matching data', () => {
    expect(() =>
      AbiItem.fromAbi([], '0xdeadbeef'),
    ).toThrowErrorMatchingInlineSnapshot(
      `[AbiItem.NotFoundError: ABI item with name "0xdeadbeef" not found.]`,
    )
  })

  test('behavior: overloads', () => {
    const abi = Abi.from([
      'function bar()',
      'function foo(bytes)',
      'function foo(uint256)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x30c8d1da93067416f4fed4bc024d665b120d7271f9d1000c7632a48d39765324",
        "inputs": [
          {
            "type": "bytes",
          },
        ],
        "name": "foo",
        "outputs": [],
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "foo",
            "outputs": [],
            "stateMutability": "nonpayable",
            "type": "function",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: no inputs', () => {
    const abi = Abi.from([
      'function bar()',
      'function foo()',
      'function foo(uint256)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0xc2985578b8f3b75f7dc66a767be2a4ef7d7c2224896a1c86e92ccf30bae678b7",
        "inputs": [],
        "name": "foo",
        "outputs": [],
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "foo",
            "outputs": [],
            "stateMutability": "nonpayable",
            "type": "function",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('overloads: no args', () => {
    const abi = Abi.from([
      'function bar()',
      'function foo(uint256)',
      'function foo()',
    ])
    const item = AbiItem.fromAbi(abi, 'foo')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0xc2985578b8f3b75f7dc66a767be2a4ef7d7c2224896a1c86e92ccf30bae678b7",
        "inputs": [],
        "name": "foo",
        "outputs": [],
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "foo",
            "outputs": [],
            "stateMutability": "nonpayable",
            "type": "function",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: different lengths without abi order define effect', () => {
    const abi = wagmiContractConfig.abi.filter(
      (abi) => abi.type === 'function' && abi.name === 'safeTransferFrom',
    )
    const shortArgs = [
      '0x0000000000000000000000000000000000000000',
      '0x0000000000000000000000000000000000000000',
      420n,
    ] as const
    const shortSnapshot = `
      {
        "hash": "0x42842e0eb38857a7775b4e7364b2775df7325074d088e7fb39590cd6281184ed",
        "inputs": [
          {
            "name": "from",
            "type": "address",
          },
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "safeTransferFrom",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `
    const longArgs = [
      '0x0000000000000000000000000000000000000000',
      '0x0000000000000000000000000000000000000000',
      420n,
      '0x0000000000000000000000000000000000000000',
    ] as const
    const longSnapshot = `
      {
        "hash": "0xb88d4fde60196325a28bb7f99a2582e0b46de55b18761e960c14ad7a32099465",
        "inputs": [
          {
            "name": "from",
            "type": "address",
          },
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "tokenId",
            "type": "uint256",
          },
          {
            "name": "_data",
            "type": "bytes",
          },
        ],
        "name": "safeTransferFrom",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `
    expect(
      AbiItem.fromAbi(abi, 'safeTransferFrom', {
        args: shortArgs,
      }),
    ).toMatchInlineSnapshot(shortSnapshot)
    expect(
      AbiItem.fromAbi(abi.reverse(), 'safeTransferFrom', {
        args: shortArgs,
      }),
    ).toMatchInlineSnapshot(shortSnapshot)

    expect(
      AbiItem.fromAbi(abi, 'safeTransferFrom', {
        args: longArgs,
      }),
    ).toMatchInlineSnapshot(longSnapshot)
    expect(
      AbiItem.fromAbi(abi.reverse(), 'safeTransferFrom', {
        args: longArgs,
      }),
    ).toMatchInlineSnapshot(longSnapshot)
  })

  test('behavior: overloads: different types', () => {
    const abi = Abi.from([
      'function mint()',
      'function mint(uint256)',
      'function mint(string)',
    ])
    const item = AbiItem.fromAbi(abi, 'mint')
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x1249c58b84ff771f36a0d1d2bf0b42e48832b1567c4213f113d3990903cea57d",
        "inputs": [],
        "name": "mint",
        "outputs": [],
        "overloads": [
          {
            "inputs": [
              {
                "type": "uint256",
              },
            ],
            "name": "mint",
            "outputs": [],
            "stateMutability": "nonpayable",
            "type": "function",
          },
          {
            "inputs": [
              {
                "type": "string",
              },
            ],
            "name": "mint",
            "outputs": [],
            "stateMutability": "nonpayable",
            "type": "function",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)

    const item_2 = AbiItem.fromAbi(abi, 'mint', {
      args: [420n],
    })
    expect(item_2).toMatchInlineSnapshot(`
      {
        "hash": "0xa0712d680358d64f694230b7cc0b277c73686bdf768385d55cd7c547d0ffd30e",
        "inputs": [
          {
            "type": "uint256",
          },
        ],
        "name": "mint",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)

    const item_3 = AbiItem.fromAbi(abi, 'mint', {
      args: ['foo'],
    })
    expect(item_3).toMatchInlineSnapshot(`
      {
        "hash": "0xd85d3d2718c3cc9b33ff08eede5eea8b009f9d6e830a4fb9f651e3174175a5a1",
        "inputs": [
          {
            "type": "string",
          },
        ],
        "name": "mint",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: array of sized type with a zero digit', () => {
    const abi = Abi.from(['function foo(bool x)', 'function foo(uint160[] x)'])
    const item = AbiItem.fromAbi(abi, 'foo', {
      args: [[1n, 2n]],
    })
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x7bde9aac82d6d2ebf4a41781f2948136bf4f6c8ebf8f4e48fef38fa1e84c8956",
        "inputs": [
          {
            "name": "x",
            "type": "uint160[]",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: fixed-length arrays', () => {
    const abi = Abi.from([
      'function foo(uint256[3] x)',
      'function foo(uint256[2] x)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo', {
      args: [[1n, 2n, 3n]],
    })
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x692ce76c55b41cf69172ef1ac912f391f409c4752ccbc07a9223c555ab216e8a",
        "inputs": [
          {
            "name": "x",
            "type": "uint256[3]",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: tuple object with array component', () => {
    const abi = Abi.from([
      'function foo((uint256[] a) x)',
      'function foo((uint256[] a, uint256 b) x)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo', {
      args: [{ a: [1n], b: 2n }],
    })
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x61457dec1afc1333188255223fb1db69745528cabbb7e205dbd87802866b7d4b",
        "inputs": [
          {
            "components": [
              {
                "name": "a",
                "type": "uint256[]",
              },
              {
                "name": "b",
                "type": "uint256",
              },
            ],
            "name": "x",
            "type": "tuple",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: tuple object keys in a different order', () => {
    const abi = Abi.from([
      'function foo((address a, string b) x)',
      'function foo((string a, string b) x)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo', {
      args: [{ b: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e', a: 'hello' }],
    })
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0xdd0b43b6d117718cd57f3e320a76cfbe273b4896ff11ecfa3da506a2d372773b",
        "inputs": [
          {
            "components": [
              {
                "name": "a",
                "type": "string",
              },
              {
                "name": "b",
                "type": "string",
              },
            ],
            "name": "x",
            "type": "tuple",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: tuple array wider than a field prefix', () => {
    const wideFirst = Abi.from([
      'function h((uint256, uint256) x)',
      'function h((uint256) x)',
    ])
    const shortFirst = Abi.from([
      'function h((uint256) x)',
      'function h((uint256, uint256) x)',
    ])

    // A wider array fits only the tuple with the same number of components.
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(wideFirst, 'h', { args: [[1n, 1n]] }),
      ),
    ).toBe('h((uint256,uint256))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(shortFirst, 'h', { args: [[1n, 1n]] }),
      ),
    ).toBe('h((uint256,uint256))')
    expect(
      AbiItem.getSignature(AbiItem.fromAbi(wideFirst, 'h', { args: [[1n]] })),
    ).toBe('h((uint256))')
    expect(
      AbiItem.getSignature(AbiItem.fromAbi(shortFirst, 'h', { args: [[1n]] })),
    ).toBe('h((uint256))')
  })

  test('behavior: overloads: nested tuple array wider than a field prefix', () => {
    const wideFirst = Abi.from([
      'function nest((uint256, (uint256, uint256), uint256) x)',
      'function nest((uint256, (uint256, uint256)) x)',
    ])
    const shortFirst = Abi.from([
      'function nest((uint256, (uint256, uint256)) x)',
      'function nest((uint256, (uint256, uint256), uint256) x)',
    ])

    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(wideFirst, 'nest', { args: [[1n, [2n, 3n], 4n]] }),
      ),
    ).toBe('nest((uint256,(uint256,uint256),uint256))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(shortFirst, 'nest', { args: [[1n, [2n, 3n], 4n]] }),
      ),
    ).toBe('nest((uint256,(uint256,uint256),uint256))')
  })

  test('behavior: overloads: named tuple object wider than a field prefix', () => {
    const longFirst = Abi.from([
      'function foo((uint256 a, uint256 b) x)',
      'function foo((uint256 a) x)',
    ])
    const shortFirst = Abi.from([
      'function foo((uint256 a) x)',
      'function foo((uint256 a, uint256 b) x)',
    ])

    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(longFirst, 'foo', { args: [{ a: 1n, b: 2n }] }),
      ),
    ).toBe('foo((uint256,uint256))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(shortFirst, 'foo', { args: [{ a: 1n, b: 2n }] }),
      ),
    ).toBe('foo((uint256,uint256))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(longFirst, 'foo', { args: [{ a: 1n }] }),
      ),
    ).toBe('foo((uint256))')
  })

  test('behavior: overloads: nested tuple object wider than a field prefix', () => {
    const wideFirst = Abi.from([
      'function foo((uint256 a, (uint256 x, uint256 y) b) s)',
      'function foo((uint256 a, (uint256 x) b) s)',
      'function bar((uint256 a, uint256 b)[] s)',
      'function bar((uint256 a)[] s)',
    ])
    const shortFirst = Abi.from([
      'function foo((uint256 a, (uint256 x) b) s)',
      'function foo((uint256 a, (uint256 x, uint256 y) b) s)',
      'function bar((uint256 a)[] s)',
      'function bar((uint256 a, uint256 b)[] s)',
    ])

    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(wideFirst, 'foo', {
          args: [{ a: 1n, b: { x: 2n, y: 3n } }],
        }),
      ),
    ).toBe('foo((uint256,(uint256,uint256)))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(shortFirst, 'foo', {
          args: [{ a: 1n, b: { x: 2n, y: 3n } }],
        }),
      ),
    ).toBe('foo((uint256,(uint256,uint256)))')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(wideFirst, 'bar', { args: [[{ a: 1n, b: 2n }]] }),
      ),
    ).toBe('bar((uint256,uint256)[])')
    expect(
      AbiItem.getSignature(
        AbiItem.fromAbi(shortFirst, 'bar', { args: [[{ a: 1n, b: 2n }]] }),
      ),
    ).toBe('bar((uint256,uint256)[])')
  })

  test('behavior: overloads: tuple', () => {
    const abi = Abi.from([
      'function foo(uint256 foo, (string a, string b, uint256 c) bar)',
      'function foo(uint256 foo, (string a, (string merp, string meep) b, address c) bar)',
    ])
    const item = AbiItem.fromAbi(abi, 'foo', {
      args: [
        420n,
        {
          a: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
          b: { merp: 'test', meep: 'test' },
          c: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
        },
      ],
    })
    expect(item).toMatchInlineSnapshot(`
      {
        "hash": "0x7994c7de29322475e8941809c4c1405aef16daab07153633b8863148687cb0c5",
        "inputs": [
          {
            "name": "foo",
            "type": "uint256",
          },
          {
            "components": [
              {
                "name": "a",
                "type": "string",
              },
              {
                "components": [
                  {
                    "name": "merp",
                    "type": "string",
                  },
                  {
                    "name": "meep",
                    "type": "string",
                  },
                ],
                "name": "b",
                "type": "tuple",
              },
              {
                "name": "c",
                "type": "address",
              },
            ],
            "name": "bar",
            "type": "tuple",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)
  })

  test('behavior: overloads: ambiguious types', () => {
    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(address)', 'function foo(bytes20)']),
        'foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo(bytes20)\`, and
      \`address\` in \`foo(address)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo(string)',
          'function foo(uint)',
          'function foo(address)',
        ]),
        'foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`address\` in \`foo(address)\`, and
      \`string\` in \`foo(string)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(
      AbiItem.fromAbi(
        Abi.from([
          'function foo(string)',
          'function foo(uint)',
          'function foo(address)',
        ]),
        'foo',
        {
          // 21 bytes (invalid address)
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251eee'],
        },
      ),
    ).toMatchInlineSnapshot(`
      {
        "hash": "0xf31a6969fc2f2e0b01964045ad21a28ad3ee38d276e1e6cf5b80124e63ba8190",
        "inputs": [
          {
            "type": "string",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)

    expect(
      AbiItem.fromAbi(
        Abi.from([
          'function foo(string)',
          'function foo(uint)',
          'function foo(address)',
        ]),
        'foo',
        {
          // non-hex (invalid address)
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251z'],
        },
      ),
    ).toMatchInlineSnapshot(`
      {
        "hash": "0xf31a6969fc2f2e0b01964045ad21a28ad3ee38d276e1e6cf5b80124e63ba8190",
        "inputs": [
          {
            "type": "string",
          },
        ],
        "name": "foo",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      }
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo(address)',
          'function foo(uint)',
          'function foo(string)',
        ]),
        'foo',
        {
          args: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`string\` in \`foo(string)\`, and
      \`address\` in \`foo(address)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo((address))', 'function foo((bytes20))']),
        'foo',
        {
          args: [['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo((bytes20))\`, and
      \`address\` in \`foo((address))\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo(string, (address))',
          'function foo(string, (bytes))',
        ]),
        'foo',
        {
          args: ['foo', ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes\` in \`foo(string,(bytes))\`, and
      \`address\` in \`foo(string,(address))\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(address[])', 'function foo(bytes20[])']),
        'foo',
        {
          args: [['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo(bytes20[])\`, and
      \`address\` in \`foo(address[])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(address[])', 'function foo(bytes20[])']),
        'foo',
        {
          args: [[]],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo(bytes20[])\`, and
      \`address\` in \`foo(address[])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(address[])', 'function foo(string[])']),
        'foo',
        {
          args: [[]],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`string\` in \`foo(string[])\`, and
      \`address\` in \`foo(address[])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(address[2])', 'function foo(bytes20[])']),
        'foo',
        {
          args: [
            [
              '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
              '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
            ],
          ],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo(bytes20[])\`, and
      \`address\` in \`foo(address[2])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo((address[] a))',
          'function foo((bytes20[] a))',
        ]),
        'foo',
        {
          args: [{ a: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'] }],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo((bytes20[]))\`, and
      \`address\` in \`foo((address[]))\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo((uint256), address[])',
          'function foo((uint256), bytes20[])',
        ]),
        'foo',
        {
          args: [[1n], ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes20\` in \`foo((uint256),bytes20[])\`, and
      \`address\` in \`foo((uint256),address[])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)
  })

  test('behavior: overloads: bytes32 vs bytes', () => {
    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function isValidSignature(bytes32 hash, bytes signature)',
          'function isValidSignature(bytes data, bytes signature)',
        ]),
        'isValidSignature',
        {
          args: [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
            '0x1234',
          ],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`bytes\` in \`isValidSignature(bytes,bytes)\`, and
      \`bytes32\` in \`isValidSignature(bytes32,bytes)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)
  })

  test('behavior: overloads: string vs bytes', () => {
    const results = (
      [
        ['bytes', 'string'],
        ['string', 'bytes'],
      ] as const
    ).map(([first, second]) => [
      AbiItem.format(
        AbiItem.fromAbi(
          Abi.from([`function foo(${first})`, `function foo(${second})`]),
          'foo',
          { args: ['hello'] },
        ),
      ),
      AbiItem.format(
        AbiItem.fromAbi(
          Abi.from([`function foo(${first}[])`, `function foo(${second}[])`]),
          'foo',
          { args: [['hello', 'world']] },
        ),
      ),
      AbiItem.format(
        AbiItem.fromAbi(
          Abi.from([`function foo((${first}))`, `function foo((${second}))`]),
          'foo',
          { args: [['hello']] },
        ),
      ),
    ])

    expect(results).toMatchInlineSnapshot(`
      [
        [
          "function foo(string)",
          "function foo(string[])",
          "function foo((string))",
        ],
        [
          "function foo(string)",
          "function foo(string[])",
          "function foo((string))",
        ],
      ]
    `)

    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(bytes)', 'function foo(string)']),
        'foo',
        { args: ['0x1234'] },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`string\` in \`foo(string)\`, and
      \`bytes\` in \`foo(bytes)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)
  })

  test('behavior: overloads: uint256 vs int256', () => {
    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(uint256 x)', 'function foo(int256 x)']),
        'foo',
        { args: [1n] },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`int256\` in \`foo(int256)\`, and
      \`uint256\` in \`foo(uint256)\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(
      AbiItem.fromAbi(
        Abi.from(['function foo(uint256 x)', 'function foo(int256 x)']),
        'foo',
        { args: [-1n] },
      ).inputs,
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "x",
          "type": "int256",
        },
      ]
    `)
  })

  test('behavior: overloads: uint256[] vs uint256[2]', () => {
    expect(() =>
      AbiItem.fromAbi(
        Abi.from(['function foo(uint256[] x)', 'function foo(uint256[2] x)']),
        'foo',
        { args: [[1n, 1n]] },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`uint256[2]\` in \`foo(uint256[2])\`, and
      \`uint256[]\` in \`foo(uint256[])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)

    expect(
      AbiItem.fromAbi(
        Abi.from(['function foo(uint256[] x)', 'function foo(uint256[2] x)']),
        'foo',
        { args: [[1n, 1n, 1n]] },
      ).inputs,
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "x",
          "type": "uint256[]",
        },
      ]
    `)
  })

  test('behavior: overloads: uint256[2][] vs uint256[][2]', () => {
    expect(() =>
      AbiItem.fromAbi(
        Abi.from([
          'function foo(uint256[2][] x)',
          'function foo(uint256[][2] x)',
        ]),
        'foo',
        {
          args: [
            [
              [1n, 1n],
              [1n, 1n],
            ],
          ],
        },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiItem.AmbiguityError: Found ambiguous types in overloaded ABI Items.

      \`uint256[]\` in \`foo(uint256[][2])\`, and
      \`uint256[2]\` in \`foo(uint256[2][])\`

      These types encode differently and cannot be distinguished at runtime.
      Remove one of the ambiguous items in the ABI.]
    `)
  })

  test('behavior: overloads: selector chooses one of two matches', () => {
    expect(
      AbiItem.fromAbi(
        Abi.from([
          'function isValidSignature(bytes32 hash, bytes signature)',
          'function isValidSignature(bytes data, bytes signature)',
        ]),
        '0x1626ba7e',
        {
          args: [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
            '0x1234',
          ],
        },
      ).inputs,
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "hash",
          "type": "bytes32",
        },
        {
          "name": "signature",
          "type": "bytes",
        },
      ]
    `)
  })

  describe('getAmbiguousTypes', () => {
    test('bytes', () => {
      expect(
        getAmbiguousTypes(
          AbiParameters.from('bytes32'),
          AbiParameters.from('bytes'),
          [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
          ],
        ),
      ).toMatchInlineSnapshot(`
        [
          "bytes32",
          "bytes",
        ]
      `)
    })

    test('integers', () => {
      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint256'),
          AbiParameters.from('int256'),
          [1n],
        ),
      ).toMatchInlineSnapshot(`
        [
          "uint256",
          "int256",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint256'),
          AbiParameters.from('uint128'),
          [69420n],
        ),
      ).toMatchInlineSnapshot(`
        [
          "uint256",
          "uint128",
        ]
      `)
    })

    test('string/address', () => {
      expect(
        getAmbiguousTypes(
          AbiParameters.from('string'),
          AbiParameters.from('address'),
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f2522'],
        ),
      ).toMatchInlineSnapshot(`
        [
          "string",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('string'),
          AbiParameters.from('address'),
          // 21 bytes (invalid address)
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f252223'],
        ),
      ).toBeUndefined()

      expect(
        getAmbiguousTypes(
          AbiParameters.from('(string)'),
          AbiParameters.from('(address)'),
          [['0xA0Cf798816D4b9b9866b5330EEa46a18382f2522']],
        ),
      ).toMatchInlineSnapshot(`
        [
          "string",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('(address)'),
          AbiParameters.from('(string)'),
          [['0xA0Cf798816D4b9b9866b5330EEa46a18382f2522']],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "string",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint, (string, (string))'),
          AbiParameters.from('uint, (string, (address))'),
          [69420n, ['lol', ['0xA0Cf798816D4b9b9866b5330EEa46a18382f2522']]],
        ),
      ).toMatchInlineSnapshot(`
        [
          "string",
          "address",
        ]
      `)
    })

    test('bytes/address', () => {
      expect(
        getAmbiguousTypes(
          AbiParameters.from('address'),
          AbiParameters.from('bytes20'),
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('bytes20'),
          AbiParameters.from('address'),
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        ),
      ).toMatchInlineSnapshot(`
        [
          "bytes20",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('address'),
          AbiParameters.from('bytes'),
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('bytes'),
          AbiParameters.from('address'),
          // 21 bytes (invalid address)
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251eee'],
        ),
      ).toBeUndefined()

      expect(
        getAmbiguousTypes(
          AbiParameters.from('bytes'),
          AbiParameters.from('address'),
          ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
        ),
      ).toMatchInlineSnapshot(`
        [
          "bytes",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('(address)'),
          AbiParameters.from('(bytes20)'),
          [['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint256, (address)'),
          AbiParameters.from('uint256, (bytes20)'),
          [69420n, ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)
      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint256, (string, (address))'),
          AbiParameters.from('uint256, (string, (bytes20))'),
          [69420n, ['foo', ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']]],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)
      expect(
        getAmbiguousTypes(
          AbiParameters.from('uint256, (string, (address, bytes))'),
          AbiParameters.from('uint256, (string, (bytes20, address))'),
          [
            123n,
            [
              'foo',
              [
                '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
                '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
              ],
            ],
          ],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)
    })

    test('arrays', () => {
      expect(
        getAmbiguousTypes(
          AbiParameters.from('address[]'),
          AbiParameters.from('bytes20[]'),
          [['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('address[]'),
          AbiParameters.from('bytes20[]'),
          [[]],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('string[2]'),
          AbiParameters.from('address[]'),
          [
            [
              '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
              '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
            ],
          ],
        ),
      ).toMatchInlineSnapshot(`
        [
          "string",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('(address[] a)'),
          AbiParameters.from('(bytes20[] a)'),
          [{ a: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'] }],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('string[]'),
          AbiParameters.from('address[]'),
          [['foo', 'bar']],
        ),
      ).toBeUndefined()

      expect(
        getAmbiguousTypes(
          AbiParameters.from('string[]'),
          AbiParameters.from('address[]'),
          [[]],
        ),
      ).toMatchInlineSnapshot(`
        [
          "string",
          "address",
        ]
      `)

      expect(
        getAmbiguousTypes(
          AbiParameters.from('address[][]'),
          AbiParameters.from('bytes20[][]'),
          [[['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e']]],
        ),
      ).toMatchInlineSnapshot(`
        [
          "address",
          "bytes20",
        ]
      `)
    })
  })

  describe.each([
    // array
    { arg: ['foo'], abiParameter: { type: 'string[]' }, expected: true },
    { arg: ['foo'], abiParameter: { type: 'string[1]' }, expected: true },
    { arg: [['foo']], abiParameter: { type: 'string[][]' }, expected: true },
    { arg: [['foo']], abiParameter: { type: 'string[][1]' }, expected: true },
    {
      arg: [1n],
      abiParameter: { type: 'uint256[]' },
      expected: true,
    },
    { arg: [1n], abiParameter: { type: 'uint160[]' }, expected: true },
    { arg: [1, 2], abiParameter: { type: 'int40[2]' }, expected: true },
    {
      arg: [1n, 2n, 3n],
      abiParameter: { type: 'uint256[2]' },
      expected: false,
    },
    { arg: [[1n]], abiParameter: { type: 'uint120[][]' }, expected: true },
    {
      arg: ['0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'],
      abiParameter: { type: 'bytes20[]' },
      expected: true,
    },
    {
      arg: [{ foo: 1n, bar: [{ baz: 1n }] }],
      abiParameter: {
        type: 'tuple[]',
        components: [
          { name: 'foo', type: 'uint256' },
          {
            name: 'bar',
            type: 'tuple[]',
            components: [{ name: 'baz', type: 'uint256' }],
          },
        ],
      },
      expected: true,
    },
    { arg: ['foo'], abiParameter: { type: 'string[test]' }, expected: false },
    { arg: [1], abiParameter: { type: 'uint69[]' }, expected: false },
    // address
    {
      arg: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
      abiParameter: { type: 'address' },
      expected: true,
    },
    {
      arg: 'A0Cf798816D4b9b9866b5330EEa46a18382f251e',
      abiParameter: { type: 'address' },
      expected: false,
    },
    { arg: 'test', abiParameter: { type: 'address' }, expected: false },
    // bool
    { arg: true, abiParameter: { type: 'bool' }, expected: true },
    { arg: false, abiParameter: { type: 'bool' }, expected: true },
    { arg: 'true', abiParameter: { type: 'bool' }, expected: false },
    // bytes
    { arg: 'foo', abiParameter: { type: 'bytes' }, expected: false },
    { arg: '0x1234', abiParameter: { type: 'bytes' }, expected: true },
    { arg: 'foo', abiParameter: { type: 'bytes32' }, expected: false },
    { arg: '0x1234', abiParameter: { type: 'bytes2' }, expected: true },
    { arg: '0x1234', abiParameter: { type: 'bytes4' }, expected: false },
    {
      arg: Bytes.fromString('foo'),
      abiParameter: { type: 'bytes3' },
      expected: true,
    },
    {
      arg: Bytes.fromString('foo'),
      abiParameter: { type: 'bytes4' },
      expected: false,
    },
    {
      arg: Bytes.fromString('foo'),
      abiParameter: { type: 'bytes' },
      expected: true,
    },
    { arg: 1, abiParameter: { type: 'bytes32' }, expected: false },
    // function
    { arg: 'foo', abiParameter: { type: 'function' }, expected: true },
    { arg: 1, abiParameter: { type: 'function' }, expected: false },
    // int
    { arg: 1, abiParameter: { type: 'int' }, expected: true },
    { arg: 1n, abiParameter: { type: 'int' }, expected: true },
    { arg: 1n, abiParameter: { type: 'int' }, expected: true },
    { arg: 1, abiParameter: { type: 'uint' }, expected: true },
    { arg: 1n, abiParameter: { type: 'uint' }, expected: true },
    { arg: 1n, abiParameter: { type: 'uint' }, expected: true },
    { arg: 2n ** 256n - 1n, abiParameter: { type: 'uint' }, expected: true },
    { arg: 2n ** 256n, abiParameter: { type: 'uint' }, expected: false },
    { arg: -(2n ** 255n), abiParameter: { type: 'int' }, expected: true },
    { arg: 2n ** 255n, abiParameter: { type: 'int' }, expected: false },
    { arg: 1, abiParameter: { type: 'int256' }, expected: true },
    { arg: 1, abiParameter: { type: 'uint256' }, expected: true },
    { arg: 1, abiParameter: { type: 'int69' }, expected: false },
    { arg: 1, abiParameter: { type: 'uint69' }, expected: false },
    { arg: -129, abiParameter: { type: 'int8' }, expected: false },
    { arg: -128, abiParameter: { type: 'int8' }, expected: true },
    { arg: 127, abiParameter: { type: 'int8' }, expected: true },
    { arg: 128, abiParameter: { type: 'int8' }, expected: false },
    { arg: -1n, abiParameter: { type: 'uint8' }, expected: false },
    { arg: 0n, abiParameter: { type: 'uint8' }, expected: true },
    { arg: 255n, abiParameter: { type: 'uint8' }, expected: true },
    { arg: 256n, abiParameter: { type: 'uint8' }, expected: false },
    { arg: 2n ** 256n - 1n, abiParameter: { type: 'uint256' }, expected: true },
    { arg: 2n ** 256n, abiParameter: { type: 'uint256' }, expected: false },
    { arg: -(2n ** 255n), abiParameter: { type: 'int256' }, expected: true },
    {
      arg: -(2n ** 255n) - 1n,
      abiParameter: { type: 'int256' },
      expected: false,
    },
    { arg: Number.NaN, abiParameter: { type: 'uint256' }, expected: false },
    {
      arg: Number.POSITIVE_INFINITY,
      abiParameter: { type: 'uint256' },
      expected: false,
    },
    { arg: 1.5, abiParameter: { type: 'uint256' }, expected: false },
    {
      arg: Number.MAX_SAFE_INTEGER + 1,
      abiParameter: { type: 'uint256' },
      expected: true,
    },
    // string
    { arg: 'foo', abiParameter: { type: 'string' }, expected: true },
    { arg: 1, abiParameter: { type: 'string' }, expected: false },
    // tuple
    {
      arg: { bar: 1, baz: 'test' },
      abiParameter: {
        name: 'foo',
        type: 'tuple',
        components: [
          { name: 'bar', type: 'uint256' },
          { name: 'baz', type: 'string' },
        ],
      },
      expected: true,
    },
    {
      arg: [1, 'test'],
      abiParameter: {
        name: 'foo',
        type: 'tuple',
        components: [
          { name: 'bar', type: 'uint256' },
          { name: 'baz', type: 'string' },
        ],
      },
      expected: true,
    },
    {
      arg: { bar: ['test'] },
      abiParameter: {
        name: 'foo',
        type: 'tuple',
        components: [
          {
            name: 'bar',
            type: 'tuple',
            components: [{ name: 'baz', type: 'string' }],
          },
        ],
      },
      expected: true,
    },
    {
      arg: {},
      abiParameter: {
        name: 'foo',
        type: 'tuple',
        components: [
          { name: 'bar', type: 'uint256' },
          { name: 'baz', type: 'uint256' },
        ],
      },
      expected: false,
    },
    {
      arg: [1, 'test', true],
      abiParameter: {
        name: 'foo',
        type: 'tuple',
        components: [
          { name: 'bar', type: 'uint256' },
          { name: 'baz', type: 'string' },
        ],
      },
      expected: false,
    },
  ] as {
    arg: unknown
    abiParameter: AbiParameters.Parameter
    expected: boolean
  }[])(
    'isArgOfType($arg, $abiParameter)',
    ({ arg, abiParameter, expected }) => {
      test(`isArgOfType: returns ${expected}`, () => {
        expect(isArgOfType(arg, abiParameter)).toEqual(expected)
      })
    },
  )
})

describe('getSelector', () => {
  test('creates function signature', () => {
    expect(AbiItem.getSelector('_compound(uint256,uint256,uint256)')).toEqual(
      '0xf4fbb312',
    )
    expect(
      AbiItem.getSelector(
        'function _compound(uint256 a, uint256 b, uint256 c)',
      ),
    ).toEqual('0xf4fbb312')
    expect(AbiItem.getSelector('function ownerOf(uint256 tokenId)')).toEqual(
      '0x6352211e',
    )
    expect(AbiItem.getSelector('ownerOf(uint256)')).toEqual('0x6352211e')
    expect(
      AbiItem.getSelector('processInvestment(address,uint256,bool)'),
    ).toEqual('0xcf4b8f61')
    expect(AbiItem.getSelector('processAccount(uint256 , address )')).toEqual(
      '0x73933128',
    )
    expect(AbiItem.getSelector('claimed()')).toEqual('0xe834a834')
    expect(AbiItem.getSelector('function claimed()')).toEqual('0xe834a834')
  })

  test('behavior: expands `uint` and `int` aliases', () => {
    expect(
      AbiItem.getSelector('function transfer(address to, uint amount)'),
    ).toEqual('0xa9059cbb')
    expect(
      AbiItem.getSelector({
        inputs: [
          { name: 'to', type: 'address' },
          { name: 'amount', type: 'uint' },
        ],
        name: 'transfer',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      }),
    ).toEqual('0xa9059cbb')
  })

  test('behavior: whitespace', () => {
    expect([
      AbiItem.getSelector('function ownerOf(\n  uint256 tokenId\n)'),
      AbiItem.getSelector('function\townerOf(uint256\ttokenId)'),
      AbiItem.getSelector('function ownerOf(\r\n  uint256 tokenId\r\n)'),
      AbiItem.getSelector('function ownerOf(uint256\u00a0tokenId)'),
      AbiItem.getSelector(
        'event Transfer(\n  address indexed from,\n  address indexed to,\n  uint256 value\n)',
      ),
    ]).toMatchInlineSnapshot(`
      [
        "0x6352211e",
        "0x6352211e",
        "0x6352211e",
        "0x6352211e",
        "0xddf252ad",
      ]
    `)
  })

  test('creates function signature from `AbiFunction`', () => {
    expect(
      AbiItem.getSelector({
        name: '_compound',
        type: 'function',
        inputs: [
          { name: 'a', type: 'uint256' },
          { name: 'b', type: 'uint256' },
          { name: 'c', type: 'uint256' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('0xf4fbb312')

    expect(
      AbiItem.getSelector({
        name: '_compound',
        type: 'function',
        inputs: [
          { name: '', type: 'uint256' },
          { name: '', type: 'uint256' },
          { name: '', type: 'uint256' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('0xf4fbb312')

    expect(
      AbiItem.getSelector({
        name: 'ownerOf',
        type: 'function',
        inputs: [{ name: 'tokenId', type: 'uint256' }],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('0x6352211e')

    expect(
      AbiItem.getSelector({
        name: 'ownerOf',
        type: 'function',
        inputs: [{ name: '', type: 'uint256' }],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('0x6352211e')

    expect(
      AbiItem.getSelector({
        name: 'processInvestment',
        type: 'function',
        inputs: [
          { name: '', type: 'address' },
          { name: '', type: 'uint256' },
          { name: '', type: 'bool' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('0xcf4b8f61')

    expect(
      AbiItem.getSelector({
        name: 'processAccount',
        type: 'function',
        inputs: [
          { name: '', type: 'uint256' },
          { name: '', type: 'address' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('0x73933128')

    expect(
      AbiItem.getSelector({
        name: 'claimed',
        type: 'function',
        inputs: [],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('0xe834a834')

    expect(
      AbiItem.getSelector({
        inputs: [
          {
            components: [
              {
                name: 'position',
                type: 'uint64',
              },
              {
                name: 'owner',
                type: 'address',
              },
              {
                name: 'color',
                type: 'uint8',
              },
              {
                name: 'life',
                type: 'uint8',
              },
            ],
            name: 'cells',
            type: 'tuple[]',
          },
        ],
        name: 'forceSimpleCells',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      }),
    ).toEqual('0xd703f50a')
  })
})

describe('getSignature', () => {
  test('behavior: `tuple` keyword', () => {
    // `tuple(...)` is the same type as `(...)`.
    expect([
      AbiItem.getSignature('f(tuple(uint256),uint256)'),
      AbiItem.getSignature('function f(tuple(uint256,tuple(bool)) a)'),
      AbiItem.getSelector('f(tuple(uint256))') ===
        AbiItem.getSelector('f((uint256))'),
    ]).toMatchInlineSnapshot(`
      [
        "f((uint256),uint256)",
        "f((uint256,(bool)))",
        true,
      ]
    `)
  })

  test('creates function signature', () => {
    expect(AbiItem.getSignature('_compound(uint256,uint256,uint256)')).toEqual(
      '_compound(uint256,uint256,uint256)',
    )
    expect(
      AbiItem.getSignature(
        'function _compound(uint256 a, uint256 b, uint256 c)',
      ),
    ).toEqual('_compound(uint256,uint256,uint256)')
    expect(AbiItem.getSignature('function ownerOf(uint256 tokenId)')).toEqual(
      'ownerOf(uint256)',
    )
    expect(AbiItem.getSignature('ownerOf(uint256)')).toEqual('ownerOf(uint256)')
    expect(
      AbiItem.getSignature('processInvestment(address,uint256,bool)'),
    ).toEqual('processInvestment(address,uint256,bool)')
    expect(AbiItem.getSignature('processAccount(uint256 , address)')).toEqual(
      'processAccount(uint256,address)',
    )
    expect(AbiItem.getSignature('claimed()')).toEqual('claimed()')
    expect(AbiItem.getSignature('function claimed()')).toEqual('claimed()')
    expect(AbiItem.getSignature(erc20Abi, 'approve')).toEqual(
      'approve(address,uint256)',
    )
  })

  test('creates function signature from `AbiFunction`', () => {
    expect(
      AbiItem.getSignature({
        name: '_compound',
        type: 'function',
        inputs: [
          { name: 'a', type: 'uint256' },
          { name: 'b', type: 'uint256' },
          { name: 'c', type: 'uint256' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('_compound(uint256,uint256,uint256)')

    expect(
      AbiItem.getSignature({
        name: 'ownerOf',
        type: 'function',
        inputs: [{ name: 'tokenId', type: 'uint256' }],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('ownerOf(uint256)')

    expect(
      AbiItem.getSignature({
        name: 'ownerOf',
        type: 'function',
        inputs: [{ name: '', type: 'uint256' }],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('ownerOf(uint256)')

    expect(
      AbiItem.getSignature({
        name: 'processInvestment',
        type: 'function',
        inputs: [
          { name: '', type: 'address' },
          { name: '', type: 'uint256' },
          { name: '', type: 'bool' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('processInvestment(address,uint256,bool)')

    expect(
      AbiItem.getSignature({
        name: 'processAccount',
        type: 'function',
        inputs: [
          { name: '', type: 'uint256' },
          { name: '', type: 'address' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual('processAccount(uint256,address)')

    expect(
      AbiItem.getSignature({
        name: 'claimed',
        type: 'function',
        inputs: [],
        outputs: [],
        stateMutability: 'view',
      }),
    ).toEqual('claimed()')

    expect(
      AbiItem.getSignature({
        inputs: [
          {
            components: [
              {
                name: 'position',
                type: 'uint64',
              },
              {
                name: 'owner',
                type: 'address',
              },
              {
                name: 'color',
                type: 'uint8',
              },
              {
                name: 'life',
                type: 'uint8',
              },
            ],

            name: 'cells',
            type: 'tuple[]',
          },
        ],
        name: 'forceSimpleCells',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      }),
    ).toEqual('forceSimpleCells((uint64,address,uint8,uint8)[])')

    expect(
      AbiItem.getSignature({
        inputs: [
          { name: 'name', type: 'string' },
          { name: 'symbol', type: 'string' },
          { name: 'editionSize', type: 'uint64' },
          { name: 'royaltyBPS', type: 'uint16' },
          {
            name: 'fundsRecipient',
            type: 'address',
          },
          { name: 'defaultAdmin', type: 'address' },
          {
            components: [
              {
                name: 'publicSalePrice',
                type: 'uint104',
              },
              {
                name: 'maxSalePurchasePerAddress',
                type: 'uint32',
              },
              { name: 'publicSaleStart', type: 'uint64' },
              { name: 'publicSaleEnd', type: 'uint64' },
              { name: 'presaleStart', type: 'uint64' },
              { name: 'presaleEnd', type: 'uint64' },
              {
                name: 'presaleMerkleRoot',
                type: 'bytes32',
              },
            ],

            name: 'saleConfig',
            type: 'tuple',
          },
          { name: 'description', type: 'string' },
          { name: 'animationURI', type: 'string' },
          { name: 'imageURI', type: 'string' },
        ],
        name: 'createEdition',
        outputs: [{ name: '', type: 'address' }],
        stateMutability: 'nonpayable',
        type: 'function',
      }),
    ).toEqual(
      'createEdition(string,string,uint64,uint16,address,address,(uint104,uint32,uint64,uint64,uint64,uint64,bytes32),string,string,string)',
    )

    expect(
      AbiItem.getSignature({
        inputs: [
          {
            name: 't',
            type: 'address',
          },
          {
            name: 'ah',
            type: 'address',
          },
          {
            name: '_owner',
            type: 'address',
          },
          {
            components: [
              {
                name: 'maxBid',
                type: 'uint256',
              },
              {
                name: 'minBid',
                type: 'uint256',
              },
              {
                name: 'bidWindow',
                type: 'uint256',
              },
              {
                name: 'tip',
                type: 'uint256',
              },
              {
                name: 'receiver',
                type: 'address',
              },
            ],

            name: 'cfg',
            type: 'tuple',
          },
        ],
        name: 'clone',
        outputs: [
          {
            name: '',
            type: 'address',
          },
        ],
        stateMutability: 'payable',
        type: 'function',
      }),
    ).toEqual(
      'clone(address,address,address,(uint256,uint256,uint256,uint256,address))',
    )

    expect(
      AbiItem.getSignature({
        inputs: [
          { name: 'payer', type: 'address' },
          { name: 'recipient', type: 'address' },
          { name: 'tokenAmount', type: 'uint256' },
          { name: 'tokenAddress', type: 'address' },
          { name: 'startTime', type: 'uint256' },
          { name: 'stopTime', type: 'uint256' },
          { name: 'nonce', type: 'uint8' },
        ],
        name: 'createStream',
        outputs: [{ name: 'stream', type: 'address' }],
        stateMutability: 'nonpayable',
        type: 'function',
      }),
    ).toEqual(
      'createStream(address,address,uint256,address,uint256,uint256,uint8)',
    )
  })

  test('creates event signature', () => {
    expect(
      AbiItem.getSignature('Transfer(address,address,uint256)'),
    ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')
    expect(
      AbiItem.getSignature(
        'Transfer(address indexed from, address indexed to, uint256 amount)',
      ),
    ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')
    expect(
      AbiItem.getSignature(
        'event Transfer(address indexed from, address indexed to, uint256 amount)',
      ),
    ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')
    expect(AbiItem.getSignature('drawNumber()')).toMatchInlineSnapshot(
      '"drawNumber()"',
    )
    expect(AbiItem.getSignature('drawNumber( )')).toMatchInlineSnapshot(
      '"drawNumber()"',
    )
    expect(
      AbiItem.getSignature(
        'ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)',
      ),
    ).toMatchInlineSnapshot(
      '"ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)"',
    )
    expect(
      AbiItem.getSignature(
        'ProcessedAccountDividendTracker(uint256 indexed foo, uint256 indexed bar, uint256 baz, uint256 a, bool b, uint256 c, address d)',
      ),
    ).toMatchInlineSnapshot(
      '"ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)"',
    )
    expect(
      AbiItem.getSignature('BlackListMultipleAddresses(address[], bool)'),
    ).toMatchInlineSnapshot('"BlackListMultipleAddresses(address[],bool)"')
    expect(AbiItem.getSignature('checkBatch(bytes)')).toMatchInlineSnapshot(
      '"checkBatch(bytes)"',
    )
    expect(
      AbiItem.getSignature(
        'Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)',
      ),
    ).toMatchInlineSnapshot('"Approval(address,address,uint256)"')
    expect(
      AbiItem.getSignature(
        'ApprovalForAll(address indexed owner, address indexed operator, bool approved)',
      ),
    ).toMatchInlineSnapshot('"ApprovalForAll(address,address,bool)"')
  })

  test('creates event signature for `AbiEvent`', () => {
    expect(
      AbiItem.getSignature({
        name: 'Transfer',
        type: 'event',
        inputs: [
          { name: 'address', type: 'address', indexed: true },
          { name: 'address', type: 'address', indexed: true },
          { name: 'uint256', type: 'uint256', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')

    expect(
      AbiItem.getSignature({
        name: 'Transfer',
        type: 'event',
        inputs: [
          { name: 'from', type: 'address', indexed: true },
          { name: 'to', type: 'address', indexed: true },
          { name: 'amount', type: 'uint256', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')

    expect(
      AbiItem.getSignature({
        name: 'drawNumber',
        type: 'event',
        inputs: [],
      }),
    ).toMatchInlineSnapshot('"drawNumber()"')

    expect(
      AbiItem.getSignature({
        name: 'drawNumber',
        type: 'event',
        inputs: [],
      }),
    ).toMatchInlineSnapshot('"drawNumber()"')

    expect(
      AbiItem.getSignature({
        name: 'ProcessedAccountDividendTracker',
        type: 'event',
        inputs: [
          { name: 'uint256', type: 'uint256', indexed: false },
          { name: 'uint256', type: 'uint256', indexed: false },
          { name: 'uint256', type: 'uint256', indexed: false },
          { name: 'uint256', type: 'uint256', indexed: false },
          { name: 'bool', type: 'bool', indexed: false },
          { name: 'uint256', type: 'uint256', indexed: false },
          { name: 'address', type: 'address', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot(
      '"ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)"',
    )

    expect(
      AbiItem.getSignature({
        name: 'ProcessedAccountDividendTracker',
        type: 'event',
        inputs: [
          { name: 'foo', type: 'uint256', indexed: true },
          { name: 'bar', type: 'uint256', indexed: true },
          { name: 'baz', type: 'uint256', indexed: false },
          { name: 'a', type: 'uint256', indexed: false },
          { name: 'b', type: 'bool', indexed: false },
          { name: 'c', type: 'uint256', indexed: false },
          { name: 'd', type: 'address', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot(
      '"ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)"',
    )

    expect(
      AbiItem.getSignature({
        name: 'BlackListMultipleAddresses',
        type: 'event',
        inputs: [
          { name: 'addresses', type: 'address[]', indexed: false },
          { name: 'isBlackListed', type: 'bool', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot('"BlackListMultipleAddresses(address[],bool)"')

    expect(
      AbiItem.getSignature({
        name: 'checkBatch',
        type: 'event',
        inputs: [{ name: '', type: 'bytes', indexed: false }],
      }),
    ).toMatchInlineSnapshot('"checkBatch(bytes)"')

    expect(
      AbiItem.getSignature({
        name: 'Approval',
        type: 'event',
        inputs: [
          { name: 'owner', type: 'address', indexed: true },
          { name: 'approved', type: 'address', indexed: true },
          { name: 'tokenId', type: 'uint256', indexed: true },
        ],
      }),
    ).toMatchInlineSnapshot('"Approval(address,address,uint256)"')

    expect(
      AbiItem.getSignature({
        name: 'ApprovalForAll',
        type: 'event',
        inputs: [
          { name: 'owner', type: 'address', indexed: true },
          { name: 'operator', type: 'address', indexed: true },
          { name: 'approved', type: 'bool', indexed: false },
        ],
      }),
    ).toMatchInlineSnapshot('"ApprovalForAll(address,address,bool)"')

    expect(
      AbiItem.getSignature({
        anonymous: false,
        inputs: [
          {
            indexed: false,

            name: 'smolRecipeId',
            type: 'uint256',
          },
          {
            components: [
              {
                components: [
                  {
                    name: 'background',
                    type: 'uint24',
                  },
                  { name: 'body', type: 'uint24' },
                  { name: 'clothes', type: 'uint24' },
                  { name: 'mouth', type: 'uint24' },
                  { name: 'glasses', type: 'uint24' },
                  { name: 'hat', type: 'uint24' },
                  { name: 'hair', type: 'uint24' },
                  { name: 'skin', type: 'uint24' },
                  { name: 'gender', type: 'uint8' },
                  { name: 'headSize', type: 'uint8' },
                ],

                name: 'smol',
                type: 'tuple',
              },
              { name: 'exists', type: 'bool' },
              {
                name: 'smolInputAmount',
                type: 'uint8',
              },
            ],
            indexed: false,

            name: 'smolData',
            type: 'tuple',
          },
        ],
        name: 'SmolRecipeAdded',
        type: 'event',
      }),
    ).toMatchInlineSnapshot(
      '"SmolRecipeAdded(uint256,((uint24,uint24,uint24,uint24,uint24,uint24,uint24,uint24,uint8,uint8),bool,uint8))"',
    )
  })

  describe('normalizeSignature', () => {
    test('foo()', () => {
      expect(normalizeSignature('foo()')).toBe('foo()')
    })

    test('bar(uint foo)', () => {
      expect(normalizeSignature('bar(uint foo)')).toBe('bar(uint256)')
    })

    test('processAccount(uint256 , address )', () => {
      expect(normalizeSignature('processAccount(uint256 , address )')).toBe(
        'processAccount(uint256,address)',
      )
    })

    test('function bar()', () => {
      expect(normalizeSignature('function bar()')).toBe('bar()')
    })

    test('function bar()', () => {
      expect(normalizeSignature('function  bar( )')).toBe('bar()')
    })

    test('event Bar()', () => {
      expect(normalizeSignature('event Bar()')).toBe('Bar()')
    })

    test('leading space after opening parenthesis', () => {
      expect(normalizeSignature('function foo( uint256 a )')).toBe(
        'foo(uint256)',
      )
      expect(normalizeSignature('foo( uint256 a, address b)')).toBe(
        'foo(uint256,address)',
      )
      expect(
        normalizeSignature(
          'event Transfer( address indexed from, address indexed to, uint256 value)',
        ),
      ).toBe('Transfer(address,address,uint256)')
      expect(normalizeSignature('function foo(( uint256 a, bool b) c)')).toBe(
        'foo((uint256,bool))',
      )
      expect(
        normalizeSignature('function foo( ( uint256 a, bool b)[] c)'),
      ).toBe('foo((uint256,bool)[])')
    })

    test('behavior: whitespace before the parameter list', () => {
      expect(
        [
          'function transfer (address to, uint256 amount)',
          'function transfer  (address to, uint256 amount)',
          'function transfer\n(address to, uint256 amount)',
          'function transfer\u00a0(address to, uint256 amount)',
          'transfer (address,uint256)',
          'function totalSupply ()',
          'event Transfer (address indexed from, address indexed to, uint256 value)',
          'error Foo (uint256 a)',
        ].map(normalizeSignature),
      ).toMatchInlineSnapshot(`
        [
          "transfer(address,uint256)",
          "transfer(address,uint256)",
          "transfer(address,uint256)",
          "transfer(address,uint256)",
          "transfer(address,uint256)",
          "totalSupply()",
          "Transfer(address,address,uint256)",
          "Foo(uint256)",
        ]
      `)
    })

    test('behavior: whitespace', () => {
      expect([
        normalizeSignature('function ownerOf(\n  uint256 tokenId\n)'),
        normalizeSignature('function\townerOf(uint256 tokenId)'),
        normalizeSignature('function transfer(address\tto, uint256\tamount)'),
        normalizeSignature('function ownerOf(\r\n  uint256 tokenId\r\n)'),
        normalizeSignature(
          'event Transfer(\n  address indexed from,\n  address indexed to,\n  uint256 value\n)',
        ),
        normalizeSignature(`
          function execute(
            (address target, (bool x, bytes y)[] inner)[2] calls,
            uint256 salt
          )
        `),
        ...['\v', '\f', '\u00a0', '\u2003', '\u2028', '\u2029', '\ufeff'].map(
          (space) =>
            normalizeSignature(
              `event Transfer(address${space}indexed${space}from,${space}uint256${space}value)`,
            ),
        ),
      ]).toMatchInlineSnapshot(`
        [
          "ownerOf(uint256)",
          "ownerOf(uint256)",
          "transfer(address,uint256)",
          "ownerOf(uint256)",
          "Transfer(address,address,uint256)",
          "execute((address,(bool,bytes)[])[2],uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
          "Transfer(address,uint256)",
        ]
      `)
    })

    test('function bar(uint foo)', () => {
      expect(normalizeSignature('function bar(uint foo)')).toBe('bar(uint256)')
    })

    test('function bar(uint foo, address baz)', () => {
      expect(normalizeSignature('function bar(uint foo, address baz)')).toBe(
        'bar(uint256,address)',
      )
    })

    test('event Barry(uint foo)', () => {
      expect(normalizeSignature('event Barry(uint foo)')).toBe('Barry(uint256)')
    })

    test('Barry(uint indexed foo)', () => {
      expect(normalizeSignature('Barry(uint indexed foo)')).toBe(
        'Barry(uint256)',
      )
    })

    test('event Barry(uint indexed foo)', () => {
      expect(normalizeSignature('event Barry(uint indexed foo)')).toBe(
        'Barry(uint256)',
      )
    })

    test('function _compound(uint256 a, uint256 b, uint256 c)', () => {
      expect(
        normalizeSignature(
          'function _compound(uint256 a, uint256 b, uint256 c)',
        ),
      ).toBe('_compound(uint256,uint256,uint256)')
    })

    test('bar(uint foo, (uint baz))', () => {
      expect(normalizeSignature('bar(uint foo, (uint baz))')).toBe(
        'bar(uint256,(uint256))',
      )
    })

    test('bar(uint foo, (uint baz, bool x))', () => {
      expect(normalizeSignature('bar(uint foo, (uint baz, bool x))')).toBe(
        'bar(uint256,(uint256,bool))',
      )
    })

    test('bar(uint foo, (uint baz, bool x) foo)', () => {
      expect(normalizeSignature('bar(uint foo, (uint baz, bool x) foo)')).toBe(
        'bar(uint256,(uint256,bool))',
      )
    })

    test('bar(uint[] foo, (uint baz, bool x))', () => {
      expect(normalizeSignature('bar(uint[] foo, (uint baz, bool x))')).toBe(
        'bar(uint256[],(uint256,bool))',
      )
    })

    test('bar(uint[] foo, (uint baz, bool x)[])', () => {
      expect(normalizeSignature('bar(uint[] foo, (uint baz, bool x)[])')).toBe(
        'bar(uint256[],(uint256,bool)[])',
      )
    })

    test('foo(uint bar)', () => {
      expect(normalizeSignature('foo(uint bar) payable returns (uint)')).toBe(
        'foo(uint256)',
      )
    })

    test('function submitBlocksWithCallbacks(bool isDataCompressed, bytes calldata data, ((uint16,(uint16,uint16,uint16,bytes)[])[], address[])  calldata config)', () => {
      expect(
        normalizeSignature(
          'function submitBlocksWithCallbacks(bool isDataCompressed, bytes calldata data, ((uint16,(uint16,uint16,uint16,bytes)[])[], address[])  calldata config)',
        ),
      ).toBe(
        'submitBlocksWithCallbacks(bool,bytes,((uint16,(uint16,uint16,uint16,bytes)[])[],address[]))',
      )
    })

    test('function createEdition(string name, string symbol, uint64 editionSize, uint16 royaltyBPS, address fundsRecipient, address defaultAdmin, (uint104 publicSalePrice, uint32 maxSalePurchasePerAddress, uint64 publicSaleStart, uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig, string description, string animationURI, string imageURI) returns (address)', () => {
      expect(
        normalizeSignature(
          'function createEdition(string name, string symbol, uint64 editionSize, uint16 royaltyBPS, address fundsRecipient, address defaultAdmin, (uint104 publicSalePrice, uint32 maxSalePurchasePerAddress, uint64 publicSaleStart, uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig, string description, string animationURI, string imageURI) returns (address)',
        ),
      ).toBe(
        'createEdition(string,string,uint64,uint16,address,address,(uint104,uint32,uint64,uint64,uint64,uint64,bytes32),string,string,string)',
      )
    })

    test('trim spaces', () => {
      expect(
        normalizeSignature(
          'function  createEdition(string  name,string symbol,   uint64 editionSize  , uint16   royaltyBPS,     address     fundsRecipient,   address    defaultAdmin, ( uint104   publicSalePrice  ,   uint32 maxSalePurchasePerAddress, uint64 publicSaleStart,   uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig , string description, string animationURI, string imageURI ) returns (address)',
        ),
      ).toBe(
        'createEdition(string,string,uint64,uint16,address,address,(uint104,uint32,uint64,uint64,uint64,uint64,bytes32),string,string,string)',
      )
    })

    test('expands `uint` and `int` aliases', () => {
      expect(
        normalizeSignature('function transfer(address to, uint amount)'),
      ).toBe('transfer(address,uint256)')
      expect(
        normalizeSignature(
          'function foo(int a, uint[] b, (uint c, int[2] d)[] e)',
        ),
      ).toBe('foo(int256,uint256[],(uint256,int256[2])[])')
      expect(
        normalizeSignature('function foo(uint8 a, int128 b, uint256 c)'),
      ).toBe('foo(uint8,int128,uint256)')
      expect(
        normalizeSignature(
          'event uint(uint indexed int, int[2][] indexed uints, ((uint a, int[] b)[] c) d)',
        ),
      ).toBe('uint(uint256,int256[2][],((uint256,int256[])[]))')
    })

    test('error: invalid signatures', () => {
      expect(() =>
        normalizeSignature('bar'),
      ).toThrowErrorMatchingInlineSnapshot(
        '[BaseError: Unable to normalize signature.]',
      )

      expect(() =>
        normalizeSignature('bar(uint foo'),
      ).toThrowErrorMatchingInlineSnapshot(
        '[BaseError: Unable to normalize signature.]',
      )

      expect(() =>
        normalizeSignature('baruint foo)'),
      ).toThrowErrorMatchingInlineSnapshot(
        '[BaseError: Unable to normalize signature.]',
      )

      expect(() =>
        normalizeSignature('bar(uint foo, (uint baz)'),
      ).toThrowErrorMatchingInlineSnapshot(
        '[BaseError: Unable to normalize signature.]',
      )
    })
  })
})

describe('getSignatureHash', () => {
  test('behavior: expands `uint` and `int` aliases', () => {
    expect(
      AbiItem.getSignatureHash(
        'event Transfer(address indexed from, address indexed to, uint value)',
      ),
    ).toMatchInlineSnapshot(
      `"0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"`,
    )
  })

  test('behavior: caches by normalized signature', () => {
    Caches.clear()
    const hash = AbiItem.getSignatureHash('function ownerOf(uint256 tokenId)')
    expect(
      AbiItem.getSignatureHash({
        inputs: [{ name: 'id', type: 'uint256' }],
        name: 'ownerOf',
        outputs: [],
        stateMutability: 'view',
        type: 'function',
      }),
    ).toBe(hash)
    expect([...caches.signatureHash]).toMatchInlineSnapshot(`
      [
        [
          "ownerOf(uint256)",
          "0x6352211e6566aa027e75ac9dbf2423197fbd9b82b9d981a3ab367d355866aa1c",
        ],
      ]
    `)
  })

  test('behavior: recomputes after an engine change', () => {
    const hash = AbiItem.getSignatureHash('function ownerOf(uint256)')
    expect(
      Engine.with({ Hash: { keccak256: () => new Uint8Array(32) } }, () =>
        AbiItem.getSignatureHash('function ownerOf(uint256)'),
      ),
    ).toMatchInlineSnapshot(
      `"0x0000000000000000000000000000000000000000000000000000000000000000"`,
    )
    expect(AbiItem.getSignatureHash('function ownerOf(uint256)')).toBe(hash)
  })

  test('hashes functions', () => {
    expect(AbiItem.getSignatureHash('function ownerOf(uint256)')).toEqual(
      '0x6352211e6566aa027e75ac9dbf2423197fbd9b82b9d981a3ab367d355866aa1c',
    )
    expect(
      AbiItem.getSignatureHash('Transfer(address,address,uint256)'),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
    expect(
      AbiItem.getSignatureHash(
        'Transfer(address indexed from, address indexed to, uint256 amount)',
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
    expect(
      AbiItem.getSignatureHash(
        'event Transfer(address indexed from, address indexed to, uint256 amount)',
      ),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )
    expect(AbiItem.getSignatureHash('drawNumber()')).toEqual(
      '0xd80ffb20d597d029eb14b9def3d14da7e6d862943d830906185b1b0b576d8f26',
    )
    expect(AbiItem.getSignatureHash('drawNumber( )')).toEqual(
      '0xd80ffb20d597d029eb14b9def3d14da7e6d862943d830906185b1b0b576d8f26',
    )
    expect(
      AbiItem.getSignatureHash(
        'ProcessedAccountDividendTracker(uint256,uint256,uint256,uint256,bool,uint256,address)',
      ),
    ).toEqual(
      '0x4a73985b7c9415b88fbbfbb5e2fb377c08586d96f5c42646ecef7e3717587f6a',
    )
    expect(
      AbiItem.getSignatureHash(
        'ProcessedAccountDividendTracker(uint256 indexed foo, uint256 indexed bar, uint256 baz, uint256 a, bool b, uint256 c, address d)',
      ),
    ).toEqual(
      '0x4a73985b7c9415b88fbbfbb5e2fb377c08586d96f5c42646ecef7e3717587f6a',
    )
    expect(
      AbiItem.getSignatureHash('BlackListMultipleAddresses(address[], bool)'),
    ).toEqual(
      '0x170cd84eddb1952bf41adcce9be0e44b66ff38f07cddda1cf64d32708742bd2d',
    )
    expect(AbiItem.getSignatureHash('checkBatch(bytes)')).toEqual(
      '0x9b6f373667d9cf576e3a17e6aa047c5d864fcb7f41836b11613215db446698d8',
    )
    expect(
      AbiItem.getSignatureHash(
        'Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)',
      ),
    ).toBe('0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925')
    expect(
      AbiItem.getSignatureHash(
        'ApprovalForAll(address indexed owner, address indexed operator, bool approved)',
      ),
    ).toBe('0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31')
    expect(AbiItem.getSignatureHash('function balanceOf(address owner)')).toBe(
      '0x70a08231b98ef4ca268c9cc3f6b4590e4bfec28280db06bb5d45e689f2a360be',
    )
    expect(AbiItem.getSignatureHash('function ownerOf(uint256 tokenId)')).toBe(
      '0x6352211e6566aa027e75ac9dbf2423197fbd9b82b9d981a3ab367d355866aa1c',
    )
    expect(AbiItem.getSignatureHash(erc20Abi, 'approve')).toBe(
      '0x095ea7b334ae44009aa867bfb386f5c3b4b443ac6f0ee573fa91c4608fbadfba',
    )
  })

  test('hashes `AbiFunction`', () => {
    expect(
      AbiItem.getSignatureHash({
        name: 'drawNumber',
        type: 'function',
        inputs: [],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual(
      '0xd80ffb20d597d029eb14b9def3d14da7e6d862943d830906185b1b0b576d8f26',
    )

    expect(
      AbiItem.getSignatureHash({
        name: 'BlackListMultipleAddresses',
        type: 'function',
        inputs: [
          { name: 'address[]', type: 'address[]' },
          { name: 'bool', type: 'bool' },
        ],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual(
      '0x170cd84eddb1952bf41adcce9be0e44b66ff38f07cddda1cf64d32708742bd2d',
    )

    expect(
      AbiItem.getSignatureHash({
        name: 'checkBatch',
        type: 'function',
        inputs: [{ name: 'bytes', type: 'bytes' }],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toEqual(
      '0x9b6f373667d9cf576e3a17e6aa047c5d864fcb7f41836b11613215db446698d8',
    )

    expect(
      AbiItem.getSignatureHash({
        name: 'balanceOf',
        type: 'function',
        inputs: [{ name: 'owner', type: 'address' }],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toBe('0x70a08231b98ef4ca268c9cc3f6b4590e4bfec28280db06bb5d45e689f2a360be')

    expect(
      AbiItem.getSignatureHash({
        name: 'ownerOf',
        type: 'function',
        inputs: [{ name: 'tokenId', type: 'uint256' }],
        outputs: [],
        stateMutability: 'nonpayable',
      }),
    ).toBe('0x6352211e6566aa027e75ac9dbf2423197fbd9b82b9d981a3ab367d355866aa1c')
  })

  test('hashes `AbiEvent`', () => {
    expect(
      AbiItem.getSignatureHash({
        name: 'Transfer',
        type: 'event',
        inputs: [
          { name: 'from', type: 'address', indexed: true },
          { name: 'to', type: 'address', indexed: true },
          { name: 'amount', type: 'uint256', indexed: false },
        ],
      }),
    ).toEqual(
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    )

    expect(
      AbiItem.getSignatureHash({
        name: 'ProcessedAccountDividendTracker',
        type: 'event',
        inputs: [
          { name: 'lastProcessedIndex', type: 'uint256', indexed: false },
          { name: 'iterationsUntilProcessed', type: 'uint256', indexed: false },
          { name: 'withdrawableDividends', type: 'uint256', indexed: false },
          { name: 'totalDividends', type: 'uint256', indexed: false },
          { name: 'process', type: 'bool', indexed: false },
          { name: 'gas', type: 'uint256', indexed: false },
          { name: 'rewardsToken', type: 'address', indexed: false },
        ],
      }),
    ).toEqual(
      '0x4a73985b7c9415b88fbbfbb5e2fb377c08586d96f5c42646ecef7e3717587f6a',
    )

    expect(
      AbiItem.getSignatureHash({
        name: 'Approval',
        type: 'event',
        inputs: [
          { name: 'owner', type: 'address', indexed: true },
          { name: 'approved', type: 'address', indexed: true },
          { name: 'tokenId', type: 'uint256', indexed: true },
        ],
      }),
    ).toBe('0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925')

    expect(
      AbiItem.getSignatureHash({
        name: 'ApprovalForAll',
        type: 'event',
        inputs: [
          { name: 'owner', type: 'address', indexed: true },
          { name: 'operator', type: 'address', indexed: true },
          { name: 'approved', type: 'bool', indexed: false },
        ],
      }),
    ).toBe('0x17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31')

    expect(
      AbiItem.getSignatureHash({
        name: 'BlackListMultipleAddresses',
        type: 'event',
        inputs: [
          { name: 'addresses', type: 'address[]', indexed: false },
          { name: 'isBlackListed', type: 'bool', indexed: false },
        ],
      }),
    ).toEqual(
      '0x170cd84eddb1952bf41adcce9be0e44b66ff38f07cddda1cf64d32708742bd2d',
    )
  })

  test('behavior: abi item contains hash', () => {
    const event = AbiEvent.from(
      'event Transfer(address indexed from, address indexed to, uint256 amount)',
    )
    expect(AbiItem.getSignatureHash(event)).toEqual(
      (event as unknown as { hash: Hex.Hex }).hash,
    )
  })
})

test('exports', () => {
  expect(Object.keys(AbiItem)).toMatchInlineSnapshot(`
    [
      "InvalidAbiItemError",
      "UnknownSolidityTypeError",
      "UnknownTypeError",
      "format",
      "from",
      "fromAbi",
      "getSelector",
      "getSignature",
      "getSignatureHash",
      "AmbiguityError",
      "NotFoundError",
      "InvalidSelectorSizeError",
    ]
  `)
})
