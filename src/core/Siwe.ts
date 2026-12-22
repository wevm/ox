import * as Address from './Address.js'
import * as Errors from './Errors.js'
import * as Hex from './Hex.js'
import type { ExactPartial } from './internal/types.js'

export const domainRegex =
  /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+(?:[a-zA-Z]{2,63}|[xX][nN]--[a-zA-Z0-9-]{0,58}[a-zA-Z0-9])(:[0-9]{1,5})?$/

export const ipRegex =
  /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(:[0-9]{1,5})?$/

export const localhostRegex = /^localhost(:[0-9]{1,5})?$/

export const nonceRegex = /^[a-zA-Z0-9]{8,}$/

export const schemeRegex = /^([a-zA-Z][a-zA-Z0-9+\-.]*)$/

// RFC 3986 authority: optional userinfo, reg-name (including pct-encoding),
// or an IP literal. The literal excludes `@` and `[`.
export const prefixRegex =
  /^(?:(?<scheme>[a-zA-Z][a-zA-Z0-9+\-.]*):\/\/)?(?<domain>(?:(?:[a-zA-Z0-9\-._~!$&'()*+,;=:]|%[0-9a-fA-F]{2})*@)?(?:\[[a-zA-Z0-9\-._~!$&'()*+,;=:]+\]|(?:[a-zA-Z0-9\-._~!$&'()*+,;=]|%[0-9a-fA-F]{2})+)(?::[0-9]{1,5})?) (?:wants you to sign in with your Ethereum account:\n)(?<address>0x[a-fA-F0-9]{40})\n\n(?:(?<statement>.*)\n\n)?/

// https://regexr.com/80gf9
export const suffixRegex =
  /(?:URI: (?<uri>.+))\n(?:Version: (?<version>.+))\n(?:Chain ID: (?<chainId>\d+))\n(?:Nonce: (?<nonce>[a-zA-Z0-9]+))\n(?:Issued At: (?<issuedAt>.+))(?:\nExpiration Time: (?<expirationTime>.+))?(?:\nNot Before: (?<notBefore>.+))?(?:\nRequest ID: (?<requestId>.*))?(?:\nResources:(?<resources>(?:\n- .+)*))?/

// `suffixRegex` anchored to the whole input. Written out rather than built from
// `suffixRegex.source`, so bundlers can drop it; keep the two in sync.
const anchoredSuffixRegex =
  /^(?:(?:URI: (?<uri>.+))\n(?:Version: (?<version>.+))\n(?:Chain ID: (?<chainId>\d+))\n(?:Nonce: (?<nonce>[a-zA-Z0-9]+))\n(?:Issued At: (?<issuedAt>.+))(?:\nExpiration Time: (?<expirationTime>.+))?(?:\nNot Before: (?<notBefore>.+))?(?:\nRequest ID: (?<requestId>.*))?(?:\nResources:(?<resources>(?:\n- .+)*))?)$/

const siweDateTimeRegex =
  /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])[Tt]([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/

// Writes an EIP-4361 `date-time`. `Date#toISOString` writes a year outside
// `0000`-`9999` as `±YYYYYY`, which `parseMessage` cannot read back, and throws
// a `RangeError` for an Invalid Date.
function toSiweDateTime(field: string, date: Date): string {
  const value = Number.isNaN(date.getTime())
    ? 'Invalid Date'
    : date.toISOString()
  // `YYYY-MM-DDTHH:mm:ss.sssZ`
  if (value.length === 24) return value
  throw new InvalidMessageFieldError({
    field,
    metaMessages: [
      '- Date must be a valid date between the years 0000 and 9999.',
      '',
      `Provided value: ${value}`,
    ],
  })
}

function parseSiweDateTime(value: string): Date {
  const match = value.match(siweDateTimeRegex)
  if (!match) return new Date(Number.NaN)

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const days = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]
  const daysInMonth = days[month - 1]
  if (!daysInMonth || day > daysInMonth) return new Date(Number.NaN)

  return new Date(value.toUpperCase())
}

// An IP literal (IPv6 or IPvFuture) host with an optional port. Checked by
// `isAuthority` after userinfo is stripped. `@` and `[` are excluded so a
// disguised literal such as `[evil.com@[::1]` cannot pass.
const domainIpLiteralRegex = /^\[[^\]\s@[]+\](?::[0-9]{1,5})?$/

// RFC 3986 userinfo (`[ userinfo "@" ]`), stripped before the host checks.
const userinfoRegex = /^(?:[a-zA-Z0-9\-._~!$&'()*+,;=:]|%[0-9a-fA-F]{2})*@/

// URI validation (see `isUri`).
const uriIllegalCharacterRegex = /[^a-z0-9:/?#[\]@!$&'()*+,;=.\-_~%]/i
const uriInvalidEscapeRegex = /%[^0-9a-f]/i
const uriIncompleteEscapeRegex = /%[0-9a-f](:?[^0-9a-f]|$)/i
const uriSchemeRegex = /^[a-z][a-z0-9+\-.]*$/
const uriPartsRegex =
  /(?:([^:/?#]+):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?/
const authorityHostRegex = /^(?:[a-z0-9._~!$&'()*+,;=:%-]*@)?(.*)$/i
const authorityIpLiteralRegex = /^\[([^\]]+)\](?::\d*)?$/
const authorityIpFutureRegex = /^v[0-9a-f]+\.[a-z0-9._~!$&'()*+,;=:-]+$/i
const authorityRegNameRegex = /^(?:[a-z0-9._~!$&'()*+,;=%-]*)(?::\d*)?$/i

/** [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) message fields. */
export type Message = {
  /**
   * The Ethereum address performing the signing.
   */
  address: Address.Address
  /**
   * The [EIP-155](https://eips.ethereum.org/EIPS/eip-155) Chain ID to which the session is bound,
   */
  chainId: number
  /**
   * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) authority that is requesting the signing.
   */
  domain: string
  /**
   * Time when the signed authentication message is no longer valid.
   */
  expirationTime?: Date | undefined
  /**
   * Time when the message was generated, typically the current time.
   */
  issuedAt?: Date | undefined
  /**
   * A random string typically chosen by the relying party and used to prevent replay attacks.
   */
  nonce: string
  /**
   * Time when the signed authentication message will become valid.
   */
  notBefore?: Date | undefined
  /**
   * A system-specific identifier that may be used to uniquely refer to the sign-in request.
   */
  requestId?: string | undefined
  /**
   * A list of information or references to information the user wishes to have resolved as part of authentication by the relying party.
   */
  resources?: string[] | undefined
  /**
   * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986#section-3.1) URI scheme of the origin of the request.
   */
  scheme?: string | undefined
  /**
   * A human-readable ASCII assertion that the user will sign.
   */
  statement?: string | undefined
  /**
   * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) URI referring to the resource that is the subject of the signing (as in the subject of a claim).
   */
  uri: string
  /**
   * The current version of the SIWE Message.
   */
  version: '1'
}

/**
 * Creates [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) formatted message.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.createMessage({
 *   address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
 *   chainId: 1,
 *   domain: 'example.com',
 *   nonce: 'foobarbaz',
 *   uri: 'https://example.com/path',
 *   version: '1',
 * })
 * // @log: "example.com wants you to sign in with your Ethereum account:
 * // @log: 0xA0Cf798816D4b9b9866b5330EEa46a18382f251e
 * // @log:
 * // @log:
 * // @log: URI: https://example.com/path
 * // @log: Version: 1
 * // @log: Chain ID: 1
 * // @log: Nonce: foobarbaz
 * // @log: Issued At: 2023-02-01T00:00:00.000Z"
 * ```
 *
 * @param value - Values to use when creating EIP-4361 formatted message.
 * @returns EIP-4361 formatted message.
 */
export function createMessage(value: Message): string {
  const {
    chainId,
    domain,
    expirationTime,
    issuedAt = new Date(),
    nonce,
    notBefore,
    requestId,
    resources,
    scheme,
    uri,
    version,
  } = value

  // Validate fields
  {
    // Required fields
    // `Chain ID` is a run of digits (EIP-4361), so a negative, infinite or
    // unsafe integer would give a message that parses back as another chain.
    if (!Number.isSafeInteger(chainId) || chainId < 0)
      throw new InvalidMessageFieldError({
        field: 'chainId',
        metaMessages: [
          '- Chain ID must be a EIP-155 chain ID.',
          '- See https://eips.ethereum.org/EIPS/eip-155',
          '',
          `Provided value: ${chainId}`,
        ],
      })
    const host = domain.replace(userinfoRegex, '')
    if (
      !(
        domainRegex.test(host) ||
        ipRegex.test(host) ||
        localhostRegex.test(host) ||
        (domainIpLiteralRegex.test(host) && isAuthority(host))
      )
    )
      throw new InvalidMessageFieldError({
        field: 'domain',
        metaMessages: [
          '- Domain must be an RFC 3986 authority.',
          '- See https://www.rfc-editor.org/rfc/rfc3986',
          '',
          `Provided value: ${domain}`,
        ],
      })
    if (!nonceRegex.test(nonce))
      throw new InvalidMessageFieldError({
        field: 'nonce',
        metaMessages: [
          '- Nonce must be at least 8 characters.',
          '- Nonce must be alphanumeric.',
          '',
          `Provided value: ${nonce}`,
        ],
      })
    if (!isUri(uri))
      throw new InvalidMessageFieldError({
        field: 'uri',
        metaMessages: [
          '- URI must be a RFC 3986 URI referring to the resource that is the subject of the signing.',
          '- See https://www.rfc-editor.org/rfc/rfc3986',
          '',
          `Provided value: ${uri}`,
        ],
      })
    if (version !== '1')
      throw new InvalidMessageFieldError({
        field: 'version',
        metaMessages: [
          "- Version must be '1'.",
          '',
          `Provided value: ${version}`,
        ],
      })

    // Optional fields
    if (scheme && !schemeRegex.test(scheme))
      throw new InvalidMessageFieldError({
        field: 'scheme',
        metaMessages: [
          '- Scheme must be an RFC 3986 URI scheme.',
          '- See https://www.rfc-editor.org/rfc/rfc3986#section-3.1',
          '',
          `Provided value: ${scheme}`,
        ],
      })
    const statement = value.statement
    // `parseMessage` reads the statement with `.`, which stops at these.
    if (statement && /[\n\r\u2028\u2029]/.test(statement))
      throw new InvalidMessageFieldError({
        field: 'statement',
        metaMessages: [
          "- Statement must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').",
          '',
          `Provided value: ${statement}`,
        ],
      })
    // `parseMessage` reads `Request ID` with `.`, which stops at U+2028 and
    // U+2029, so a message with them would parse back as `{}`.
    if (requestId && /[\n\r\u2028\u2029]/.test(requestId))
      throw new InvalidMessageFieldError({
        field: 'requestId',
        metaMessages: [
          "- Request ID must not include a line break ('\\n', '\\r', '\\u2028' or '\\u2029').",
          '',
          `Provided value: ${requestId}`,
        ],
      })
  }

  // Construct message
  const address = Address.from(value.address, { checksum: true })
  const origin = (() => {
    if (scheme) return `${scheme}://${domain}`
    return domain
  })()
  const statement = (() => {
    // An empty statement is a statement line (EIP-4361 `statement` is `*(...)`).
    if (value.statement === undefined) return ''
    return `${value.statement}\n`
  })()
  const prefix = `${origin} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}`

  let suffix = `URI: ${uri}\nVersion: ${version}\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued At: ${toSiweDateTime('issuedAt', issuedAt)}`

  if (expirationTime)
    suffix += `\nExpiration Time: ${toSiweDateTime('expirationTime', expirationTime)}`
  if (notBefore)
    suffix += `\nNot Before: ${toSiweDateTime('notBefore', notBefore)}`
  if (requestId !== undefined) suffix += `\nRequest ID: ${requestId}`
  if (resources) {
    let content = '\nResources:'
    for (const resource of resources) {
      if (!isUri(resource))
        throw new InvalidMessageFieldError({
          field: 'resources',
          metaMessages: [
            '- Every resource must be a RFC 3986 URI.',
            '- See https://www.rfc-editor.org/rfc/rfc3986',
            '',
            `Provided value: ${resource}`,
          ],
        })
      content += `\n- ${resource}`
    }
    suffix += content
  }

  return `${prefix}\n${suffix}`
}

export declare namespace createMessage {
  type ErrorType =
    | Address.from.ErrorType
    | InvalidMessageFieldError
    | Errors.GlobalErrorType
}

/**
 * Generates random [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) nonce.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.generateNonce()
 * // @log: '65ed4681d4efe0270b923ff5f4b097b1c95974dc33aeebecd5724c42fd86dfd25dc70b27ef836b2aa22e68f19ebcccc1'
 * ```
 *
 * @returns Random nonce.
 */
export function generateNonce(): string {
  return Hex.random(48).slice(2)
}

/**
 * Check if the given URI is a valid [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) URI.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.isUri('https://example.com/foo')
 * // @log: true
 * ```
 *
 * @param value - Value to check.
 * @returns `false` if invalid, otherwise the valid URI.
 */
// based on https://github.com/ogt/valid-url
export function isUri(value: string): false | string {
  // check for illegal characters
  if (uriIllegalCharacterRegex.test(value)) return false

  // check for hex escapes that aren't complete
  if (uriInvalidEscapeRegex.test(value)) return false
  if (uriIncompleteEscapeRegex.test(value)) return false

  // from RFC 3986
  const splitted = splitUri(value)
  const scheme = splitted[1]
  const authority = splitted[2]
  const path = splitted[3]
  const query = splitted[4]
  const fragment = splitted[5]

  // scheme and path are required, though the path can be empty
  if (!(scheme?.length && path !== undefined)) return false

  // if authority is present, the path must be empty or begin with a /
  if (authority?.length) {
    if (!(path.length === 0 || /^\//.test(path))) return false
    if (!isAuthority(authority)) return false
  } else {
    // if authority is not present, the path must not start with //
    if (/^\/\//.test(path)) return false
  }

  // scheme must begin with a letter, then consist of letters, digits, +, ., or -
  if (!uriSchemeRegex.test(scheme.toLowerCase())) return false

  let out = ''
  // re-assemble the URL per section 5.3 in RFC 3986
  out += `${scheme}:`
  if (authority?.length) out += `//${authority}`

  out += path

  if (query?.length) out += `?${query}`
  if (fragment?.length) out += `#${fragment}`

  return out
}

function isAuthority(value: string) {
  const host = value.match(authorityHostRegex)?.[1]
  if (host === undefined) return false

  const ipLiteral = host.match(authorityIpLiteralRegex)?.[1]
  if (ipLiteral) {
    if (authorityIpFutureRegex.test(ipLiteral)) return true
    try {
      new URL(`http://[${ipLiteral}]`)
      return true
    } catch {
      return false
    }
  }

  return authorityRegNameRegex.test(host)
}

function splitUri(value: string) {
  return value.match(uriPartsRegex)!
}

/**
 * [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) formatted message into message fields object.
 *
 * The message can be the prefix (up to the statement), the suffix (from `URI`), or both.
 * Returns an empty object when the message has any other text, such as fields that are
 * out of order or text after the last field.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.parseMessage(`example.com wants you to sign in with your Ethereum account:
 * 0xA0Cf798816D4b9b9866b5330EEa46a18382f251e
 *
 * I accept the ExampleOrg Terms of Service: https://example.com/tos
 *
 * URI: https://example.com/path
 * Version: 1
 * Chain ID: 1
 * Nonce: foobarbaz
 * Issued At: 2023-02-01T00:00:00.000Z`)
 * // @log: {
 * // @log:   address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
 * // @log:   chainId: 1,
 * // @log:   domain: 'example.com',
 * // @log:   issuedAt: '2023-02-01T00:00:00.000Z',
 * // @log:   nonce: 'foobarbaz',
 * // @log:   statement: 'I accept the ExampleOrg Terms of Service: https://example.com/tos',
 * // @log:   uri: 'https://example.com/path',
 * // @log:   version: '1',
 * // @log: }
 * ```
 *
 * @param message - [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) formatted message.
 * @returns Message fields object.
 */
export function parseMessage(message: string): ExactPartial<Message> {
  const prefixMatch = message.match(prefixRegex)
  const { scheme, statement, ...prefix } = (prefixMatch?.groups ?? {}) as {
    address: Address.Address
    domain: string
    scheme?: string
    statement?: string
  }
  // The suffix starts where the prefix ends. Without a statement, the prefix
  // is followed by one more line feed (as `createMessage` emits) or by none.
  const rest = (() => {
    const rest = message.slice(prefixMatch?.[0].length ?? 0)
    if (prefixMatch && statement === undefined && rest.startsWith('\n'))
      return rest.slice(1)
    return rest
  })()
  const suffixMatch = rest.match(anchoredSuffixRegex)
  if (rest && !suffixMatch) return {}
  const {
    chainId,
    expirationTime,
    issuedAt,
    notBefore,
    requestId,
    resources: resources_,
    ...suffix
  } = (suffixMatch?.groups ?? {}) as {
    chainId: string
    expirationTime?: string
    issuedAt?: string
    nonce: string
    notBefore?: string
    requestId?: string
    resources?: string
    uri: string
    version: '1'
  }
  const resources = resources_?.split('\n- ').slice(1)
  // A `Chain ID` above `Number.MAX_SAFE_INTEGER` would round to another
  // number, so it is omitted rather than returned as a chain the message does
  // not name.
  const chainIdNumber = Number(chainId)
  return {
    ...prefix,
    ...suffix,
    ...(chainId && Number.isSafeInteger(chainIdNumber)
      ? { chainId: chainIdNumber }
      : {}),
    ...(expirationTime
      ? { expirationTime: parseSiweDateTime(expirationTime) }
      : {}),
    ...(issuedAt ? { issuedAt: parseSiweDateTime(issuedAt) } : {}),
    ...(notBefore ? { notBefore: parseSiweDateTime(notBefore) } : {}),
    // EIP-4361 allows an empty `statement` and an empty `request-id`, which are
    // different messages from omitting them. A group that did not match is
    // `undefined`; a group that matched empty is `''`.
    ...(requestId !== undefined ? { requestId } : {}),
    ...(resources ? { resources } : {}),
    ...(scheme ? { scheme } : {}),
    ...(statement !== undefined ? { statement } : {}),
  }
}

/**
 * Validates [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361) message.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.validateMessage({
 *   address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
 *   domain: 'example.com',
 *   message: {
 *     address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
 *     chainId: 1,
 *     domain: 'example.com',
 *     nonce: 'foobarbaz',
 *     uri: 'https://example.com/path',
 *     version: '1',
 *   },
 *   nonce: 'foobarbaz',
 * })
 * // @log: true
 * ```
 *
 * @param value - Values to use when validating EIP-4361 formatted message.
 * @returns Whether the message is valid.
 */
export function validateMessage(value: validateMessage.Value): boolean {
  const {
    address,
    chainId,
    domain,
    message,
    nonce,
    scheme,
    time = new Date(),
  } = value

  // `0` is a valid chain ID and `''` never matches a real field, so compare
  // against `undefined`: an empty expected value fails rather than skips the
  // check.
  if (chainId !== undefined && message.chainId !== chainId) return false
  if (domain !== undefined && message.domain !== domain) return false
  if (nonce !== undefined && message.nonce !== nonce) return false
  // EIP-4361: if `scheme` is not specified, HTTPS is assumed by default.
  if (scheme !== undefined && (message.scheme ?? 'https') !== scheme)
    return false

  // EIP-4361 requires `nonce = 8*( ALPHA / DIGIT )` and `version = "1"`.
  if (message.nonce !== undefined && !nonceRegex.test(message.nonce))
    return false
  if (message.version !== undefined && message.version !== '1') return false
  // EIP-4361 requires `uri` and every resource to be RFC 3986 URIs.
  if (message.uri !== undefined && !isUri(message.uri)) return false
  if (message.resources?.some((resource) => !isUri(resource))) return false

  if (Number.isNaN(time.getTime())) return false

  if (message.issuedAt && Number.isNaN(message.issuedAt.getTime())) return false

  if (message.expirationTime) {
    if (Number.isNaN(message.expirationTime.getTime())) return false
    if (time >= message.expirationTime) return false
  }
  if (message.notBefore) {
    if (Number.isNaN(message.notBefore.getTime())) return false
    if (time < message.notBefore) return false
  }

  try {
    if (!message.address) return false
    if (address !== undefined && !Address.isEqual(message.address, address))
      return false
  } catch {
    return false
  }

  return true
}

export declare namespace validateMessage {
  interface Value {
    /**
     * Ethereum address to check against.
     */
    address?: Address.Address | undefined
    /**
     * [EIP-155](https://eips.ethereum.org/EIPS/eip-155) Chain ID to check against.
     */
    chainId?: number | undefined
    /**
     * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) authority to check against.
     */
    domain?: string | undefined
    /**
     * EIP-4361 message fields.
     */
    message: ExactPartial<Message>
    /**
     * Random string to check against.
     */
    nonce?: string | undefined
    /**
     * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986#section-3.1) URI scheme to check against.
     * If the message omits `scheme`, `https` is assumed ([EIP-4361](https://eips.ethereum.org/EIPS/eip-4361)).
     */
    scheme?: string | undefined
    /**
     * Current time to check optional `expirationTime` and `notBefore` fields.
     *
     * @default new Date()
     */
    time?: Date | undefined
  }
}

/**
 * Thrown when a field in a SIWE Message is invalid.
 *
 * @example
 * ```ts twoslash
 * import { Siwe } from 'ox'
 *
 * Siwe.createMessage({
 *   address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
 *   chainId: 1.1,
 *   domain: 'example.com',
 *   nonce: 'foobarbaz',
 *   uri: 'https://example.com/path',
 *   version: '1',
 * })
 * // @error: Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".
 * // @error: - Chain ID must be a EIP-155 chain ID.
 * // @error: - See https://eips.ethereum.org/EIPS/eip-155
 * // @error: Provided value: 1.1
 * ```
 */
export class InvalidMessageFieldError extends Errors.BaseError {
  override readonly name = 'Siwe.InvalidMessageFieldError'

  constructor(parameters: {
    field: string
    metaMessages?: string[] | undefined
  }) {
    const { field, metaMessages } = parameters
    super(`Invalid Sign-In with Ethereum message field "${field}".`, {
      metaMessages,
    })
  }
}
