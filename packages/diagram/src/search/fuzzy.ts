import Fuse, { type Expression, type FuseOptionKeyObject, type IFuseOptions } from 'fuse.js'

type FuzzyKey<T> = FuseOptionKeyObject<T> & { name: string }

/**
 * Fuzzy search over `items`, with the same settings as the `search-element` tool of the MCP server:
 * a word still matches with a typo ("chekout" finds "checkout") and it may match any of the `keys`.
 *
 * The index is built once. The returned function takes a search string and gives back the items that
 * match every word of it, in their original order (the callers build a tree from the result).
 */
export function createFuzzySearch<T>(items: readonly T[], keys: FuzzyKey<T>[]) {
  const fuse = new Fuse(items, {
    useExtendedSearch: true,
    ignoreLocation: true,
    threshold: 0.2,
    keys,
  })

  return (search: string): T[] => {
    // Same split as the Fuse tokenizer. It also keeps the operators of the extended search
    // (`!`, `^`, `'`, `=` ...) out of the query: they are what the user types, not what they mean.
    const words = search.match(/[\p{L}\p{M}\p{N}_]+/gu)
    if (!words) {
      return []
    }
    const found = new Set(
      fuse.search({
        $and: words.map(word => ({ $or: keys.map(key => ({ [key.name]: word })) })),
      }).map(result => result.item),
    )
    return items.filter(item => found.has(item))
  }
}

/** A query of Fuse: a pattern for a key, or `$and` / `$or` of queries */
export type SearchExpression = Expression

/**
 * Search over `items` by a query of Fuse, the best matches first (by its score, which follows the weights of the keys).
 * The query is built by the caller, of `$and` / `$or` and of operators on a key: `$fuzzy`, `$eq` (the whole value),
 * `$contains`, `$startsWith`. A key whose value is a list matches by any item of it.
 *
 * The index is built once.
 */
export function createRankedSearch<T>(
  items: readonly T[],
  keys: FuzzyKey<T>[],
  options?: Omit<IFuseOptions<T>, 'keys'>,
) {
  const fuse = new Fuse(items, { ...options, includeScore: true, includeMatches: true, keys })
  /** @param limit the most to give back: the best ones (Fuse still looks through all of them) */
  const search = (query: SearchExpression, limit?: number): T[] =>
    fuse.search(query, limit === undefined ? undefined : { limit }).map(result => result.item)
  /**
   * With the score of Fuse of each (0 is a perfect match, the worse the closer to 1),
   * and what matched: the key and the value of it
   */
  search.scored = (query: SearchExpression): Array<{
    item: T
    score: number
    matches: Array<{ key: string; value: string }>
  }> =>
    fuse.search(query).map(result => ({
      item: result.item,
      score: result.score ?? 0,
      matches: (result.matches ?? []).map(match => ({ key: match.key ?? '', value: match.value ?? '' })),
    }))
  return search
}
