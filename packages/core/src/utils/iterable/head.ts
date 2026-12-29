export function ihead<T>(): (iterable: Iterable<T>) => T | undefined
/**
 * Finds the first element in the iterable that satisfies the predicate.
 * Data first version of `find`.
 * @signature
 *  ifind(data, predicate)
 */
export function ihead<T>(iterable: Iterable<T>): T | undefined

export function ihead<T>(...args: [] | [Iterable<T>]) {
  if (args.length === 0) {
    return _head
  }
  return _head(args[0])
}

function _head<T>(iter: Iterable<T>) {
  const iterator = iter[Symbol.iterator]()
  const { value } = iterator.next()
  return value
}
