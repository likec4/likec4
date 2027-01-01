import type {
  IsAny,
  IsNever,
  Or,
  Simplify,
  UnionToIntersection,
} from 'type-fest'
import type { ProjectId } from './scalar'
import { omitBy } from 'remeda'

export type NonEmptyArray<T> = [T, ...T[]]

export type NonEmptyReadonlyArray<T> = readonly [T, ...T[]]

export type IterableContainer<T = unknown> = ReadonlyArray<T> | readonly []

export type ReorderedArray<T extends IterableContainer> = {
  -readonly [P in keyof T]: T[number]
}

// dprint-ignore
export type KeysOf<T> = keyof T extends infer K extends string ? K : never

type AllNever<Expressions> = UnionToIntersection<
  {
    [Name in keyof Expressions]: {
      -readonly [Key in keyof Expressions[Name]]?: never
    }
  }[keyof Expressions]
>

/**
 * @example
 * ```ts
 *   type Variant1 = {
 *     a: string
 *   }
 *   type Variant2 = {
 *     b: number
 *   }
 *
 *   type Variants = ExclusiveUnion<{
 *     Variant1: Variant1,
 *     Variant2: Variant2
 *   }>
 *
 *   // Fail here
 *   const variant1: Variants = {
 *      a: 'one',
 *      b: 1
 *   }
 * ```
 */
export type ExclusiveUnion<Expressions, All = AllNever<Expressions>> = Expressions extends object ? {
    [Name in keyof Expressions]: Simplify<Omit<All, keyof Expressions[Name]> & Expressions[Name]>
  }[keyof Expressions]
  : never

/**
 * Copy from https://github.com/remeda/remeda/blob/main/packages/remeda/src/internal/types/NTuple.ts
 * An array with *exactly* N elements in it.
 *
 * Only literal N values are supported. For very large N the type might result
 * in a recurse depth error. For negative N the type would result in an infinite
 * recursion. None of these have protections because this is an internal type!
 */
export type NTuple<
  T,
  N extends number,
  Result extends Array<unknown> = [],
> = Result['length'] extends N ? Result : NTuple<T, N, [...Result, T]>

export type IteratorLike<T> = IteratorObject<T, BuiltinIteratorReturn, unknown>

export type Predicate<T> = (x: T) => boolean

export interface Link {
  title?: string
  // Value from Likec4 DSL
  url: string
  // Relative to workspace root (if url is relative),
  relative?: string
  // Source file declaring this link, relative to the project root.
  // Set when the language server resolves the link (relative or project-relative url).
  sourcePath?: string
  // Project declaring the source file.
  // Set together with sourcePath.
  sourceProjectId?: ProjectId
}

/**
 * @see {@link LiteralUnion} from type-fest (https://github.com/sindresorhus/type-fest/blob/main/source/literal-union.d.ts)
 */
export type OrString = string & Record<never, never>

/**
 * Coalesce `V` to a string if it is `any`
 */
export type Coalesce<V extends string, OrIfAny = string> = IsAny<V> extends true ? OrIfAny : V

export type IfNever<T, Then, Else> = IsNever<T> extends true ? Then : Else

export type IfAny<T, Then, Else> = IsAny<T> extends true ? Then : Else

export type IsAnyOrNever<T> = Or<IsAny<T>, IsNever<T>>

export type IsAnyOrUnknown<T> = unknown extends T ? true : false
