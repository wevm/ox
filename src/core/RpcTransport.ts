import * as Errors from './Errors.js'
import { getUrl } from './internal/errors.js'
import * as promise from './internal/promise.js'
import type * as RpcSchema_internal from './internal/rpcSchema.js'
import * as internal from './internal/rpcTransport.js'
import type { Compute } from './internal/types.js'
import type * as RpcResponse from './RpcResponse.js'
import type * as RpcSchema from './RpcSchema.js'

/** Root type for an RPC Transport. */
export type RpcTransport<
  raw extends boolean = false,
  options extends Record<string, unknown> = {},
  schema extends RpcSchema.Generic = RpcSchema.Default,
> = Compute<{
  request: RequestFn<raw, options, schema>
}>

/** HTTP-based RPC Transport. */
export type Http<
  raw extends boolean = false,
  schema extends RpcSchema.Generic = RpcSchema.Default,
> = RpcTransport<raw, HttpOptions, schema>

export type HttpOptions = {
  /** Request configuration to pass to `fetch`. */
  fetchOptions?:
    | Omit<RequestInit, 'body'>
    | ((
        method: RpcSchema.Generic['Request'],
      ) => Omit<RequestInit, 'body'> | Promise<Omit<RequestInit, 'body'>>)
    | undefined
  /** Function to use to make the request. @default fetch */
  fetchFn?: typeof fetch | undefined
  /** Timeout for the request in milliseconds. @default 10_000 */
  timeout?: number | undefined
}

export type RequestFn<
  raw extends boolean = false,
  options extends Record<string, unknown> = {},
  schema extends RpcSchema.Generic = RpcSchema.Default,
> = <
  methodName extends RpcSchema.MethodNameGeneric,
  raw_override extends boolean | undefined = undefined,
>(
  parameters: Compute<
    RpcSchema_internal.ExtractRequestOpaque<schema, methodName>
  >,
  options?: internal.Options<raw_override, options, schema>,
) => Promise<
  raw_override extends boolean
    ? raw_override extends true
      ? RpcResponse.RpcResponse<RpcSchema.ExtractReturnType<schema, methodName>>
      : RpcSchema.ExtractReturnType<schema, methodName>
    : raw extends true
      ? RpcResponse.RpcResponse<RpcSchema.ExtractReturnType<schema, methodName>>
      : RpcSchema.ExtractReturnType<schema, methodName>
>

/**
 * Creates a HTTP JSON-RPC Transport from a URL.
 *
 * @example
 * ```ts twoslash
 * import { RpcTransport } from 'ox'
 *
 * const transport = RpcTransport.fromHttp(
 *   'https://1.rpc.thirdweb.com'
 * )
 *
 * const blockNumber = await transport.request({
 *   method: 'eth_blockNumber'
 * })
 * // @log: '0x1a2b3c'
 * ```
 *
 * @param url - URL to perform the JSON-RPC requests to.
 * @param options - Transport options.
 * @returns HTTP JSON-RPC Transport.
 */
export function fromHttp<
  raw extends boolean = false,
  schema extends RpcSchema.Schema = RpcSchema.Default,
