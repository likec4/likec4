import { isFunction } from 'remeda'
import { invariant } from '../../utils/invariant'

/**
 * Checks if at least one element in the iterable satisfies the predicate.
 * Composable first version of `some`.
 * @signature
 *   isome(predicate)(data)
 */
export function isome<T>(predicate: (item: T) => boolean): (iterable: Iterable<T>) => boolean
/**
 * Checks if at least one element in the iterable satisfies the predicate.
 * Data first version of `some`.
 * @signature
 *  isome(data, predicate)
 */
export function isome<T>(iterable: Iterable<T>, predicate: (item: T) => boolean): boolean

export function isome<T>(
  ...args: [(item: T) => boolean] | [Iterable<T>, (item: T) => boolean]
): boolean | ((iterable: Iterable<T>) => boolean) {
  const pred = args.length === 1 ? args[0] : args[1]
  invariant(isFunction(pred))

  function _some(iter: Iterable<T>): boolean {
    for (const value of iter) {
      if (pred(value)) {
        return true
      }
    }
    return false
  }

  if (args.length === 1) {
    return _some
  }
  return _some(args[0])
}
