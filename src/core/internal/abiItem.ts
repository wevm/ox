import type * as abitype from 'abitype'
import type * as Abi from '../Abi.js'
import type * as AbiItem from '../AbiItem.js'
import type * as AbiParameters from '../AbiParameters.js'
import * as Address from '../Address.js'
import * as Errors from '../Errors.js'
import * as Hex from '../Hex.js'
import { getArrayComponents, type ToPrimitiveTypes } from './abiParameters.js'
import type {
  Compute,
  IsNever,
  IsUnion,
  TypeErrorMessage,
  UnionToTuple,
} from './types.js'

/** @internal */
export type ExtractArgs<
  abi extends Abi.Abi | readonly unknown[] = Abi.Abi,
  name extends AbiItem.Name<abi> = AbiItem.Name<abi>,
> =
  ToPrimitiveTypes<
    AbiItem.FromAbi<abi extends Abi.Abi ? abi : Abi.Abi, name>['inputs'],
    'inputs'
  > extends infer args
    ? [args] extends [never]
      ? readonly unknown[]
      : args
    : readonly unknown[]

/** @internal */
export type ExtractForArgs<
  abi extends Abi.Abi,
  name extends AbiItem.Name<abi>,
  args extends ExtractArgs<abi, name>,
> =
  IsUnion<name> extends true
    ? {
        [key in keyof abi]: abi[key] extends { name: name } ? abi[key] : never
      }[number]
    : AbiItem.FromAbi<abi, name> extends infer abiItem extends
          AbiItem.AbiItem & {
            inputs: readonly abitype.AbiParameter[]
          }
      ? IsUnion<abiItem> extends true // narrow overloads using `args` by converting to tuple and filtering out overloads that don't match
        ? UnionToTuple<abiItem> extends infer abiItems extends
            readonly (AbiItem.AbiItem & {
              inputs: readonly abitype.AbiParameter[]
            })[]
          ? IsNever<TupleToUnion<abiItems, abi, name, args>> extends true
            ? Compute<
                abiItems[0] & {
                  readonly overloads: UnionToTuple<
                    Exclude<abiItems[number], abiItems[0]>
                  >
                }
              >
            : readonly [] extends args
              ? TupleToUnion<abiItems, abi, name, args> extends infer zero
                ? Compute<
                    zero & {
                      readonly overloads: UnionToTuple<
                        Exclude<abiItems[number], zero>
                      >
                    }
                  >
                : never
              : TupleToUnion<abiItems, abi, name, args> // convert back to union (removes `never` tuple entries: `['foo', never, 'bar'][number]` => `'foo' | 'bar'`)
          : never
        : abiItem
      : never

/** @internal */
export type TupleToUnion<
  abiItems extends readonly {
    inputs: readonly abitype.AbiParameter[]
  }[],
  abi extends Abi.Abi,
  name extends AbiItem.Name<abi>,
  args extends ExtractArgs<abi, name>,
> = {
  [k in keyof abiItems]: (
    readonly [] extends args
      ? readonly [] // fallback to `readonly []` if `args` has no value (e.g. `args` property not provided)
      : args
  ) extends ToPrimitiveTypes<abiItems[k]['inputs'], 'inputs'>
    ? abiItems[k]
    : never
}[number]

/** @internal */
export type ErrorSignature<
  name extends string = string,
  parameters extends string = string,
> = `error ${name}(${parameters})`

/** @internal */
export type IsErrorSignature<signature extends string> =
  signature extends ErrorSignature<infer name> ? IsName<name> : false

/** @internal */
export type EventSignature<
  name extends string = string,
  parameters extends string = string,
> = `event ${name}(${parameters})`

/** @internal */
export type IsEventSignature<signature extends string> =
  signature extends EventSignature<infer name> ? IsName<name> : false

/** @internal */
export type FunctionSignature<
  name extends string = string,
  tail extends string = string,
> = `function ${name}(${tail}`
export type IsFunctionSignature<signature> =
  signature extends FunctionSignature<infer name>
    ? IsName<name> extends true
      ? signature extends ValidFunctionSignatures
        ? true
        : // Check that `Parameters` is not absorbing other types (e.g. `returns`)
          signature extends `function ${string}(${infer parameters})`
          ? parameters extends InvalidFunctionParameters
            ? false
            : true
          : false
      : false
    : false
