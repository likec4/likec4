import type { LikeC4Model } from '@likec4/core/model'
import { ifilter, toArray } from '@likec4/core/utils'
import { once } from 'remeda'
import { createFuzzySearch } from './fuzzy'
import { matchesMetadataSearch, METADATA_SEARCH_PREFIX } from './metadata-search'

/**
 * Search over relationships with the syntax of the elements column: `#tag`, `kind:` and `meta:` filter,
 * any other text is a fuzzy search over the title, technology, kind, summary and both endpoints.
 * Takes a normalized search (see `normalizeSearch`) and keeps the original order.
 */
export function createRelationshipSearch(
  model: LikeC4Model,
): (search: string) => readonly LikeC4Model.Relationship[] {

  const allRelationships = once(() => [...model.relationships()])

  const fuzzy = once(() =>
    createFuzzySearch(
      allRelationships(),
      [
        { name: 'title', getFn: r => r.title ?? '' },
        { name: 'technology', getFn: r => r.technology ?? '' },
        { name: 'kind', getFn: r => r.kind ?? '' },
        { name: 'source', getFn: r => [r.source.title, r.source.id] },
        { name: 'target', getFn: r => [r.target.title, r.target.id] },
        { name: 'summary', getFn: r => r.summary.nonEmpty ? r.summary.text : '' },
      ],
    )
  )

  return (search) => {
    switch (true) {
      case search === '' || search === 'kind:':
        return allRelationships()
      case search.startsWith('kind:'): {
        const kind = search.slice('kind:'.length)
        return toArray(ifilter(model.relationships(), r => !!r.kind && r.kind.toLocaleLowerCase().includes(kind)))
      }
      case search.startsWith('#'): {
        const tag = search.slice(1)
        return toArray(ifilter(model.relationships(), r => r.tags.some(t => t.toLocaleLowerCase().includes(tag))))
      }
      case search.startsWith(METADATA_SEARCH_PREFIX):
        return toArray(ifilter(model.relationships(), r => matchesMetadataSearch(r.metadata, search)))
      default: {
        return fuzzy()(search)
      }
    }
  }
}
