/**
 * Saves the value returned by fn() in a hidden (non-enumerable) property of obj, so next time memoizeProp() is called,
 * that value will be returned, and fn won't be called.
 *
 * Prefer a symbol declared once at module level: a string tag costs a `Symbol.for` registry lookup on every call.
 *
 * @example
 * ```ts
 * const Computed1Tag = Symbol.for('computed1')
 *
 * class Model {
 *   // using module-level symbol (preferred)
 *   get computed1() {
 *     return memoizeProp(this, Computed1Tag, () => doOnce())
 *   }
 *   // using string (same as Symbol.for('computed2'))
 *   get computed2() {
 *     return memoizeProp(this, 'computed2', () => doOnce())
 *   }
 * }
 * ```
 */
export function memoizeProp<Tag extends symbol | string, Res>(obj: object, tag: Tag, fn: () => Res): Res {
  const tagSymbol = typeof tag === 'symbol' ? tag : Symbol.for(tag)
  const target = obj as Record<symbol, Res>
  // Read first: on a hit this is a single keyed load, `hasOwn` only runs for misses and memoized `undefined`
  const existing = target[tagSymbol]
  if (existing !== undefined || Object.hasOwn(obj, tagSymbol)) {
    // `undefined` here only when fn() returned it, so it is assignable to Res
    return existing!
  }
  const value = fn()
  // Define once, with all attributes, to avoid an extra hidden-class transition
  Object.defineProperty(obj, tagSymbol, {
    enumerable: false,
    configurable: true,
    writable: true,
    value,
  })
  return value
}
