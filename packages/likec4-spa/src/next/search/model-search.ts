import type { Color, DeploymentFqn, ElementShape, Fqn, RelationId, ViewId } from '@likec4/core/types'
import type { Writable } from 'type-fest'
import { parentFqn } from '@likec4/core'
import { type LikeC4Model, isLikeC4ViewsFolder } from '@likec4/core/model'
import { compareNatural } from '@likec4/core/utils'
import { createFuzzySearch, matchesMetadataSearch, METADATA_SEARCH_PREFIX } from '@likec4/diagram'
import { entries, sort } from 'remeda'

export type SearchScope = 'all' | 'elements' | 'views' | 'relationships' | 'deployment'

/** Scopes in the order Tab goes through them */
export const SEARCH_SCOPES: ReadonlyArray<SearchScope> = ['all', 'elements', 'views', 'relationships', 'deployment']

type Metadata = Readonly<Record<string, string | ReadonlyArray<string>>>

export interface ElementHit {
  readonly type: 'element'
  readonly id: Fqn
  readonly name: string
  readonly title: string
  readonly kind: string
  readonly summary: string | null
  readonly technology: string | null
  readonly color: Color
  readonly shape: ElementShape
  readonly tags: ReadonlyArray<string>
  readonly metadata: Metadata
  /** Titles of the ancestors, from the top */
  readonly path: ReadonlyArray<string>
}

export interface ViewHit {
  readonly type: 'view'
  readonly id: ViewId
  readonly title: string
  readonly viewType: LikeC4Model.View['_type']
  readonly viewOf: Fqn | null
  /** Folders of the view, from the top */
  readonly folder: ReadonlyArray<string>
  readonly description: string | null
  readonly tags: ReadonlyArray<string>
}

export interface RelationshipHit {
  readonly type: 'relationship'
  readonly id: RelationId
  /** The label of the relationship, its title or else its technology */
  readonly title: string
  readonly technology: string
  readonly kind: string
  readonly description: string | null
  readonly source: { readonly id: Fqn; readonly title: string }
  readonly target: { readonly id: Fqn; readonly title: string }
  readonly tags: ReadonlyArray<string>
  readonly metadata: Metadata
}

/** A deployed instance or a deployment node, of the deployment model */
export interface DeploymentHit {
  readonly type: 'deployment'
  readonly id: DeploymentFqn
  /** What it is, named as the subjects of the inspector are */
  readonly is: 'instance' | 'deploymentNode'
  readonly name: string
  readonly title: string
  /** The kind of a deployment node; a deployed instance has the kind of its element */
  readonly kind: string
  readonly summary: string | null
  readonly technology: string | null
  readonly color: Color
  readonly shape: ElementShape
  /** A deployed instance has the tags of its element too, and its metadata unless it sets its own */
  readonly tags: ReadonlyArray<string>
  readonly metadata: Metadata
  /** The element a deployed instance is an instance of, null for a deployment node */
  readonly element: { readonly id: Fqn; readonly title: string } | null
  /** Titles of the deployment nodes it is in, from the top */
  readonly path: ReadonlyArray<string>
}

export type SearchHit = ElementHit | ViewHit | RelationshipHit | DeploymentHit

export interface SearchGroup<T extends SearchHit = SearchHit> {
  readonly scope: Exclude<SearchScope, 'all'>
  /** All the matches of the group */
  readonly total: number
  /** The ones shown: in the scope of all, the first few of each group */
  readonly hits: ReadonlyArray<T>
}

/**
 * A filter of the search: a tag, a kind (of elements, relationships, deployment nodes and deployed instances)
 * or a metadata value.
 * Picked from the suggestions, a filter is exact; typed in the text (`#ap`, `kind:app`, `meta:owner=ch`),
 * it is partial and matches as the text goes.
 */
export type SearchFilter =
  | { readonly type: 'tag'; readonly tag: string }
  | { readonly type: 'kind'; readonly kind: string }
  | { readonly type: 'metadata'; readonly key: string; readonly value: string }

export interface SearchQuery {
  readonly text: string
  readonly filters: ReadonlyArray<SearchFilter>
}

