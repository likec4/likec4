import type { IteratorLike } from '../../types'

export function iflat(): <T>(iterable: Iterable<IteratorLike<T>>) => IteratorLike<T>
export function iflat<T>(iterable: Iterable<IteratorLike<T>>): IteratorLike<T>

export function iflat<T>(
  iterable?: Iterable<IteratorLike<T>>,
): IteratorLike<T> | ((iterable: Iterable<IteratorLike<T>>) => IteratorLike<T>) {
  return iterable === undefined ? _iflat : _iflat(iterable)
}

function* _iflat<T>(iterable: Iterable<IteratorLike<T>>): IteratorLike<T> {
  for (const inner of iterable) {
    yield* inner
  }
  return
}
