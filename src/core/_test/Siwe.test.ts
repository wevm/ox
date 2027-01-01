import type { Address } from 'ox'
import { Siwe } from 'ox'
import { describe, expect, test, vi } from 'vp/test'

describe('createMessage', () => {
  const message = {
    address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
    chainId: 1,
    domain: 'example.com',
    nonce: 'foobarbaz',
    uri: 'https://example.com/path',
    version: '1',
  } satisfies Siwe.Message

  test('default', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(Siwe.createMessage(message)).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: domain', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        domain: 'foo.example.com',
      }),
    ).toMatchInlineSnapshot(`
    "foo.example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    expect(
      Siwe.createMessage({
        ...message,
        domain: 'example.co.uk',
      }),
    ).toMatchInlineSnapshot(`
    "example.co.uk wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    expect(
      Siwe.createMessage({
        ...message,
        domain: 'example.xn--p1ai',
      }),
    ).toMatchInlineSnapshot(`
    "example.xn--p1ai wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    expect(
      Siwe.createMessage({
        ...message,
        domain: 'example.XN--P1AI',
      }),
    ).toMatchInlineSnapshot(`
    "example.XN--P1AI wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: scheme', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        scheme: 'https',
      }),
    ).toMatchInlineSnapshot(`
    "https://example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: statement', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        statement:
          'I accept the ExampleOrg Terms of Service: https://example.com/tos',
      }),
    ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

    I accept the ExampleOrg Terms of Service: https://example.com/tos

    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: issuedAt', () => {
    const issuedAt = new Date(Date.UTC(2022, 1, 4))
    expect(Siwe.createMessage({ ...message, issuedAt })).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2022-02-04T00:00:00.000Z"
  `)
  })

  test('parameters: expirationTime', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        expirationTime: new Date(Date.UTC(2022, 1, 4)),
      }),
    ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Expiration Time: 2022-02-04T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: notBefore', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        notBefore: new Date(Date.UTC(2022, 1, 4)),
      }),
    ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Not Before: 2022-02-04T00:00:00.000Z"
  `)

    vi.useRealTimers()
  })

  test('parameters: requestId', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        requestId: '123e4567-e89b-12d3-a456-426614174000',
      }),
    ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Request ID: 123e4567-e89b-12d3-a456-426614174000"
  `)

    vi.useRealTimers()
  })

  test('parameters: resources', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        resources: [
          'https://example.com/foo',
          'https://example.com/bar',
          'https://example.com/baz',
        ],
      }),
    ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Resources:
    - https://example.com/foo
    - https://example.com/bar
    - https://example.com/baz"
  `)

    vi.useRealTimers()
  })

  test('behavior: non-checksummed address', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        address: '0xa0cf798816d4b9b9866b5330eea46a18382f251e',
      }),
    ).toMatchInlineSnapshot(`
        "example.com wants you to sign in with your Ethereum account:
        0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


        URI: https://example.com/path
        Version: 1
        Chain ID: 1
        Nonce: foobarbaz
        Issued At: 2023-02-01T00:00:00.000Z"
      `)

    vi.useRealTimers()
  })

  test('behavior: invalid address', () => {
    expect(() => Siwe.createMessage({ ...message, address: '0xfoobarbaz' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Address.InvalidAddressError: Address "0xfoobarbaz" is invalid.

    Details: Address is not a 20 byte (40 hexadecimal character) value.]
  `)
  })

  test('behavior: invalid chainId', () => {
    expect(() => Siwe.createMessage({ ...message, chainId: 1.1 }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".

    - Chain ID must be a EIP-155 chain ID.
    - See https://eips.ethereum.org/EIPS/eip-155

    Provided value: 1.1]
  `)
  })

  test('behavior: chainId the message cannot hold', () => {
    // `Chain ID` is a run of digits, so these would be written as `1e+21` or
    // rounded, and parse back as another chain.
    expect(
      [1e21, 2 ** 53, Number.POSITIVE_INFINITY].map((chainId) => {
        try {
          return Siwe.createMessage({ ...message, chainId })
        } catch (error) {
          return (error as Error).name
        }
      }),
    ).toMatchInlineSnapshot(`
      [
        "Siwe.InvalidMessageFieldError",
        "Siwe.InvalidMessageFieldError",
        "Siwe.InvalidMessageFieldError",
      ]
    `)
  })

  test('behavior: invalid domain', () => {
    expect(() => Siwe.createMessage({ ...message, domain: '#foo' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "domain".

    - Domain must be an RFC 3986 authority.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: #foo]
  `)
  })

  test('behavior: invalid nonce', () => {
    expect(() => Siwe.createMessage({ ...message, nonce: '#foo' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "nonce".

    - Nonce must be at least 8 characters.
    - Nonce must be alphanumeric.

    Provided value: #foo]
  `)
  })

  test('behavior: invalid uri', () => {
    expect(() => Siwe.createMessage({ ...message, uri: '#foo' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "uri".

    - URI must be a RFC 3986 URI referring to the resource that is the subject of the signing.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: #foo]
  `)
  })

  test('behavior: uri with no path (authority only)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(Siwe.createMessage({ ...message, uri: 'https://example.com' }))
      .toMatchInlineSnapshot(`
      "example.com wants you to sign in with your Ethereum account:
      0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


      URI: https://example.com
      Version: 1
      Chain ID: 1
      Nonce: foobarbaz
      Issued At: 2023-02-01T00:00:00.000Z"
    `)

    vi.useRealTimers()
  })

  test('behavior: resources entry with no path (authority only)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.createMessage({
        ...message,
        resources: ['https://example.com', 'https://example.com/foo'],
      }),
    ).toMatchInlineSnapshot(`
      "example.com wants you to sign in with your Ethereum account:
      0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


      URI: https://example.com/path
      Version: 1
      Chain ID: 1
      Nonce: foobarbaz
      Issued At: 2023-02-01T00:00:00.000Z
      Resources:
      - https://example.com
      - https://example.com/foo"
    `)

    vi.useRealTimers()
  })

  test('behavior: invalid version', () => {
    expect(() =>
      // @ts-expect-error
      Siwe.createMessage({ ...message, version: '2' }),
    ).toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "version".

    - Version must be '1'.

    Provided value: 2]
  `)
  })

  test('behavior: invalid scheme', () => {
    expect(() => Siwe.createMessage({ ...message, scheme: 'foo_bar' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "scheme".

    - Scheme must be an RFC 3986 URI scheme.
    - See https://www.rfc-editor.org/rfc/rfc3986#section-3.1

    Provided value: foo_bar]
  `)
  })

  test('behavior: invalid scheme (comma)', () => {
    expect(() => Siwe.createMessage({ ...message, scheme: 'ht,tps' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "scheme".

    - Scheme must be an RFC 3986 URI scheme.
    - See https://www.rfc-editor.org/rfc/rfc3986#section-3.1

    Provided value: ht,tps]
  `)
    for (const scheme of ['https', 'a+b', 'a-b', 'a.b'])
      expect(() => Siwe.createMessage({ ...message, scheme })).not.toThrow()
  })

  test('behavior: invalid statement', () => {
    expect(() => Siwe.createMessage({ ...message, statement: 'foo\nbar' }))
      .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "statement".

    - Statement must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

    Provided value: foo
    bar]
  `)
    expect(() =>
      Siwe.createMessage({
        ...message,
        statement: 'foo\rURI: https://evil.example',
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "statement".

      - Statement must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo
      URI: https://evil.example]
    `)
    expect(() => Siwe.createMessage({ ...message, statement: 'foo\u2028bar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "statement".

      - Statement must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo bar]
    `)
    expect(() => Siwe.createMessage({ ...message, statement: 'foo\u2029bar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "statement".

      - Statement must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo bar]
    `)
  })

  test('behavior: invalid requestId', () => {
    expect(() => Siwe.createMessage({ ...message, requestId: 'foo\nbar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

      - Request ID must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo
      bar]
    `)
    expect(() => Siwe.createMessage({ ...message, requestId: 'foo\rbar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

      - Request ID must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo
      bar]
    `)
    // `parseMessage` reads `Request ID` with `.`, which stops at U+2028 and
    // U+2029, so a message with them would parse back as `{}`.
    expect(() => Siwe.createMessage({ ...message, requestId: 'foo\u2028bar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

      - Request ID must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo bar]
    `)
    expect(() => Siwe.createMessage({ ...message, requestId: 'foo\u2029bar' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

      - Request ID must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').

      Provided value: foo bar]
    `)
  })

  test('behavior: invalid issuedAt, expirationTime or notBefore', () => {
    // `Date#toISOString` writes a year outside 0000-9999 as `±YYYYYY`, which
    // `parseMessage` cannot read back, and throws a `RangeError` for an
    // Invalid Date.
    for (const field of ['issuedAt', 'expirationTime', 'notBefore'] as const)
      for (const date of [
        new Date(Date.UTC(10000, 0, 1)),
        new Date(Date.UTC(-1, 0, 1)),
        new Date('foo'),
      ])
        expect(() => Siwe.createMessage({ ...message, [field]: date })).toThrow(
          Siwe.InvalidMessageFieldError,
        )
    expect(() =>
      Siwe.createMessage({ ...message, expirationTime: new Date(8.64e15) }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "expirationTime".

      - Date must be a valid date between the years 0000 and 9999.

      Provided value: +275760-09-13T00:00:00.000Z]
    `)
  })

  test('behavior: boundary years', () => {
    const text = Siwe.createMessage({
      ...message,
      issuedAt: new Date(Date.UTC(9999, 11, 31, 23, 59, 59, 999)),
      notBefore: new Date('0000-01-01T00:00:00.000Z'),
    })
    expect(
      text
        .split('\n')
        .filter((line) => /^(?:Issued At|Not Before):/.test(line)),
    ).toMatchInlineSnapshot(`
      [
        "Issued At: 9999-12-31T23:59:59.999Z",
        "Not Before: 0000-01-01T00:00:00.000Z",
      ]
    `)
  })

  test('behavior: invalid resources', () => {
    expect(() =>
      Siwe.createMessage({
        ...message,
        resources: ['https://example.com', 'foo'],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "resources".

    - Every resource must be a RFC 3986 URI.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: foo]
  `)
  })

  test('behavior: empty statement', () => {
    // EIP-4361 allows an empty statement (`statement = *( reserved / unreserved / " " )`),
    // which is one more line feed than omitting it.
    const text = Siwe.createMessage({
      ...message,
      issuedAt: new Date(Date.UTC(2023, 1, 1)),
      statement: '',
    })
    expect(text).toMatchInlineSnapshot(`
      "example.com wants you to sign in with your Ethereum account:
      0xA0Cf798816D4b9b9866b5330EEa46a18382f251e



      URI: https://example.com/path
      Version: 1
      Chain ID: 1
      Nonce: foobarbaz
      Issued At: 2023-02-01T00:00:00.000Z"
    `)
  })

  test('behavior: empty requestId', () => {
    // EIP-4361 allows an empty request id (`request-id = *pchar`).
    const text = Siwe.createMessage({
      ...message,
      issuedAt: new Date(Date.UTC(2023, 1, 1)),
      requestId: '',
    })
    expect(text).toMatchInlineSnapshot(`
      "example.com wants you to sign in with your Ethereum account:
      0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


      URI: https://example.com/path
      Version: 1
      Chain ID: 1
      Nonce: foobarbaz
      Issued At: 2023-02-01T00:00:00.000Z
      Request ID: "
    `)
  })

  test.each([
    'example.com',
    'localhost',
    '127.0.0.1',
    'example.com:3000',
    'localhost:3000',
    '127.0.0.1:3000',
    'example.xN--p1ai',
    'example.xn--p1ai:443',
    'example.xn--vermgensberater-ctb',
    // 63 octets: "xn--" plus 59 LDH characters.
    `example.xn--${'a'.repeat(59)}`,
    `example.${'a'.repeat(63)}`,
    '[::cafe]',
    '[::1]:3000',
    '[2001:db8::1]:443',
    '[v1.fe]',
    // Userinfo is part of an RFC 3986 authority, including userinfo plus an
    // IP literal (`user@[::1]`).
    'user@[::1]',
    'test@127.0.0.1',
    'test@127.0.0.1:8080',
    'alice@example.com',
    'user:p%40ss@example.com',
  ])('valid domain `%s`', (domain) => {
    expect(
      Siwe.createMessage({
        ...message,
        domain,
      }),
    ).toBeTypeOf('string')
  })

  test('behavior: userinfo domain round trip', () => {
    const created = Siwe.createMessage({
      ...message,
      domain: 'test@127.0.0.1',
      issuedAt: new Date(Date.UTC(2023, 1, 1)),
    })
    const parsed = Siwe.parseMessage(created)
    expect(parsed).toMatchInlineSnapshot(`
      {
        "address": "0xA0Cf798816D4b9b9866b5330EEa46a18382f251e",
        "chainId": 1,
        "domain": "test@127.0.0.1",
        "issuedAt": 2023-02-01T00:00:00.000Z,
        "nonce": "foobarbaz",
        "uri": "https://example.com/path",
        "version": "1",
      }
    `)
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(created)
  })

  test.each([
    'http://example.com',
    'http://localhost',
    'http://127.0.0.1',
    'http://example.com:3000',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'foobarbaz',
    '-example.com',
    'example.xn--',
    'example.xn--p1ai-',
    'example.xx--p1ai',
    'xn--p1ai',
    // 64 octets: one past the maximum label length.
    `example.xn--${'a'.repeat(60)}`,
    `example.${'a'.repeat(64)}`,
    '[::1',
    '[zzz]',
    '[::300.0.0.0]',
    '[::1]:123456',
    '[::\t1]',
    // A bracketed literal must not contain `@` or `[`. Userinfo plus an IP
    // literal is valid; these disguised forms are not.
    '[evil.com@[::1]',
    '[a@[::1]',
  ])('invalid domain `%s`', (domain) => {
    expect(() =>
      Siwe.createMessage({
        ...message,
        domain,
      }),
    ).toThrowError()
  })
})

describe('domainRegex', () => {
  test('behavior: captures the port in group 3', () => {
    expect(Siwe.domainRegex.exec('example.xn--p1ai:443')?.[3]).toBe(':443')
  })
})

describe('generateNonce', () => {
  test('default', () => {
    const nonce = Siwe.generateNonce()
    expect(nonce.length).toMatchInlineSnapshot('96')
  })
})

describe('isUri', () => {
  test('default', () => {
    expect(Siwe.isUri('https://example.com/foo')).toMatchInlineSnapshot(
      `"https://example.com/foo"`,
    )
  })

  test('behavior: authority with empty path (bare origin)', () => {
    expect(Siwe.isUri('https://example.com')).toMatchInlineSnapshot(
      `"https://example.com"`,
    )
  })

  test('behavior: authority with empty path and port', () => {
    expect(Siwe.isUri('https://example.com:8080')).toMatchInlineSnapshot(
      `"https://example.com:8080"`,
    )
  })

  test('behavior: authority with empty path and query', () => {
    expect(Siwe.isUri('https://example.com?a=1')).toMatchInlineSnapshot(
      `"https://example.com?a=1"`,
    )
  })

  test('behavior: authority with empty path and fragment', () => {
    expect(Siwe.isUri('https://example.com#top')).toMatchInlineSnapshot(
      `"https://example.com#top"`,
    )
  })

  test('behavior: authority with empty path (non-http scheme)', () => {
    expect(Siwe.isUri('ipfs://bafybeiabc')).toMatchInlineSnapshot(
      `"ipfs://bafybeiabc"`,
    )
  })

  test('behavior: authority variants with empty path', () => {
    expect([
      Siwe.isUri('https://[2001:db8::1]'),
      Siwe.isUri('https://user:pass@example.com:8080'),
      Siwe.isUri('foo://[v1.fe]'),
    ]).toMatchInlineSnapshot(`
      [
        "https://[2001:db8::1]",
        "https://user:pass@example.com:8080",
        "foo://[v1.fe]",
      ]
    `)
  })

  test.each([
    'https://example.com:bad',
    'https://[:::]',
    'https://user@@example.com',
  ])('behavior: invalid authority with empty path `%s`', (uri) => {
    expect(Siwe.isUri(uri)).toMatchInlineSnapshot(`false`)
  })

  test('behavior: authority variants with path', () => {
    expect([
      Siwe.isUri('https://[2001:db8::1]/login'),
      Siwe.isUri('https://user:pass@example.com:8080/login'),
      Siwe.isUri('foo://[v1.fe]/p'),
    ]).toMatchInlineSnapshot(`
      [
        "https://[2001:db8::1]/login",
        "https://user:pass@example.com:8080/login",
        "foo://[v1.fe]/p",
      ]
    `)
  })

  test.each([
    // https://github.com/spruceid/siwe/blob/main/test/invalid_uris.json
    'uri://[::0.0.0.256]/p/path',
    'uri://[::300.0.0.0]/p/path',
    'https://example.com:bad/login',
    'https://[:::]/login',
    'https://[::1/login',
  ])('behavior: invalid authority with path `%s`', (uri) => {
    expect(Siwe.isUri(uri)).toMatchInlineSnapshot(`false`)
  })

  test('behavior: check for illegal characters', () => {
    expect(Siwe.isUri('^')).toBeFalsy()
  })

  test('incomplete hex escapes', () => {
    expect(Siwe.isUri('%$#')).toBeFalsy()
    expect(Siwe.isUri('%0:#')).toBeFalsy()
  })

  test('missing scheme', () => {
    expect(Siwe.isUri('example.com/foo')).toBeFalsy()
  })

  test('authority with missing path', () => {
    expect(Siwe.isUri('1http:////foo.html')).toBeFalsy()
  })

  test('scheme begins with letter', () => {
    expect(Siwe.isUri('$https://example.com/foo')).toBeFalsy()
  })

  test('query', () => {
    expect(Siwe.isUri('https://example.com/foo?bar')).toMatchInlineSnapshot(
      `"https://example.com/foo?bar"`,
    )
  })

  test('fragment', () => {
    expect(Siwe.isUri('https://example.com/foo#bar')).toMatchInlineSnapshot(
      `"https://example.com/foo#bar"`,
    )
  })
})

describe('parseMessage', () => {
  test('default', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

I accept the ExampleOrg Terms of Service: https://example.com/tos

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed).toMatchInlineSnapshot(`
    {
      "address": "0xA0Cf798816D4b9b9866b5330EEa46a18382f251e",
      "chainId": 1,
      "domain": "example.com",
      "issuedAt": 2023-02-01T00:00:00.000Z,
      "nonce": "foobarbaz",
      "statement": "I accept the ExampleOrg Terms of Service: https://example.com/tos",
      "uri": "https://example.com/path",
      "version": "1",
    }
  `)
  })

  test('behavior: chainId above Number.MAX_SAFE_INTEGER', () => {
    // 2^64 would round to 18446744073709552000, a chain the message does not name.
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 18446744073709551616
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    expect(Siwe.parseMessage(message).chainId).toMatchInlineSnapshot(
      `undefined`,
    )
  })

  test('behavior: with scheme', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.scheme).toMatchInlineSnapshot(`"https"`)
  })

  test('behavior: scheme with a comma', () => {
    const message = `ht,tps://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    expect(Siwe.parseMessage(message)).toEqual({})
    expect(
      ['https', 'a+b', 'a-b', 'a.b'].map(
        (scheme) => Siwe.parseMessage(message.replace('ht,tps', scheme)).scheme,
      ),
    ).toMatchInlineSnapshot(`
      [
        "https",
        "a+b",
        "a-b",
        "a.b",
      ]
    `)
  })

  test('behavior: domain with port', () => {
    const message = `example.com:8080 wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.domain).toMatchInlineSnapshot(`"example.com:8080"`)
  })

  test('behavior: ip literal domain', () => {
    // https://github.com/spruceid/siwe/blob/main/test/parsing_positive.json
    const message = `[::cafe] wants you to sign in with your Ethereum account:
0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2


URI: https://service.org/login
Version: 1
Chain ID: 1
Nonce: 32891757
Issued At: 2021-09-30T16:25:24.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.domain).toMatchInlineSnapshot(`"[::cafe]"`)
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(message)
  })

  test('behavior: userinfo authority (spruceid)', () => {
    // https://github.com/spruceid/siwe/blob/main/test/parsing_positive.json
    const message = `test@127.0.0.1 wants you to sign in with your Ethereum account:
0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2

I accept the ServiceOrg Terms of Service: https://service.org/tos

URI: https://service.org/login
Version: 1
Chain ID: 1
Nonce: 32891757
Issued At: 2021-09-30T16:25:24.000Z`
    const fields = {
      address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
      chainId: 1,
      domain: 'test@127.0.0.1',
      issuedAt: new Date('2021-09-30T16:25:24.000Z'),
      nonce: '32891757',
      statement:
        'I accept the ServiceOrg Terms of Service: https://service.org/tos',
      uri: 'https://service.org/login',
      version: '1',
    } satisfies Siwe.Message

    expect(Siwe.parseMessage(message)).toMatchInlineSnapshot(`
      {
        "address": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
        "chainId": 1,
        "domain": "test@127.0.0.1",
        "issuedAt": 2021-09-30T16:25:24.000Z,
        "nonce": "32891757",
        "statement": "I accept the ServiceOrg Terms of Service: https://service.org/tos",
        "uri": "https://service.org/login",
        "version": "1",
      }
    `)
    expect(Siwe.createMessage(fields)).toBe(message)

    const withPort = message.replace('test@127.0.0.1', 'test@127.0.0.1:8080')
    expect(Siwe.parseMessage(withPort)).toMatchInlineSnapshot(`
      {
        "address": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
        "chainId": 1,
        "domain": "test@127.0.0.1:8080",
        "issuedAt": 2021-09-30T16:25:24.000Z,
        "nonce": "32891757",
        "statement": "I accept the ServiceOrg Terms of Service: https://service.org/tos",
        "uri": "https://service.org/login",
        "version": "1",
      }
    `)
    expect(
      Siwe.createMessage({ ...fields, domain: 'test@127.0.0.1:8080' }),
    ).toBe(withPort)
  })

  test('behavior: rfc 3986 authority domains', () => {
    const results = [
      'alice@example.com',
      'user@[::1]',
      'https://test@127.0.0.1',
      'my_host.example.com',
    ].map((origin) => {
      const { domain, scheme } =
        Siwe.parseMessage(`${origin} wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`)
      return { origin, domain, scheme }
    })

    expect(results).toMatchInlineSnapshot(`
      [
        {
          "domain": "alice@example.com",
          "origin": "alice@example.com",
          "scheme": undefined,
        },
        {
          "domain": "user@[::1]",
          "origin": "user@[::1]",
          "scheme": undefined,
        },
        {
          "domain": "test@127.0.0.1",
          "origin": "https://test@127.0.0.1",
          "scheme": "https",
        },
        {
          "domain": "my_host.example.com",
          "origin": "my_host.example.com",
          "scheme": undefined,
        },
      ]
    `)
  })

  test('behavior: disguised ip literals do not parse', () => {
    const results = ['[evil.com@[::1]', '[a@[::1]'].map((domain) =>
      Siwe.parseMessage(`${domain} wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`),
    )

    expect(results).toMatchInlineSnapshot(`
      [
        {},
        {},
      ]
    `)
  })

  test('behavior: with statement', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

I accept the ExampleOrg Terms of Service: https://example.com/tos

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.statement).toMatchInlineSnapshot(
      `"I accept the ExampleOrg Terms of Service: https://example.com/tos"`,
    )
  })

  test('behavior: empty statement', () => {
    // EIP-4361 allows an empty statement (`statement = *( reserved / unreserved / " " )`).
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e



URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.statement).toMatchInlineSnapshot(`""`)
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(message)
  })

  test('behavior: without statement', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.statement).toBeUndefined()
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(message)
  })

  test('behavior: with expirationTime', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Expiration Time: 2022-02-04T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.expirationTime).toMatchInlineSnapshot(
      '2022-02-04T00:00:00.000Z',
    )
  })

  test.each([
    ['never', '2023-02-01T00:00:00Z'],
    ['2023-02-29T00:00:00Z', '2023-02-28T12:00:00Z'],
    ['2023-04-31T00:00:00Z', '2023-04-30T12:00:00Z'],
    ['2023-02-01T24:00:00Z', '2023-02-01T12:00:00Z'],
  ])(
    'behavior: invalid RFC 3339 expirationTime `%s`',
    (expirationTime, time) => {
      const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Expiration Time: ${expirationTime}`
      const parsed = Siwe.parseMessage(message)
      expect({
        invalid: Number.isNaN(parsed.expirationTime?.getTime()),
        valid: Siwe.validateMessage({
          message: parsed,
          time: new Date(time),
        }),
      }).toMatchInlineSnapshot(`
        {
          "invalid": true,
          "valid": false,
        }
      `)
    },
  )

  test.each([
    '2030-02-04t00:00:00Z',
    '2030-02-04T00:00:00z',
    '2030-02-04t00:00:00z',
  ])('behavior: lowercase RFC 3339 expirationTime `%s`', (expirationTime) => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Expiration Time: ${expirationTime}`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.expirationTime).toMatchInlineSnapshot(
      '2030-02-04T00:00:00.000Z',
    )
    expect(
      Siwe.validateMessage({
        message: parsed,
        time: new Date('2029-02-04T00:00:00Z'),
      }),
    ).toBeTruthy()
  })

  test('behavior: leap-year expirationTime', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Expiration Time: 2032-02-29T00:00:00Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.expirationTime).toMatchInlineSnapshot(
      '2032-02-29T00:00:00.000Z',
    )
  })

  test('behavior: with notBefore', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Not Before: 2022-02-04T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.notBefore).toMatchInlineSnapshot('2022-02-04T00:00:00.000Z')
  })

  test('behavior: with requestId', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Request ID: 123e4567-e89b-12d3-a456-426614174000`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.requestId).toMatchInlineSnapshot(
      `"123e4567-e89b-12d3-a456-426614174000"`,
    )
  })

  test('behavior: empty requestId', () => {
    // EIP-4361 allows an empty request id (`request-id = *pchar`).
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Request ID: `
    const parsed = Siwe.parseMessage(message)
    expect(parsed.requestId).toMatchInlineSnapshot(`""`)
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(message)
  })

  test('behavior: with resources', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Resources:
- https://example.com/foo
- https://example.com/bar
- https://example.com/baz`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.resources).toMatchInlineSnapshot(`
    [
      "https://example.com/foo",
      "https://example.com/bar",
      "https://example.com/baz",
    ]
  `)
  })

  test('behavior: "Resources:" in statement', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

See the Resources: list below.

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Resources:
- https://example.com/foo
- https://example.com/bar`
    const parsed = Siwe.parseMessage(message)
    expect(parsed).toMatchInlineSnapshot(`
      {
        "address": "0xA0Cf798816D4b9b9866b5330EEa46a18382f251e",
        "chainId": 1,
        "domain": "example.com",
        "issuedAt": 2023-02-01T00:00:00.000Z,
        "nonce": "foobarbaz",
        "resources": [
          "https://example.com/foo",
          "https://example.com/bar",
        ],
        "statement": "See the Resources: list below.",
        "uri": "https://example.com/path",
        "version": "1",
      }
    `)
  })

  test('behavior: "Resources:" in statement without resources', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

See the Resources: page.

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.resources).toBeUndefined()
  })

  test('behavior: "Resources:" in uri', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/Resources:path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Resources:
- https://example.com/foo`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.resources).toMatchInlineSnapshot(`
      [
        "https://example.com/foo",
      ]
    `)
  })

  test('behavior: "Resources:" in requestId', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Request ID: Resources:123
Resources:
- https://example.com/foo`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.resources).toMatchInlineSnapshot(`
      [
        "https://example.com/foo",
      ]
    `)
  })

  test('behavior: "Resources:" in a resource', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Resources:
- https://example.com/Resources:foo
- https://example.com/bar`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.resources).toMatchInlineSnapshot(`
      [
        "https://example.com/Resources:foo",
        "https://example.com/bar",
      ]
    `)
  })

  test('behavior: empty requestId with resources', () => {
    // EIP-4361 allows an empty Request ID (`request-id = *pchar`).
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Request ID: \nResources:
- https://example.com/foo`
    const parsed = Siwe.parseMessage(message)
    expect(parsed.requestId).toMatchInlineSnapshot(`""`)
    expect(parsed.resources).toMatchInlineSnapshot(`
      [
        "https://example.com/foo",
      ]
    `)
    expect(Siwe.createMessage(parsed as Siwe.Message)).toBe(message)
  })

  test('behavior: empty resources', () => {
    const message = Siwe.createMessage({
      address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
      chainId: 1,
      domain: 'example.com',
      issuedAt: new Date('2023-02-01T00:00:00.000Z'),
      nonce: 'foobarbaz',
      resources: [],
      statement: 'Resources:',
      uri: 'https://example.com/path',
      version: '1',
    })
    expect(Siwe.parseMessage(message).resources).toMatchInlineSnapshot('[]')
  })

  test('behavior: no suffix', () => {
    const message = `https://example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

`
    const parsed = Siwe.parseMessage(message)
    expect(parsed).toMatchInlineSnapshot(`
    {
      "address": "0xA0Cf798816D4b9b9866b5330EEa46a18382f251e",
      "domain": "example.com",
      "scheme": "https",
    }
  `)
  })

  test('behavior: no prefix', () => {
    const message = `URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z
Request ID: 123e4567-e89b-12d3-a456-426614174000`
    const parsed = Siwe.parseMessage(message)
    expect(parsed).toMatchInlineSnapshot(`
    {
      "chainId": 1,
      "issuedAt": 2023-02-01T00:00:00.000Z,
      "nonce": "foobarbaz",
      "requestId": "123e4567-e89b-12d3-a456-426614174000",
      "uri": "https://example.com/path",
      "version": "1",
    }
  `)
  })

  test('behavior: bogus message', () => {
    const message = 'foobarbaz'
    const parsed = Siwe.parseMessage(message)
    expect(parsed).toMatchInlineSnapshot('{}')
  })

  test.each([
    {
      name: 'expirationTime after notBefore',
      tail: '\nNot Before: 2023-02-01T00:00:00.000Z\nExpiration Time: 2023-03-01T00:00:00.000Z',
    },
    {
      name: 'expirationTime after requestId',
      tail: '\nRequest ID: foo\nExpiration Time: 2023-03-01T00:00:00.000Z',
    },
    {
      name: 'notBefore after resources',
      tail: '\nResources:\n- https://example.com/foo\nNot Before: 2023-02-01T00:00:00.000Z',
    },
    {
      name: 'blank line before expirationTime',
      tail: '\n\nExpiration Time: 2023-03-01T00:00:00.000Z',
    },
    {
      name: 'unknown field label',
      tail: '\nExpiration  Time: 2023-03-01T00:00:00.000Z',
    },
    { name: 'trailing line feed', tail: '\n' },
  ])('behavior: text after the suffix ($name)', ({ tail }) => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

I accept the ExampleOrg Terms of Service: https://example.com/tos

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    expect(Siwe.parseMessage(message + tail)).toEqual({})
  })

  test('behavior: text between the prefix and the suffix', () => {
    const message = `example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

I accept the ExampleOrg Terms of Service: https://example.com/tos

foo
URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    expect(Siwe.parseMessage(message)).toMatchInlineSnapshot('{}')
  })

  test('behavior: text before the suffix without a prefix', () => {
    const message = `foo
URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`
    expect(Siwe.parseMessage(message)).toMatchInlineSnapshot('{}')
  })

  test(
    'behavior: long message of repeated field labels',
    { timeout: 5_000 },
    () => {
      const message = 'URI: '.repeat(60_000)
      expect(Siwe.parseMessage(message)).toMatchInlineSnapshot('{}')
    },
  )
})

describe('validateMessage', () => {
  const message = {
    address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
    chainId: 1,
    domain: 'example.com',
    nonce: 'foobarbaz',
    uri: 'https://example.com/path',
    version: '1',
  } satisfies Siwe.Message

  test('default', () => {
    expect(
      Siwe.validateMessage({
        message,
      }),
    ).toBeTruthy()
  })

  test('behavior: invalid address', () => {
    expect(
      Siwe.validateMessage({
        message: {
          ...message,
          address: undefined,
        },
      }),
    ).toBeFalsy()
  })

  test('behavior: address mismatch', () => {
    expect(
      Siwe.validateMessage({
        address: '0xd2135CfB216b74109775236E36d4b433F1DF507B',
        message,
      }),
    ).toBeFalsy()
  })

  test('behavior: invalid address', () => {
    expect(
      Siwe.validateMessage({
        address: '0xfoobarbaz',
        message,
      }),
    ).toBeFalsy()
  })

  test('behavior: empty address, domain, nonce or scheme', () => {
    // An empty expected value fails the check; only `undefined` skips it.
    expect([
      Siwe.validateMessage({ address: '' as Address.Address, message }),
      Siwe.validateMessage({ domain: '', message }),
      Siwe.validateMessage({ message, nonce: '' }),
      Siwe.validateMessage({ message, scheme: '' }),
      Siwe.validateMessage({
        address: undefined,
        domain: undefined,
        message,
        nonce: undefined,
        scheme: undefined,
      }),
    ]).toMatchInlineSnapshot(`
      [
        false,
        false,
        false,
        false,
        true,
      ]
    `)
  })

  test('behavior: chainId mismatch', () => {
    expect(
      [1, 2, 0].map((chainId) => Siwe.validateMessage({ chainId, message })),
    ).toMatchInlineSnapshot(`
      [
        true,
        false,
        false,
      ]
    `)
    // `0` is a chain ID, not a missing one.
    expect(
      Siwe.validateMessage({ chainId: 0, message: { ...message, chainId: 0 } }),
    ).toMatchInlineSnapshot(`true`)
  })

  test('behavior: domain mismatch', () => {
    expect(
      Siwe.validateMessage({
        domain: 'viem.sh',
        message,
      }),
    ).toBeFalsy()
  })

  test('behavior: nonce mismatch', () => {
    expect(
      Siwe.validateMessage({
        nonce: 'f0obarbaz',
        message,
      }),
    ).toBeFalsy()
  })

  test('behavior: nonce shorter than 8 characters', () => {
    const parsed =
      Siwe.parseMessage(`example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobar
Issued At: 2023-02-01T00:00:00.000Z`)

    expect(Siwe.validateMessage({ message: parsed })).toBeFalsy()
  })

  test('behavior: version other than 1', () => {
    const parsed =
      Siwe.parseMessage(`example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 2
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`)

    expect(Siwe.validateMessage({ message: parsed })).toBeFalsy()
  })

  test('behavior: scheme mismatch', () => {
    expect(
      Siwe.validateMessage({
        scheme: 'http',
        message: {
          ...message,
          scheme: 'https',
        },
      }),
    ).toBeFalsy()
  })

  test('behavior: scheme defaults to https when omitted', () => {
    expect(Siwe.validateMessage({ scheme: 'https', message })).toBeTruthy()
    expect(Siwe.validateMessage({ scheme: 'http', message })).toBeFalsy()
  })

  test('behavior: time is after expirationTime', () => {
    expect(
      Siwe.validateMessage({
        message: {
          ...message,
          expirationTime: new Date(Date.UTC(2024, 1, 1)),
        },
        time: new Date(Date.UTC(2025, 1, 1)),
      }),
    ).toBeFalsy()
  })

  test('behavior: parsed message with expirationTime out of order', () => {
    const message = Siwe.createMessage({
      address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
      chainId: 1,
      domain: 'example.com',
      issuedAt: new Date(Date.UTC(2024, 0, 1)),
      nonce: 'foobarbaz',
      uri: 'https://example.com/path',
      version: '1',
    })
    const time = new Date(Date.UTC(2025, 1, 1))
    expect(
      Siwe.validateMessage({ message: Siwe.parseMessage(message), time }),
    ).toBeTruthy()
    expect(
      Siwe.validateMessage({
        message: Siwe.parseMessage(
          `${message}\nExpiration Time: 2024-02-01T00:00:00.000Z`,
        ),
        time,
      }),
    ).toBeFalsy()
    expect(
      Siwe.validateMessage({
        message: Siwe.parseMessage(
          `${message}\nNot Before: 2024-01-01T00:00:00.000Z\nExpiration Time: 2024-02-01T00:00:00.000Z`,
        ),
        time,
      }),
    ).toBeFalsy()
  })

  test.each(['expirationTime', 'notBefore'] as const)(
    'behavior: invalid %s',
    (field) => {
      expect(
        Siwe.validateMessage({
          message: {
            ...message,
            [field]: new Date('never'),
          },
        }),
      ).toBeFalsy()
    },
  )

  test('behavior: invalid time', () => {
    expect(
      Siwe.validateMessage({
        message,
        time: new Date('never'),
      }),
    ).toBeFalsy()
  })

  test.each([
    ['uri', { uri: 'not a uri' }],
    ['resource', { resources: ['https://example.com/foo', 'not a uri'] }],
    ['issuedAt', { issuedAt: new Date('never') }],
  ])('behavior: invalid %s', (_, fields) => {
    expect(
      Siwe.validateMessage({ message: { ...message, ...fields } }),
    ).toBeFalsy()
  })

  test('behavior: parsed message with a malformed field', () => {
    const created = Siwe.createMessage({
      address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
      chainId: 1,
      domain: 'example.com',
      issuedAt: new Date(Date.UTC(2024, 0, 1)),
      nonce: 'foobarbaz',
      uri: 'https://example.com/path',
      version: '1',
    })
    const time = new Date(Date.UTC(2025, 1, 1))
    expect(
      [
        created,
        created.replace('URI: https://example.com/path', 'URI: not a uri'),
        created.replace(/Issued At: .*/, 'Issued At: 2024-01-01'),
        `${created}\nExpiration Time: soon`,
        `${created}\nNot Before: later`,
        `${created}\nResources:\n- not a uri`,
      ].map((value) =>
        Siwe.validateMessage({ message: Siwe.parseMessage(value), time }),
      ),
    ).toMatchInlineSnapshot(`
        [
          true,
          false,
          false,
          false,
          false,
          false,
        ]
      `)
  })

  test('behavior: time is before notBefore', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

    expect(
      Siwe.validateMessage({
        message: {
          ...message,
          notBefore: new Date(Date.UTC(2024, 1, 1)),
        },
        time: new Date(Date.UTC(2023, 1, 1)),
      }),
    ).toBeFalsy()

    vi.useRealTimers()
  })
})

test('InvalidMessageFieldError', () => {
  expect(
    new Siwe.InvalidMessageFieldError({
      field: 'nonce',
      metaMessages: [
        '- Nonce must be at least 8 characters.',
        '- Nonce must be alphanumeric.',
        '',
        'Provided value: foobarbaz$',
      ],
    }),
  ).toMatchInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "nonce".

    - Nonce must be at least 8 characters.
    - Nonce must be alphanumeric.

    Provided value: foobarbaz$]
  `)
})

test('exports', () => {
  expect(Object.keys(Siwe)).toMatchInlineSnapshot(`
    [
      "domainRegex",
      "ipRegex",
      "localhostRegex",
      "nonceRegex",
      "schemeRegex",
      "prefixRegex",
      "suffixRegex",
      "createMessage",
      "generateNonce",
      "isUri",
      "parseMessage",
      "validateMessage",
      "InvalidMessageFieldError",
    ]
  `)
})