/** @internal */
export type Scope = 'public' | 'external' // `internal` or `private` functions wouldn't make it to ABI so can ignore

/** @internal */
export type Returns = `returns (${string})` | `returns(${string})`

// Almost all valid function signatures, except `function ${string}(${infer parameters})` since `parameters` can absorb returns
/** @internal */
export type ValidFunctionSignatures =
  | `function ${string}()`
  // basic
  | `function ${string}() ${Returns}`
  | `function ${string}() ${abitype.AbiStateMutability}`
  | `function ${string}() ${Scope}`
  // combinations
  | `function ${string}() ${abitype.AbiStateMutability} ${Returns}`
  | `function ${string}() ${Scope} ${Returns}`
  | `function ${string}() ${Scope} ${abitype.AbiStateMutability}`
  | `function ${string}() ${Scope} ${abitype.AbiStateMutability} ${Returns}`
  // Parameters
  | `function ${string}(${string}) ${Returns}`
  | `function ${string}(${string}) ${abitype.AbiStateMutability}`
  | `function ${string}(${string}) ${Scope}`
  | `function ${string}(${string}) ${abitype.AbiStateMutability} ${Returns}`
  | `function ${string}(${string}) ${Scope} ${Returns}`
  | `function ${string}(${string}) ${Scope} ${abitype.AbiStateMutability}`
  | `function ${string}(${string}) ${Scope} ${abitype.AbiStateMutability} ${Returns}`

/** @internal */
export type StructSignature<
  name extends string = string,
  properties extends string = string,
> = `struct ${name} {${properties}}`

/** @internal */
export type IsStructSignature<signature extends string> =
  signature extends StructSignature<infer name> ? IsName<name> : false

/** @internal */
export type ConstructorSignature<tail extends string = string> =
  `constructor(${tail}`

/** @internal */
export type IsConstructorSignature<signature> =
  signature extends ConstructorSignature
    ? signature extends ValidConstructorSignatures
      ? true
      : false
    : false

/** @internal */
export type ValidConstructorSignatures =
  | `constructor(${string})`
  | `constructor(${string}) payable`

/** @internal */
export type FallbackSignature<abiStateMutability extends '' | ' payable' = ''> =
  `fallback() external${abiStateMutability}`

/** @internal */
export type ReceiveSignature = 'receive() external payable'

// TODO: Maybe use this for signature validation one day
// https://twitter.com/devanshj__/status/1610423724708343808
/** @internal */
export type IsSignature<type extends string> =
  | (IsErrorSignature<type> extends true ? true : never)
  | (IsEventSignature<type> extends true ? true : never)
  | (IsFunctionSignature<type> extends true ? true : never)
  | (IsStructSignature<type> extends true ? true : never)
  | (IsConstructorSignature<type> extends true ? true : never)
  | (type extends FallbackSignature ? true : never)
  | (type extends ReceiveSignature ? true : never) extends infer condition
  ? [condition] extends [never]
    ? false
    : true
  : false

/** @internal */
export type Signature<
  string1 extends string,
  string2 extends string | unknown = unknown,
> =
  IsSignature<string1> extends true
    ? string1
    : string extends string1 // if exactly `string` (not narrowed), then pass through as valid
      ? string1
      : TypeErrorMessage<`Signature "${string1}" is invalid${string2 extends string
          ? ` at position ${string2}`
          : ''}.`>

/** @internal */
export type Signatures<signatures extends readonly string[]> = {
  [key in keyof signatures]: Signature<signatures[key], key>
}

/** @internal */
export type IsName<name extends string> = name extends ''
  ? false
  : ValidateName<name> extends name
    ? true
    : false

/** @internal */
export type ValidateName<
  name extends string,
  checkCharacters extends boolean = false,
> = name extends `${string}${' '}${string}`
  ? TypeErrorMessage<`Identifier "${name}" cannot contain whitespace.`>
  : IsSolidityKeyword<name> extends true
    ? TypeErrorMessage<`"${name}" is a protected Solidity keyword.`>
    : name extends `${number}`
      ? TypeErrorMessage<`Identifier "${name}" cannot be a number string.`>
      : name extends `${number}${string}`
        ? TypeErrorMessage<`Identifier "${name}" cannot start with a number.`>
        : checkCharacters extends true
          ? IsValidCharacter<name> extends true
            ? name
            : TypeErrorMessage<`"${name}" contains invalid character.`>
          : name