/** What a filter is written as in the text: `#tag`, `kind:name`, `meta:key=value` */
export function filterToken(filter: SearchFilter): string {
  switch (filter.type) {
    case 'tag':
      return `#${filter.tag}`
    case 'kind':
      return `kind:${filter.kind}`
    case 'metadata':
      return `${METADATA_SEARCH_PREFIX}${filter.key}=${filter.value}`
  }
}

export interface Facet {
  readonly filter: SearchFilter
  /** How many hits of the index have it */
  readonly count: number
}

export interface ModelSearchIndex {
  readonly elements: ReadonlyArray<ElementHit>
  readonly views: ReadonlyArray<ViewHit>
  readonly relationships: ReadonlyArray<RelationshipHit>
  /** Deployment nodes and deployed instances, in the order of the tree of the deployment model */
  readonly deployment: ReadonlyArray<DeploymentHit>
  /** Tags, kinds and metadata values of the model, the most used first */
  readonly facets: ReadonlyArray<Facet>
  fuzzyElements(text: string): ElementHit[]
  fuzzyViews(text: string): ViewHit[]
  fuzzyRelationships(text: string): RelationshipHit[]
  fuzzyDeployment(text: string): DeploymentHit[]
}

/** How many hits of each group the scope of all shows */
export const ALL_SCOPE_LIMIT = 8

/** How many hits a single scope shows */
export const SCOPE_LIMIT = 200

/**
 * A word of the text this long matches anywhere in a word; a shorter one only at the start of a word
 * (a letter anywhere is in almost everything)
 */
export const INSIDE_WORD_FROM = 3

/** Values of a metadata entry: a list, or a text with a value per line */
function metadataValues(value: string | ReadonlyArray<string>): string[] {
  const values = typeof value === 'string' ? value.split('\n') : [...value]
  return values.map(v => v.trim()).filter(Boolean)
}

function collectFacets(hits: ReadonlyArray<SearchHit>): Facet[] {
  const counts = new Map<string, Writable<Facet> & { token: string }>()
  const add = (filter: SearchFilter) => {
    const token = filterToken(filter)
    const facet = counts.get(token) ?? { filter, count: 0, token }
    facet.count = facet.count + 1
    counts.set(token, facet)
  }
  for (const hit of hits) {
    hit.tags.forEach(tag => add({ type: 'tag', tag }))
    if (hit.type !== 'view') {
      if (hit.kind) {
        add({ type: 'kind', kind: hit.kind })
      }
      for (const [key, value] of entries(hit.metadata)) {
        metadataValues(value).forEach(v => add({ type: 'metadata', key, value: v }))
      }
    }
  }
  return sort(
    [...counts.values()],
    (a, b) => b.count - a.count || compareNatural(a.token, b.token),
  )
}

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
      color: element.color,
      shape: element.shape,
      summary: element.summary.text,
      technology: element.technology,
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
      description: view.description.text,
      tags: view.tags,
      viewOf: view.viewOf?.id ?? null,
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
      description: relation.description.text,
    })
  }
  const deployment: DeploymentHit[] = []
  for (const deployed of model.deployment.elements()) {
    deployment.push({
      type: 'deployment',
      id: deployed.id,
      is: deployed.isInstance() ? 'instance' : 'deploymentNode',
      name: deployed.name,
      title: deployed.title,
      kind: deployed.kind,
      color: deployed.color,
      shape: deployed.shape,
      summary: deployed.summary.text,
      technology: deployed.technology,
      tags: deployed.tags,
      metadata: deployed.metadata,
      element: deployed.isInstance() ? { id: deployed.element.id, title: deployed.element.title } : null,
      path: [...deployed.ancestors()].reverse().map(a => a.title),
    })
  }
  return {
    elements: inTreeOrder(elements),
    views,
    relationships,
    deployment: inTreeOrder(deployment),
    facets: collectFacets([...elements, ...views, ...relationships, ...deployment]),
    fuzzyElements: createFuzzySearch(elements, [
      { name: 'name', weight: 8, getFn: e => e.name },
      { name: 'title', weight: 4, getFn: e => e.title },
      { name: 'id', weight: 3, getFn: e => e.id },
      { name: 'summary', weight: 2, getFn: e => e.summary },
      { name: 'technology', weight: 1, getFn: e => e.technology },
      { name: 'kind', getFn: e => e.kind },
      { name: 'tags', getFn: e => e.tags },
    ]),
    fuzzyViews: createFuzzySearch(views, [
      { name: 'id', weight: 8, getFn: v => v.id },
      { name: 'title', weight: 4, getFn: v => v.title },
      { name: 'description', weight: 2, getFn: v => v.description },
      { name: 'viewOf', weight: 1, getFn: v => v.viewOf },
      { name: 'tags', getFn: v => v.tags },
    ]),
    fuzzyRelationships: createFuzzySearch(relationships, [
      { name: 'title', weight: 4, getFn: r => r.title },
      { name: 'sourceId', weight: 3, getFn: r => r.source.id },
      { name: 'targetId', weight: 3, getFn: r => r.target.id },
      { name: 'sourceTitle', weight: 2, getFn: r => r.source.title },
      { name: 'targetTitle', weight: 2, getFn: r => r.target.title },
      { name: 'technology', weight: 1, getFn: r => r.technology },
      { name: 'description', getFn: r => r.description },
      { name: 'kind', getFn: r => r.kind },
      { name: 'tags', getFn: r => r.tags },
    ]),
    // as the elements, and a deployed instance by its element too
    fuzzyDeployment: createFuzzySearch(deployment, [
      { name: 'name', weight: 8, getFn: d => d.name },
      { name: 'title', weight: 4, getFn: d => d.title },
      { name: 'id', weight: 3, getFn: d => d.id },
      { name: 'elementTitle', weight: 2, getFn: d => d.element?.title },
      { name: 'elementId', weight: 2, getFn: d => d.element?.id },
      { name: 'summary', weight: 2, getFn: d => d.summary },
      { name: 'technology', weight: 1, getFn: d => d.technology },
      { name: 'kind', getFn: d => d.kind },
      { name: 'tags', getFn: d => d.tags },
    ]),
  }
}

