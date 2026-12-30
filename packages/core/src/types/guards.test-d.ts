import type { AnyView, ComputedView, LayoutedView, LikeC4View } from './view'
import { expectTypeOf, test } from 'vitest'
import { type GuardedBy, hasProp, isAnyOf, isLayoutedStage, isOnStage, isString } from './guards'

test('hasProp', () => {
  const obj = { a: 'a' } as {
    a: string | undefined | null
    // optional properties
    b?: number | null
  }
  // Data first
  if (hasProp(obj, 'a')) {
    expectTypeOf(obj.a).toEqualTypeOf<string>()
  }
  // Curried
  const hasPropA = hasProp('a')
  expectTypeOf(hasPropA).parameter(0).toExtend<{ a?: any }>()
  if (hasPropA(obj)) {
    expectTypeOf(obj.a).toEqualTypeOf<string>()
  }
  expectTypeOf(obj.a).toEqualTypeOf<string | undefined | null>()

  const hasPropC = hasProp('c')
  // @ts-expect-error - c is not in obj
  hasPropC(obj)

  // Test with optional property
  if (hasProp(obj, 'b')) {
    expectTypeOf(obj.b).toEqualTypeOf<number>()
  }
  if (hasProp('b')(obj)) {
    expectTypeOf(obj.b).toEqualTypeOf<number>()
  }
  expectTypeOf(obj.b).toEqualTypeOf<number | undefined | null>()

  // Only checked property is narrowed, other properties are kept as is
  if (hasProp(obj, 'a')) {
    expectTypeOf(obj.b).toEqualTypeOf<number | undefined | null>()
  }
  if (hasProp('a')(obj)) {
    expectTypeOf(obj.b).toEqualTypeOf<number | undefined | null>()
  }
  if (hasProp(obj, 'b')) {
    expectTypeOf(obj.a).toEqualTypeOf<string | undefined | null>()
  }
})

test('guardedTo', () => {
  const isStringGuard = (value: unknown): value is string => true
  const isNumberGuard = (value: unknown): value is number => true
  const isPropGuard = (value: unknown): value is { prop: number } => true
  const isAnyGuard = (value: unknown): value is any => true
  const isUnknownGuard = (value: unknown): value is unknown => true

  expectTypeOf<GuardedBy<typeof isStringGuard>>().toEqualTypeOf<string>()
  expectTypeOf<GuardedBy<typeof isNumberGuard>>().toEqualTypeOf<number>()
  expectTypeOf<GuardedBy<typeof isPropGuard>>().toEqualTypeOf<{ prop: number }>()
  expectTypeOf<GuardedBy<typeof isAnyGuard>>().toBeNever()
  expectTypeOf<GuardedBy<typeof isUnknownGuard>>().toBeNever()
})