/** @internal */
export type IsSolidityKeyword<type extends string> =
  type extends SolidityKeywords ? true : false

/** @internal */
export type SolidityKeywords =
  | 'after'
  | 'alias'
  | 'anonymous'
  | 'apply'
  | 'auto'
  | 'byte'
  | 'calldata'
  | 'case'
  | 'catch'
  | 'constant'
  | 'copyof'
  | 'default'
  | 'defined'
  | 'error'
  | 'event'
  | 'external'
  | 'false'
  | 'final'
  | 'function'
  | 'immutable'
  | 'implements'
  | 'in'
  | 'indexed'
  | 'inline'
  | 'internal'
  | 'let'
  | 'mapping'
  | 'match'
  | 'memory'
  | 'mutable'
  | 'null'
  | 'of'
  | 'override'
  | 'partial'
  | 'private'
  | 'promise'
  | 'public'
  | 'pure'
  | 'reference'
  | 'relocatable'
  | 'return'
  | 'returns'
  | 'sizeof'
  | 'static'
  | 'storage'
  | 'struct'
  | 'super'
  | 'supports'
  | 'switch'
  | 'this'
  | 'true'
  | 'try'
  | 'typedef'
  | 'typeof'
  | 'var'
  | 'view'
  | 'virtual'
  | `address${`[${string}]` | ''}`
  | `bool${`[${string}]` | ''}`
  | `string${`[${string}]` | ''}`
  | `tuple${`[${string}]` | ''}`
  | `bytes${number | ''}${`[${string}]` | ''}`
  | `${'u' | ''}int${number | ''}${`[${string}]` | ''}`

/** @internal */
export type IsValidCharacter<character extends string> =
  character extends `${ValidCharacters}${infer tail}`
    ? tail extends ''
      ? true
      : IsValidCharacter<tail>
    : false

// biome-ignore format: no formatting
/** @internal */
export type ValidCharacters =
  // uppercase letters
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'P'
  | 'Q'
  | 'R'
  | 'S'
  | 'T'
  | 'U'
  | 'V'
  | 'W'
  | 'X'
  | 'Y'
  | 'Z'
  // lowercase letters
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f'
  | 'g'
  | 'h'
  | 'i'
  | 'j'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'o'
  | 'p'
  | 'q'
  | 'r'
  | 's'
  | 't'
  | 'u'
  | 'v'
  | 'w'
  | 'x'
  | 'y'
  | 'z'
  // numbers
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  // special characters
  | '_'
  | '$'

// Template string inference can absorb `returns`:
// type Result = `function foo(string) return s (uint256)` extends `function ${string}(${infer Parameters})` ? Parameters : never
// //   ^? type Result = "string ) return s (uint256"
// So we need to validate against `returns` keyword with all combinations of whitespace
/** @internal */
export type InvalidFunctionParameters =
  | `${string}${MangledReturns} (${string}`
  | `${string}) ${MangledReturns}${string}`
  | `${string})${string}${MangledReturns}${string}(${string}`