/**
 * Elements as the tree of the model goes (or of the deployment model): each one followed by its children
 * (an element whose parent is left out is at the top)
 */
function inTreeOrder<T extends ElementHit | DeploymentHit>(elements: ReadonlyArray<T>): T[] {
  const ids = new Set<string>(elements.map(e => e.id))
  const children = Map.groupBy(elements, (e): string | null => {
    const parent = parentFqn(e.id)
    return parent && ids.has(parent) ? parent : null
  })
  const ordered: T[] = []
  const visit = (parent: string | null) => {
    for (const element of children.get(parent) ?? []) {
      ordered.push(element)
      visit(element.id)
    }
  }
  visit(null)
  return ordered
}

/** What the words of the text are matched against */
function shortMatchFields(hit: SearchHit): ReadonlyArray<string> {
  switch (hit.type) {
    case 'element':
      return [hit.title, hit.name]
    case 'view':
      return [hit.title, hit.id]
    case 'relationship':
      return [hit.title, hit.technology, hit.source.title, hit.target.title]
    case 'deployment':
      // a deployed instance is found by its element too: it may have a title of its own
      return hit.element ? [hit.title, hit.name, hit.element.title] : [hit.title, hit.name]
  }
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

/**
 * Whether the hit has every word of the text: a short one at the start of a word, a longer one anywhere
 */
function hasWords(hit: SearchHit, text: string): boolean {
  const words = shortMatchFields(hit).flatMap(wordsOf)
  return wordsOf(text).every(q =>
    q.length < INSIDE_WORD_FROM ? words.some(w => w.startsWith(q)) : words.some(w => w.includes(q))
  )
}

/** A filter and whether it matches partially (typed) or exactly (picked) */
type Condition = { readonly filter: SearchFilter; readonly partial: boolean }

/**
 * The words of the text, and the filters typed in it (`#tag`, `kind:name`, `meta:key=value`)
 */
export function parseSearchText(text: string): { words: string; typed: SearchFilter[] } {
  const words: string[] = []
  const typed: SearchFilter[] = []
  for (const token of text.trim().toLowerCase().split(/\s+/).filter(Boolean)) {
    switch (true) {
      case token.startsWith('#'):
        typed.push({ type: 'tag', tag: token.slice(1) })
        break
      case token.startsWith('kind:'):
        typed.push({ type: 'kind', kind: token.slice(5) })
        break
      case token.startsWith(METADATA_SEARCH_PREFIX): {
        const [key = '', value = ''] = token.slice(METADATA_SEARCH_PREFIX.length).split('=')
        typed.push({ type: 'metadata', key, value })
        break
      }
      default:
        words.push(token)
    }
  }
  return { words: words.join(' '), typed }
}

function matches(hit: SearchHit, { filter, partial }: Condition): boolean {
  switch (filter.type) {
    case 'tag': {
      const tag = filter.tag.toLowerCase()
      return hit.tags.some(t => partial ? t.toLowerCase().includes(tag) : t.toLowerCase() === tag)
    }
    case 'kind': {
      if (hit.type === 'view') {
        return false
      }
      const kind = filter.kind.toLowerCase()
      return partial ? hit.kind.toLowerCase().includes(kind) : hit.kind.toLowerCase() === kind
    }
    case 'metadata': {
      if (hit.type === 'view') {
        return false
      }
      if (partial) {
        const eq = filter.value !== '' ? `=${filter.value}` : ''
        return matchesMetadataSearch(hit.metadata, `${METADATA_SEARCH_PREFIX}${filter.key}${eq}`)
      }
      const value = hit.metadata[filter.key]
      return value !== undefined && metadataValues(value).includes(filter.value)
    }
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

function find<T extends SearchHit>(
  all: ReadonlyArray<T>,
  fuzzy: (text: string) => T[],
  words: string,
  filter: (hits: ReadonlyArray<T>) => ReadonlyArray<T>,
): ReadonlyArray<T> {
  let found: T[]
  if (words === '') {
    found = all as T[]
  } else {
    const exact = all.filter(hit => hasWords(hit, words))
    // fuzzy only when nothing has the words (a typo): otherwise it brings back what typing left out
    found = rankByTitle(exact.length > 0 ? exact : fuzzy(words), words)
  }
  return filter(found)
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
 * With neither text nor filters it browses: every element, in the order of the tree, every view, and the deployment
 * model, in the order of its tree (so typing only narrows what is shown); every relationship only in their own scope
 * (too many to go with the rest).
 * A word of a letter or two matches the start of a word, a longer one anywhere in a word;
 * if nothing matches, the search is fuzzy (for typos).
 * `counts` has what each scope shows, for the scope switch.
 */
export function searchModel(index: ModelSearchIndex, query: SearchQuery, scope: SearchScope): {
  groups: SearchGroup[]
  counts: Readonly<Record<SearchScope, number>>
} {
  const { words, typed } = parseSearchText(query.text)
  const conditions: Condition[] = [
    ...query.filters.map(filter => ({ filter, partial: false })),
    ...typed.map(filter => ({ filter, partial: true })),
  ]
  const browsing = words === '' && conditions.length === 0

  const filterByConditions = (hits: ReadonlyArray<SearchHit>) => {
    return conditions.length === 0 ? hits : hits.filter(hit => conditions.every(c => matches(hit, c)))
  }

  const elements = find(index.elements, index.fuzzyElements, words, filterByConditions)
  const views = find(index.views, index.fuzzyViews, words, filterByConditions)
  const relationships = browsing
    ? index.relationships
    : find(index.relationships, index.fuzzyRelationships, words, filterByConditions)
  // browsing, all the scopes but their own leave the relationships out
  const relationshipsShown = browsing && scope !== 'relationships' ? [] : relationships
  const deployment = find(index.deployment, index.fuzzyDeployment, words, filterByConditions)

  const limit = scope === 'all' ? ALL_SCOPE_LIMIT : SCOPE_LIMIT
  const groups: SearchGroup[] = []
  if (scope === 'all' || scope === 'elements') {
    groups.push(group('elements', elements, limit))
  }
  if (scope === 'all' || scope === 'views') {
    groups.push(group('views', views, limit))
  }
  if (scope === 'all' || scope === 'relationships') {
    groups.push(group('relationships', relationshipsShown, limit))
  }
  if (scope === 'all' || scope === 'deployment') {
    groups.push(group('deployment', deployment, limit))
  }
  return {
    groups: groups.filter(g => g.total > 0),
    counts: {
      // what the All scope shows
      all: elements.length + views.length + (browsing ? 0 : relationships.length) + deployment.length,
      elements: elements.length,
      views: views.length,
      relationships: relationships.length,
      deployment: deployment.length,
    },
  }
}

/**
 * What the search opens with when asked from elsewhere (a tag on the diagram): a filter of the model
 * written alone (`#tag`, `kind:name`, `meta:key=value`) becomes its chip, anything else stays text
 */
export function queryFromRequest(facets: ReadonlyArray<Facet>, request: string): SearchQuery {
  const text = request.trim()
  // a metadata value may have spaces (`meta:owner=Team Accounts`): the whole request is the token
  const facet = facets.find(f => filterToken(f.filter).toLowerCase() === text.toLowerCase())
  return facet ? { text: '', filters: [facet.filter] } : { text, filters: [] }
}

/** How many suggestions the field shows at most */
export const SUGGESTIONS_LIMIT = 30

const FILTER_PREFIXES = ['kind:', METADATA_SEARCH_PREFIX]

/**
 * The prefix a word is the start of, from its second letter: `ki` is `kind:`, `met` is `meta:`.
 * The next letter that does not fit (`kid`) makes it a word again.
 */
function startOfPrefix(token: string): string | null {
  const lower = token.toLowerCase()
  return lower.length >= 2 && !lower.includes(':')
    ? FILTER_PREFIXES.find(prefix => prefix.startsWith(lower)) ?? null
    : null
}

/**
 * The filter being typed at the end of the text, if any: `#ap`, `kind:`, `meta:owner=`,
 * or the start of its prefix (`ki`, `me`)
 */
export function typedFilterToken(text: string): string | null {
  const last = /(\S+)$/.exec(text)?.[1] ?? ''
  const token = last.toLowerCase()
  const isFilter = token.startsWith('#')
    || FILTER_PREFIXES.some(prefix => token.startsWith(prefix))
    || startOfPrefix(token) !== null
  return isFilter ? last : null
}

/**
 * The filters to suggest for what is typed: those of its type that contain it, not applied yet
 */
export function suggestFilters(
  facets: ReadonlyArray<Facet>,
  token: string,
  applied: ReadonlyArray<SearchFilter>,
): Facet[] {
  const lower = startOfPrefix(token) ?? token.toLowerCase()
  const appliedTokens = new Set(applied.map(filterToken))
  const [type, typed] = lower.startsWith('#')
    ? ['tag', lower.slice(1)] as const
    : lower.startsWith('kind:')
    ? ['kind', lower.slice(5)] as const
    : ['metadata', lower.slice(METADATA_SEARCH_PREFIX.length)] as const
  return facets
    .filter(facet => {
      if (facet.filter.type !== type || appliedTokens.has(filterToken(facet.filter))) {
        return false
      }
      // the part of the token after its prefix: `ap` of `#ap`, `owner=ch` of `meta:owner=ch`
      const text = filterToken(facet.filter).toLowerCase().slice(lower.length - typed.length)
      return text.includes(typed)
    })
    .slice(0, SUGGESTIONS_LIMIT)
}

/**
 * Where the words of the query are in a title, to mark them: before, the match, after.
 * Null if the title has no such text (a fuzzy match, filters only...)
 */
export function splitMatch(title: string, query: string): [string, string, string] | null {
  const { words } = parseSearchText(query)
  if (words === '') {
    return null
  }
  const at = title.toLowerCase().indexOf(words)
  if (at < 0) {
    return null
  }
  return [title.slice(0, at), title.slice(at, at + words.length), title.slice(at + words.length)]
}
