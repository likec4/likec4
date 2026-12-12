import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn, RelationId, ViewId } from '@likec4/core/types'
import { parentFqn } from '@likec4/core'
import { isLikeC4ViewsFolder } from '@likec4/core/model'
import { someTagIncludes } from '@likec4/core/utils'
import { createFuzzySearch, matchesMetadataSearch, METADATA_SEARCH_PREFIX } from '@likec4/diagram'

export type SearchScope = 'all' | 'elements' | 'views' | 'relationships'

/** Scopes in the order Tab goes through them */
export const SEARCH_SCOPES: ReadonlyArray<SearchScope> = ['all', 'elements', 'views', 'relationships']

export interface ElementHit {
  readonly type: 'element'
  readonly id: Fqn
  readonly name: string
  readonly title: string
  readonly kind: string
  readonly summary: string
  readonly tags: ReadonlyArray<string>
  readonly metadata: LikeC4Model.Element['metadata']
  /** Titles of the ancestors, from the top */
  readonly path: ReadonlyArray<string>
}

export interface ViewHit {
  readonly type: 'view'
  readonly id: ViewId
  readonly title: string
  readonly viewType: LikeC4Model.View['_type']
  /** Folders of the view, from the top */
  readonly folder: ReadonlyArray<string>
  readonly description: string
  readonly tags: ReadonlyArray<string>
}

export interface RelationshipHit {
  readonly type: 'relationship'
  readonly id: RelationId
  /** The label of the relationship, its title or else its technology */
  readonly title: string
  readonly technology: string
  readonly kind: string
  readonly source: { readonly id: Fqn; readonly title: string }
  readonly target: { readonly id: Fqn; readonly title: string }
  readonly tags: ReadonlyArray<string>
  readonly metadata: LikeC4Model.Relationship['metadata']
}

export type SearchHit = ElementHit | ViewHit | RelationshipHit

export interface SearchGroup<T extends SearchHit = SearchHit> {
  readonly scope: Exclude<SearchScope, 'all'>
  /** All the matches of the group */
  readonly total: number
  /** The ones shown: in the scope of all, the first few of each group */
  readonly hits: ReadonlyArray<T>
}

export interface ModelSearchIndex {
  readonly elements: ReadonlyArray<ElementHit>
  readonly views: ReadonlyArray<ViewHit>
  readonly relationships: ReadonlyArray<RelationshipHit>
  fuzzyElements(text: string): ElementHit[]
  fuzzyViews(text: string): ViewHit[]
  fuzzyRelationships(text: string): RelationshipHit[]
}

/** How many hits of each group the scope of all shows */
export const ALL_SCOPE_LIMIT = 8
/** How many hits a single scope shows */
export const SCOPE_LIMIT = 200

/**
 * Flattens the model of a project into what the search looks through (imported elements are left out)
 */
export function createModelSearchIndex(model: LikeC4Model): ModelSearchIndex {
  const elements: ElementHit[] = []
  for (const element of model.elements()) {
    if (element.imported) {
      continue
    }
    elements.push({
      type: 'element',
      id: element.id,
      name: element.name,
      title: element.title,
      kind: element.kind,
      summary: element.summary.text ?? '',
      tags: element.tags,
      metadata: element.metadata,
      path: [...element.ancestors()].reverse().map(a => a.title),
    })
  }
  const views: ViewHit[] = []
  for (const view of model.views()) {
    views.push({
      type: 'view',
      id: view.id,
      title: view.titleOrId,
      viewType: view._type,
      folder: [...view.breadcrumbs].filter(isLikeC4ViewsFolder).map(f => f.title),
      description: view.description.text ?? '',
      tags: view.tags,
    })
  }
  const relationships: RelationshipHit[] = []
  for (const relation of model.relationships()) {
    relationships.push({
      type: 'relationship',
      id: relation.id,
      title: relation.title ?? relation.technology ?? '',
      technology: relation.technology ?? '',
      kind: relation.kind ?? '',
      source: { id: relation.source.id, title: relation.source.title },
      target: { id: relation.target.id, title: relation.target.title },
      tags: relation.tags,
      metadata: relation.metadata,
    })
  }
  return {
    elements,
    views,
    relationships,
    fuzzyElements: createFuzzySearch(elements, [
      { name: 'name', weight: 8, getFn: e => e.name },
      { name: 'title', weight: 4, getFn: e => e.title },
      { name: 'id', weight: 3, getFn: e => e.id },
      { name: 'summary', weight: 1, getFn: e => e.summary },
      { name: 'kind', getFn: e => e.kind },
      { name: 'tags', getFn: e => e.tags },
    ]),
    fuzzyViews: createFuzzySearch(views, [
      { name: 'id', weight: 8, getFn: v => v.id },
      { name: 'title', weight: 4, getFn: v => v.title },
      { name: 'description', weight: 1, getFn: v => v.description },
      { name: 'tags', getFn: v => v.tags },
    ]),
    fuzzyRelationships: createFuzzySearch(relationships, [
      { name: 'title', weight: 4, getFn: r => r.title },
      { name: 'source', weight: 3, getFn: r => r.source.title },
      { name: 'target', weight: 3, getFn: r => r.target.title },
      { name: 'technology', weight: 2, getFn: r => r.technology },
      { name: 'kind', getFn: r => r.kind },
      { name: 'tags', getFn: r => r.tags },
    ]),
  }
}