// r_e_t_u_r_n_s
/** @internal */
export type MangledReturns =
  // Single
  | `r${string}eturns`
  | `re${string}turns`
  | `ret${string}urns`
  | `retu${string}rns`
  | `retur${string}ns`
  | `return${string}s`
  // Double
  // `r_e*`
  | `r${string}e${string}turns`
  | `r${string}et${string}urns`
  | `r${string}etu${string}rns`
  | `r${string}etur${string}ns`
  | `r${string}eturn${string}s`
  // `re_t*`
  | `re${string}t${string}urns`
  | `re${string}tu${string}rns`
  | `re${string}tur${string}ns`
  | `re${string}turn${string}s`
  // `ret_u*`
  | `ret${string}u${string}rns`
  | `ret${string}ur${string}ns`
  | `ret${string}urn${string}s`
  // `retu_r*`
  | `retu${string}r${string}ns`
  | `retu${string}rn${string}s`
  // `retur_n*`
  | `retur${string}n${string}s`
  // Triple
  // `r_e_t*`
  | `r${string}e${string}t${string}urns`
  | `r${string}e${string}tu${string}rns`
  | `r${string}e${string}tur${string}ns`
  | `r${string}e${string}turn${string}s`
  // `re_t_u*`
  | `re${string}t${string}u${string}rns`
  | `re${string}t${string}ur${string}ns`
  | `re${string}t${string}urn${string}s`
  // `ret_u_r*`
  | `ret${string}u${string}r${string}ns`
  | `ret${string}u${string}rn${string}s`
  // `retu_r_n*`
  | `retu${string}r${string}n${string}s`
  // Quadruple
  // `r_e_t_u*`
  | `r${string}e${string}t${string}u${string}rns`
  | `r${string}e${string}t${string}ur${string}ns`
  | `r${string}e${string}t${string}urn${string}s`
  // `re_t_u_r*`
  | `re${string}t${string}u${string}r${string}ns`
  | `re${string}t${string}u${string}rn${string}s`
  // `ret_u_r_n*`
  | `ret${string}u${string}r${string}n${string}s`
  // Quintuple
  // `r_e_t_u_r*`
  | `r${string}e${string}t${string}u${string}r${string}ns`
  | `r${string}e${string}t${string}u${string}rn${string}s`
  // `re_t_u_r_n*`
  | `re${string}t${string}u${string}r${string}n${string}s`
  // Sextuple
  // `r_e_t_u_r_n_s`
  | `r${string}e${string}t${string}u${string}r${string}n${string}s`

/** @internal */
export type Widen<type> =
  | ([unknown] extends [type] ? unknown : never)
  | (type extends Function ? type : never)
  | (type extends abitype.ResolvedRegister['bigIntType'] ? bigint : never)
  | (type extends boolean ? boolean : never)
  | (type extends abitype.ResolvedRegister['intType'] ? number : never)
  | (type extends string
      ? type extends abitype.ResolvedRegister['addressType']
        ? abitype.ResolvedRegister['addressType']
        : type extends abitype.ResolvedRegister['bytesType']['inputs']
          ? abitype.ResolvedRegister['bytesType']
          : string
      : never)
  | (type extends readonly [] ? readonly [] : never)
  | (type extends Record<string, unknown>
      ? { [K in keyof type]: Widen<type[K]> }
      : never)
  | (type extends { length: number }
      ? {
          [K in keyof type]: Widen<type[K]>
        } extends infer Val extends readonly unknown[]
        ? readonly [...Val]
        : never
      : never)

/** @internal */
export function normalizeSignature(signature: string): string {
  let active = true
  let last = ''
  let level = 0
  let result = ''
  let valid = false

  for (let i = 0; i < signature.length; i++) {
    const char = signature[i]!

    // If the character is a separator, we want to reactivate.
    if (['(', ')', ','].includes(char)) active = true

    // If the character is a "level" token, we want to increment/decrement.
    if (char === '(') level++
    if (char === ')') level--

    // If we aren't active, we don't want to mutate the result.
    if (!active) continue

    // Match the whitespace that human-readable ABI parsing accepts (`\s`).
    // Check the common space first to keep the regex off the hot path.
    const code = char.charCodeAt(0)
    const whitespace =
      code === 32 || ((code < 33 || code > 126) && whitespaceRegex.test(char))

    // If level === 0, we are at the definition level.
    if (level === 0) {
      if (whitespace && ['event', 'function', 'error', ''].includes(result))
        result = ''
      else {
        result += char

        // If we are at the end of the definition, we must be finished.
        if (char === ')') {
          valid = true
          break
        }
      }

      continue
    }

    // Ignore whitespace
    if (whitespace) {
      // Whitespace directly after a `(` or `,` separator is leading whitespace.
      // Otherwise, it ends the type, so we want to deactivate.
      if (last !== ',' && last !== '(') {
        last = ''
        active = false
      }
      continue
    }

    result += char
    last = char
  }

  if (!valid) throw new Errors.BaseError('Unable to normalize signature.')

  // Whitespace between the name and its parameters is not part of the name.
  if (spacedName(signature)) result = result.replace(spacedNameRegex, '(')

  // `tuple(...)` is the same type as `(...)`, and `uint` and `int` are aliases
  // of `uint256` and `int256`: signatures and selectors use the canonical types.
  return result.replace(tupleKeywordRegex, '$1').replace(intAliasRegex, '$&256')
}

/** @internal */
export declare namespace normalizeSignature {
  export type ErrorType = Errors.BaseError | Errors.GlobalErrorType
}