>(
  url: string,
  options: fromHttp.Options<raw, schema> = {},
): Http<raw, RpcSchema.ToGeneric<schema>> {
  return internal.create<HttpOptions, RpcSchema.ToGeneric<schema>, raw>(
    {
      async request(body_, options_) {
        const {
          fetchFn = options.fetchFn ?? fetch,
          fetchOptions: fetchOptions_ = options.fetchOptions,
          timeout = options.timeout ?? 10_000,
        } = options_

        const body = JSON.stringify(body_)

        const fetchOptions =
          typeof fetchOptions_ === 'function'
            ? await fetchOptions_(body_)
            : fetchOptions_

        const { response, text } = await promise.withTimeout(
          async ({ signal }) => {
            const externalSignal = fetchOptions?.signal
            const timeoutSignal = timeout > 0 ? signal : null
            const signals = [externalSignal, timeoutSignal].filter(
              (s): s is AbortSignal => Boolean(s),
            )
            const composedSignal = (() => {
              if (signals.length < 2) return signals[0] ?? null
              // Runtimes without `AbortSignal.any` (e.g. Node < 18.17) keep
              // only the caller's signal.
              if (typeof AbortSignal.any !== 'function') return signals[0]!
              return AbortSignal.any(signals)
            })()
            // Merge through `Headers` so a caller's header replaces the default
            // whatever its casing, and keep a plain object for `fetchFn`.
            const headers: Record<string, string> = {}
            for (const source of [
              { 'Content-Type': 'application/json' },
              fetchOptions?.headers,
            ])
              new Headers(source).forEach((value, key) => {
                headers[key] = value
              })
            const init: RequestInit = {
              ...fetchOptions,
              body,
              headers,
              method: fetchOptions?.method ?? 'POST',
              signal: composedSignal,
            }
            const response = await fetchFn(url, init)
            // Read the body within the timeout too, so a response that stalls
            // after its headers cannot hang the request.
            return { response, text: await response.text() }
          },
          {
            timeout,
            signal: true,
          },
        )

        // Always read as text so we can handle empty bodies and non-JSON
        // payloads (some servers return `Content-Type: application/json` with
        // an empty body for error responses).
        const data = (() => {
          if (text === '') {
            if (response.ok)
              throw new MalformedResponseError({ response: text })
            return { error: undefined }
          }
          try {
            return JSON.parse(text)
          } catch {
            if (response.ok)
              throw new MalformedResponseError({
                response: text,
              })
            return { error: text }
          }
        })()

        if (!response.ok) {
          const error = (data as { error?: unknown })?.error
          throw new HttpError({
            body,
            details:
              typeof error === 'string'
                ? error
                : error
                  ? JSON.stringify(error)
                  : response.statusText,
            response,
            url,
          })
        }

        // JSON-RPC 2.0 §5: the response `id` must equal the request `id`, or be
        // `null` on an error the server could not tie to a request.
        const id = (data as { id?: unknown } | null)?.id
        if (
          id !== undefined &&
          id !== body_.id &&
          !(id === null && 'error' in (data as object))
        )
          throw new ResponseIdMismatchError({ id, requestId: body_.id })

        return data as never
      },
    },
    { raw: options.raw },
  )
}

export declare namespace fromHttp {
  type Options<
    raw extends boolean = false,
    schema extends RpcSchema.Schema = RpcSchema.Default,
  > = internal.Options<raw, HttpOptions, schema>

  type ErrorType =
    | promise.withTimeout.ErrorType
    | HttpError
    | ResponseIdMismatchError
    | Errors.GlobalErrorType
}

/** Thrown when a HTTP request fails. */
export class HttpError extends Errors.BaseError {
  override readonly name = 'RpcTransport.HttpError'

  constructor({
    body,
    details,
    response,
    url,
  }: {
    body: unknown
    details: string
    response: Response
    url: string
  }) {
    super('HTTP request failed.', {
      details,
      metaMessages: [
        `Status: ${response.status}`,
        `URL: ${getUrl(url)}`,
        body
          ? `Body: ${typeof body === 'string' ? body : JSON.stringify(body)}`
          : undefined,
      ],
    })
  }
}

/** Thrown when a HTTP response is malformed. */
export class MalformedResponseError extends Errors.BaseError {
  override readonly name = 'RpcTransport.MalformedResponseError'

  constructor({ response }: { response: string }) {
    super('HTTP Response could not be parsed as JSON.', {
      metaMessages: [`Response: ${response}`],
    })
  }
}

/** Thrown when a JSON-RPC response's `id` does not match its request's `id`. */
export class ResponseIdMismatchError extends Errors.BaseError {
  override readonly name = 'RpcTransport.ResponseIdMismatchError'

  constructor({ id, requestId }: { id: unknown; requestId: number }) {
    super('JSON-RPC response `id` does not match the request `id`.', {
      metaMessages: [
        `Request id: ${requestId}`,
        `Response id: ${JSON.stringify(id)}`,
      ],
    })
  }
}