test('isAnyOf', () => {
  // Type guards for testing
  const isNumber = (value: unknown): value is number => typeof value === 'number'
  const isBoolean = (value: string | number | boolean): value is boolean => typeof value === 'boolean'
  const isObject = (value: any): value is object => typeof value === 'object' && value !== null

  // Test with single predicate
  const checkString = isAnyOf(isString)
  expectTypeOf(checkString).guards.toBeString()

  // Test with multiple predicates - should return union type
  const checkStringOrNumber = isAnyOf(isString, isNumber)
  expectTypeOf(checkStringOrNumber).guards.toEqualTypeOf<string | number>()

  // Test with three predicates
  const checkStringOrNumberOrBoolean = isAnyOf(isString, isNumber, isBoolean)
  expectTypeOf(checkStringOrNumberOrBoolean).guards.toEqualTypeOf<string | number | boolean>()

  // Test type narrowing behavior
  const unknownValue = 0 as unknown

  expectTypeOf(unknownValue).toBeUnknown()

  if (checkString(unknownValue)) {
    expectTypeOf(unknownValue).toEqualTypeOf<string>()
  }
  const error = new Error('test')
  if (checkString(error)) {
    expectTypeOf(error).toBeNever()
  }

  if (checkStringOrNumber(unknownValue)) {
    expectTypeOf(unknownValue).toEqualTypeOf<string | number>()
  }

  if (checkStringOrNumberOrBoolean(unknownValue)) {
    expectTypeOf(unknownValue).toEqualTypeOf<string | number | boolean>()
  }

  // Test with more complex types
  const checkStringOrObject = isAnyOf(isString, isObject)
  expectTypeOf(checkStringOrObject).guards.toEqualTypeOf<string | object>()

  if (checkStringOrObject(unknownValue)) {
    expectTypeOf(unknownValue).toEqualTypeOf<string | object>()
  }

  // Test type narrowing behavior
  const anyValue = 0 as any
  if (checkString(anyValue)) {
    expectTypeOf(anyValue).toEqualTypeOf<string>()
  }
  if (checkStringOrNumber(anyValue)) {
    expectTypeOf(anyValue).toEqualTypeOf<string | number>()
  }

  // Test type narrowing behavior
  const narrowing = '' as 'literal' | 9 | Map<string, string>
  if (checkString(narrowing)) {
    expectTypeOf(narrowing).toEqualTypeOf<'literal'>()
  }
  if (checkStringOrNumber(narrowing)) {
    expectTypeOf(narrowing).toEqualTypeOf<'literal' | 9>()
  }

  const checkParams = isAnyOf(
    isBoolean,
    (v: Map<any, any> | Set<any>): v is Map<string, any> => v instanceof Map,
  )
  expectTypeOf(checkParams<any>).guards.toEqualTypeOf<boolean | Map<string, any>>()
  expectTypeOf(checkParams<any>).parameter(0).toExtend<unknown>()
  expectTypeOf(checkParams).parameter(0).toExtend<string | number | boolean | Map<any, any> | Set<any>>()

  if (checkParams(anyValue)) {
    expectTypeOf(anyValue).toEqualTypeOf<boolean | Map<string, any>>()
  }
  // @ts-expect-error unknown is not assignable to string | number | boolean | Map<any, any> | Set<any>
  checkParams(unknownValue)

  // @ts-expect-error
  checkParams([1])

  // Test that the predicates array must be non-empty (should be compile-time enforced)
  // This should cause a type error if uncommented:
  // @ts-expect-error
  const empty = isAnyOf()

  // Test that predicates must be type guards
  const notAGuard = (value: unknown): boolean => value !== null
  // @ts-expect-error
  const invalid = isAnyOf(notAGuard)
})

test('isOnStage', () => {
  const anyStage = {} as AnyView
  const layouted = {} as LayoutedView

  if (isOnStage(anyStage, 'layouted')) {
    expectTypeOf(anyStage._stage).toEqualTypeOf<'layouted'>()
    expectTypeOf(anyStage).toEqualTypeOf<LayoutedView>()
  }
  if (isOnStage(anyStage, 'computed')) {
    expectTypeOf(anyStage._stage).toEqualTypeOf<'computed'>()
    expectTypeOf(anyStage).toEqualTypeOf<ComputedView>()
  }

  if (isOnStage(layouted, 'layouted')) {
    expectTypeOf(layouted).toEqualTypeOf<LayoutedView>()
  }
  if (!isOnStage(layouted, 'layouted')) {
    expectTypeOf(layouted).toBeNever()
  }
  if (isOnStage(layouted, 'computed')) {
    expectTypeOf(layouted).toBeNever()
  }

  expectTypeOf(anyStage._stage).toEqualTypeOf<'layouted' | 'parsed' | 'computed'>()
  if (isLayoutedStage(anyStage)) {
    expectTypeOf(anyStage._stage).toEqualTypeOf<'layouted'>()
    expectTypeOf(anyStage).toEqualTypeOf<LayoutedView>()
  }

  if (!isLayoutedStage(layouted)) {
    expectTypeOf(layouted).toBeNever()
  }
})