/** A whitespace character, as human-readable ABI parsing accepts it. */
const whitespaceRegex = /\s/

/** Whitespace before the first `(`, which starts the parameter list. */
const spacedNameRegex = /\s+\(/

/** Whether whitespace separates a signature's name from its parameters. */
function spacedName(signature: string) {
  const index = signature.indexOf('(')
  const code = signature.charCodeAt(index - 1)
  return (
    code === 32 ||
    ((code < 33 || code > 126) && whitespaceRegex.test(signature[index - 1]!))
  )
}

/** A `tuple` keyword before a parenthesized parameter list. */
const tupleKeywordRegex = /([(,])tuple(?=\()/g

/** A `uint` or `int` parameter type, an alias of `uint256` or `int256`. */
const intAliasRegex = /[(,]u?int(?=[),[])/g

/**
 * `(u)int<M>` regex: (un)signed integer type of `M` bits, `0 < M <= 256`,
 * `M % 8 == 0`. Hoisted to module scope; the prior literal at the call
 * site was recompiled per overload-resolution iteration.
 *
 * @internal
 */
const integerTypeRegex =
  /^u?int(8|16|24|32|40|48|56|64|72|80|88|96|104|112|120|128|136|144|152|160|168|176|184|192|200|208|216|224|232|240|248|256)?$/

/**
 * `bytes<M>` regex: binary type of `M` bytes, `0 < M <= 32`.
 *
 * @internal
 */
const fixedBytesTypeRegex = /^bytes([1-9]|1[0-9]|2[0-9]|3[0-2])?$/

/** @internal */
export function isArgOfType(
  arg: unknown,
  abiParameter: AbiParameters.Parameter,
): boolean {
  const argType = typeof arg
  const abiParameterType = abiParameter.type
  switch (abiParameterType) {
    case 'address':
      return Address.validate(arg as Address.Address, { strict: false })
    case 'bool':
      return argType === 'boolean'
    case 'function':
      return argType === 'string'
    case 'string':
      return argType === 'string'
    default: {
      if (abiParameterType === 'tuple' && 'components' in abiParameter) {
        // An array has one entry per component. A longer one fits a wider tuple.
        if (Array.isArray(arg) && arg.length !== abiParameter.components.length)
          return false
        return Object.values(abiParameter.components).every(
          (component, index) => {
            return (
              argType === 'object' &&
              isArgOfType(
                getComponentValue(arg, component, index),
                component as AbiParameters.Parameter,
              )
            )
          },
        )
      }

      const integerMatch = integerTypeRegex.exec(abiParameterType)
      if (integerMatch) {
        if (typeof arg !== 'bigint' && typeof arg !== 'number') return false
        if (typeof arg === 'number' && !Number.isInteger(arg)) return false

        // An overload whose integer range excludes the value does not match.
        const signed = abiParameterType.startsWith('int')
        const bits = Number.parseInt(integerMatch[1] ?? '256', 10)
        const max = 2n ** (BigInt(bits) - (signed ? 1n : 0n)) - 1n
        const min = signed ? -max - 1n : 0n
        return arg >= min && arg <= max
      }

      if (fixedBytesTypeRegex.test(abiParameterType)) {
        if (typeof arg !== 'string' && !(arg instanceof Uint8Array))
          return false
        // An overload whose fixed size differs from the value does not match.
        const bytes = abiParameterType.slice(5)
        // Dynamic `bytes` is hex or raw bytes. A plain string is only `string`.
        if (!bytes) return arg instanceof Uint8Array || Hex.validate(arg)
        if (arg instanceof Uint8Array)
          return arg.length === Number.parseInt(bytes, 10)
        if (!Hex.validate(arg)) return false
        return Hex.size(arg as Hex.Hex) === Number.parseInt(bytes, 10)
      }

      // Fixed-length (`<type>[M]`) and dynamic (`<type>[]`) arrays.
      const arrayComponents = getArrayComponents(abiParameterType)
      if (arrayComponents) {
        const [length, type] = arrayComponents
        return (
          Array.isArray(arg) &&
          (length === null || arg.length === length) &&
          arg.every((x: unknown) =>
            isArgOfType(x, {
              ...abiParameter,
              type,
            } as AbiParameters.Parameter),
          )
        )
      }

      return false
    }
  }
}

/** @internal */
export function getAmbiguousTypes(
  sourceParameters: readonly AbiParameters.Parameter[],
  targetParameters: readonly AbiParameters.Parameter[],
  args: ExtractArgs,
): AbiParameters.Parameter['type'][] | undefined {
  // Indexed `for` loop instead of `for...in` (which iterates inherited
  // enumerable keys and is materially slower on arrays).
  for (
    let parameterIndex = 0;
    parameterIndex < sourceParameters.length;
    parameterIndex++
  ) {
    const sourceParameter = sourceParameters[parameterIndex]!
    const targetParameter = targetParameters[parameterIndex]
    if (!targetParameter) continue

    if (
      sourceParameter.type === 'tuple' &&
      targetParameter.type === 'tuple' &&
      'components' in sourceParameter &&
      'components' in targetParameter
    ) {
      const value = args[parameterIndex]
      const types = getAmbiguousTypes(
        sourceParameter.components,
        targetParameter.components,
        sourceParameter.components.map((component, index) =>
          getComponentValue(value, component, index),
        ),
      )
      if (types) return types
      continue
    }

    const sourceArray = getArrayComponents(sourceParameter.type)
    const targetArray = getArrayComponents(targetParameter.type)
    if (sourceArray && targetArray) {
      // Every item matches both element types, so the first item (or `undefined` for an empty array) decides.
      const types = getAmbiguousTypes(
        [
          {
            ...sourceParameter,
            type: sourceArray[1],
          } as AbiParameters.Parameter,
        ],
        [
          {
            ...targetParameter,
            type: targetArray[1],
          } as AbiParameters.Parameter,
        ],
        [(args[parameterIndex] as readonly unknown[] | undefined)?.[0]],
      )
      if (types) return types
      // Same element type, different array shape: `uint256[]` and `uint256[2]`
      // both accept `[1n, 1n]`, but one is dynamic and the other is static.
      // Skip this when the element types differ. `string[]` vs `address[]`
      // stays unambiguous for a non-address string.
      if (
        sourceArray[1] === targetArray[1] &&
        sourceParameter.type !== targetParameter.type
      )
        return [sourceParameter.type, targetParameter.type]
      continue
    }

    const sourceType = sourceParameter.type
    const targetType = targetParameter.type
    const arg = args[parameterIndex] as Address.Address

    const ambiguous = (() => {
      // An `undefined` value comes from an empty array, which matches both types.
      // This stays above the catch-all: a non-address string is not ambiguous.
      if (
        (sourceType === 'address' && targetType === 'string') ||
        (sourceType === 'string' && targetType === 'address') ||
        (sourceType === 'address' && targetType === 'bytes') ||
        (sourceType === 'bytes' && targetType === 'address')
      )
        return arg === undefined || Address.validate(arg, { strict: false })
      // Distinct types that both matched cannot be distinguished at runtime
      // (e.g. `bytes` vs `bytes32`, `uint256` vs `int256`, `address` vs `bytes20`).
      return sourceType !== targetType
    })()

    if (ambiguous) return [sourceType, targetType]
  }

  return
}

/**
 * True when no object in `arg`, at any depth, has keys its tuple does not name.
 *
 * @internal
 */
export function fitsKeys(
  arg: unknown,
  abiParameter: AbiParameters.Parameter,
): boolean {
  if (typeof arg !== 'object' || arg === null) return true
  const arrayComponents = getArrayComponents(abiParameter.type)
  if (arrayComponents)
    return (arg as readonly unknown[]).every((item) =>
      fitsKeys(item, {
        ...abiParameter,
        type: arrayComponents[1],
      } as AbiParameters.Parameter),
    )
  if (!('components' in abiParameter)) return true
  const { components } = abiParameter
  if (
    !Array.isArray(arg) &&
    Object.keys(arg).some(
      (key) => !components.some((component) => component.name === key),
    )
  )
    return false
  return components.every((component, index) =>
    fitsKeys(
      getComponentValue(arg, component, index),
      component as AbiParameters.Parameter,
    ),
  )
}

// Reads a tuple component's value by index from arrays and by name from objects, like `AbiParameters.encode`.
function getComponentValue(
  arg: unknown,
  component: AbiParameters.Parameter,
  index: number,
): unknown {
  if (Array.isArray(arg)) return arg[index]
  return (arg as Record<string, unknown> | undefined)?.[component.name!]
}
