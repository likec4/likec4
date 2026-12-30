import { isFunction } from 'remeda'
import { invariant } from '../../utils/invariant'

/**
 * Finds the first element in the iterable that satisfies the predicate.
 * Composable first version of `find`.
 * @signature
 *   ifind(predicate)(data)
 */
export function ifind<T, S extends T>(predicate: (item: T) => item is S): (iterable: Iterable<T>) => S | undefined
export function ifind<T>(predicate: (item: T) => boolean): (iterable: Iterable<T>) => T | undefined
/**
 * Finds the first element in the iterable that satisfies the predicate.
 * Data first version of `find`.
 * @signature
 *  ifind(data, predicate)
 */
export function ifind<T, S extends T>(iterable: Iterable<T>, predicate: (item: T) => item is S): S | undefined
export function ifind<T>(iterable: Iterable<T>, predicate: (item: T) => boolean): T | undefined

export function ifind(arg1: unknown, arg2?: unknown) {
  const pred = (arg2 ?? arg1) as (v: any) => boolean
  invariant(isFunction(pred))

  function _find(iter: Iterable<unknown>) {
    for (const value of iter) {
      if (pred(value)) {
        return value
      }
    }
    return undefined
  }

  if (arg2 === undefined) {
    return _find
  }
  return _find(arg1 as Iterable<unknown>)
}