/**
 * What a query asks for: a tag (`#tag`), a kind (`kind:name`), metadata (`meta:key=value`) or text
 */
type Query =
  | { readonly type: 'browse' }
  | { readonly type: 'tag'; readonly tag: string }
  | { readonly type: 'kind'; readonly kind: string }
  | { readonly type: 'metadata'; readonly text: string }
  | { readonly type: 'text'; readonly text: string }

function parseQuery(query: string): Query {
  const text = query.trim().toLowerCase()
  switch (true) {
    case text === '':
      return { type: 'browse' }
    case text.startsWith('#'):
      return { type: 'tag', tag: text.slice(1) }
    case text.startsWith('kind:'):
      return { type: 'kind', kind: text.slice(5) }
    case text.startsWith(METADATA_SEARCH_PREFIX):
      return { type: 'metadata', text }
    default:
      return { type: 'text', text }
  }
}

function findElements(index: ModelSearchIndex, query: Query): readonly ElementHit[] {
  switch (query.type) {
    case 'browse':
      // the top of the model: what there is to dig into
      return index.elements.filter(e => !parentFqn(e.id))
    case 'tag':
      return index.elements.filter(someTagIncludes(query.tag))
    case 'kind':
      return index.elements.filter(e => e.kind.toLowerCase().includes(query.kind))
    case 'metadata':
      return index.elements.filter(e => matchesMetadataSearch(e.metadata, query.text))
    case 'text':
      return rankByTitle(index.fuzzyElements(query.text), query.text)
  }
}

function findViews(index: ModelSearchIndex, query: Query): readonly ViewHit[] {
  switch (query.type) {
    case 'browse':
      return index.views
    case 'tag':
      return index.views.filter(someTagIncludes(query.tag))
    case 'kind':
    case 'metadata':
      return []
    case 'text':
      return rankByTitle(index.fuzzyViews(query.text), query.text)
  }
}

function findRelationships(index: ModelSearchIndex, query: Query): readonly RelationshipHit[] {
  switch (query.type) {
    // there are too many to browse: they are found by what they connect or say
    case 'browse':
      return []
    case 'tag':
      return index.relationships.filter(someTagIncludes(query.tag))
    case 'kind':
      return index.relationships.filter(r => r.kind.toLowerCase().includes(query.kind))
    case 'metadata':
      return index.relationships.filter(r => matchesMetadataSearch(r.metadata, query.text))
    case 'text':
      return rankByTitle(index.fuzzyRelationships(query.text), query.text)
  }
}

/**
 * Titles that start with the text first, then those that contain it, then the rest
 * (the fuzzy order is kept within each, the sort is stable)
 */
function rankByTitle<T extends SearchHit>(hits: ReadonlyArray<T>, text: string): T[] {
  const rank = (hit: SearchHit) => {
    const at = hit.title.toLowerCase().indexOf(text)
    return at === 0 ? 0 : at > 0 ? 1 : 2
  }
  return hits.toSorted((a, b) => rank(a) - rank(b))
}

function group<T extends SearchHit>(
  scope: SearchGroup['scope'],
  hits: ReadonlyArray<T>,
  limit: number,
): SearchGroup<T> {
  return { scope, total: hits.length, hits: hits.slice(0, limit) }
}

/**
 * Searches the model: the groups of the scope, empty ones left out.
 * `counts` has the matches of every scope, for the scope switch.
 */
export function searchModel(index: ModelSearchIndex, query: string, scope: SearchScope): {
  groups: SearchGroup[]
  counts: Readonly<Record<SearchScope, number>>
} {
  const parsed = parseQuery(query)
  const elements = findElements(index, parsed)
  const views = findViews(index, parsed)
  const relationships = findRelationships(index, parsed)
  const limit = scope === 'all' ? ALL_SCOPE_LIMIT : SCOPE_LIMIT
  const groups: SearchGroup[] = []
  if (scope === 'all' || scope === 'elements') {
    groups.push(group('elements', elements, limit))
  }
  if (scope === 'all' || scope === 'views') {
    groups.push(group('views', views, limit))
  }
  if (scope === 'all' || scope === 'relationships') {
    groups.push(group('relationships', relationships, limit))
  }
  return {
    groups: groups.filter(g => g.total > 0),
    counts: {
      all: elements.length + views.length + relationships.length,
      elements: elements.length,
      views: views.length,
      relationships: relationships.length,
    },
  }
}

/**
 * Where the text is in a title, to mark it: before, the match, after. Null if the title has no such text
 * (a fuzzy match, a tag...)
 */
export function splitMatch(title: string, query: string): [string, string, string] | null {
  const text = query.trim().toLowerCase()
  if (text === '' || text.startsWith('#') || text.includes(':')) {
    return null
  }
  const at = title.toLowerCase().indexOf(text)
  if (at < 0) {
    return null
  }
  return [title.slice(0, at), title.slice(at, at + text.length), title.slice(at + text.length)]
}
