import type { Color, DeploymentFqn, ElementShape, Fqn, RelationId, ViewId } from '@likec4/core/types'
import type { Writable } from 'type-fest'
import { nameFromFqn, parentFqn } from '@likec4/core'
import { type LikeC4Model, isLikeC4ViewsFolder } from '@likec4/core/model'
import { compareNatural } from '@likec4/core/utils'
import { type SearchExpression, createRankedSearch, METADATA_SEARCH_PREFIX } from '@likec4/diagram'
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
  /** What Fuse finds among all of them by a query of its own (see `TEXT_KEYS`), the best first */
  readonly search: ReturnType<typeof createRankedSearch<SearchHit>>
}

/** How many hits of each group the scope of all shows */
export const ALL_SCOPE_LIMIT = 8

/** How many hits a single scope shows */
export const SCOPE_LIMIT = 200

/**
 * A word of the text this long is looked for fuzzily: anywhere in a word, and with a typo.
 * A shorter one only at the start of a word (a letter or two anywhere are in almost everything)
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

/** Nothing to look in: Fuse skips an empty value */
const none: ReadonlyArray<string> = []

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })

/**
 * The words of a text, as the browser tells them (`Intl.Segmenter`), each once (see {@link once}).
 * It keeps `cloud.next` and `tbl_users` whole: the parts of an identifier are words here, so those are split too
 */
function wordsOf(text: string | null | undefined): string[] {
  if (!text) {
    return []
  }
  const words: string[] = []
  for (const segment of segmenter.segment(text)) {
    if (segment.isWordLike) {
      words.push(...segment.segment.split(/[._]/).filter(Boolean))
    }
  }
  return once(words)
}

/**
 * The values of a key without the ones said twice (whatever their case). Fuse counts every value of a key that
 * matches: a parent called `react` and titled "React" would count twice, and outweigh a key that is heavier
 */
function once(values: ReadonlyArray<string>): string[] {
  const seen = new Set<string>()
  return values.filter(value => {
    const key = value.toLowerCase()
    return seen.has(key) ? false : (seen.add(key), true)
  })
}

/** The names of the ancestors, from the top: the parts of an identifier before its last one */
function namesAbove(id: string): string[] {
  return id.split('.').slice(0, -1)
}

/**
 * The search is Fuse: one index of everything it finds (elements, views, relationships, the deployment model),
 * so one query ranks them all by its score.
 *
 * The keys the words of the text are looked for in hold the words of a field, each a value of its own:
 * so a pattern is matched against a word (its start, a typo in it), not against a whole title.
 * Their weights follow what a row shows: its title, its name, what it is of or between, then where it is
 * (the segments of an identifier, and lower the titles above it), then the rest; what is not shown is last.
 */
const TEXT_KEYS: Parameters<typeof createRankedSearch<SearchHit>>[1] = [
  // what a row shows first, by its words
  { name: 'title', weight: 8, getFn: hit => wordsOf(hit.title) },
  {
    // the last part of an identifier, or the identifier of a view: one word as it is, not split.
    // As heavy as the title: it is what the model calls the thing
    name: 'name',
    weight: 8,
    getFn: hit => {
      switch (hit.type) {
        case 'element':
        case 'deployment':
          return hit.name
        case 'view':
          return hit.id
        case 'relationship':
          // a relationship has no name of its own: it is found by the names of its ends
          return [nameFromFqn(hit.source.id), nameFromFqn(hit.target.id)]
      }
    },
  },
  {
    // what it belongs to: its parent (the folder of a view), the element of a deployed instance or of a view,
    // the ends of a relationship. By their titles, as words, and by their names, each as it is.
    // A match in it counts for more than one further up
    name: 'parent',
    weight: 3,
    getFn: hit => {
      switch (hit.type) {
        case 'element':
          return once([...wordsOf(hit.path.at(-1)), ...namesAbove(hit.id).slice(-1)])
        case 'deployment':
          return once([
            ...wordsOf(hit.path.at(-1)),
            ...namesAbove(hit.id).slice(-1),
            ...wordsOf(hit.element?.title),
            ...(hit.element ? [nameFromFqn(hit.element.id)] : none),
          ])
        case 'view':
          return once([...wordsOf(hit.folder.at(-1)), ...(hit.viewOf ? [nameFromFqn(hit.viewOf)] : none)])
        case 'relationship':
          // the names of the ends are its `name`
          return once([...wordsOf(hit.source.title), ...wordsOf(hit.target.title)])
      }
    },
  },
  {
    // the ancestors above the parent, by their titles and their names; the folders above the folder of a view
    name: 'path',
    weight: 1.5,
    getFn: hit => {
      switch (hit.type) {
        case 'element':
        case 'deployment':
          return once([...hit.path.slice(0, -1).flatMap(wordsOf), ...namesAbove(hit.id).slice(0, -1)])
        case 'view':
          return once(hit.folder.slice(0, -1).flatMap(wordsOf))
        case 'relationship':
          return none
      }
    },
  },
  // what it is: the kind of an element, a relationship, a deployment node (an instance has the kind of its element)
  { name: 'kind', weight: 1, getFn: hit => hit.type === 'view' ? none : wordsOf(hit.kind) },
  // its tags, as words: without the hash a tag is found as any other word
  { name: 'tags', weight: 1, getFn: hit => once(hit.tags.flatMap(wordsOf)) },
  // what it is made with, as words (`NestJS, PostgreSQL`). It is a thing's own, shown in its row:
  // it counts for more than what is far above it (`path`), and for less than what it belongs to (`parent`)
  { name: 'technology', weight: 2, getFn: hit => hit.type === 'view' ? none : wordsOf(hit.technology) },
  {
    // what a row does not show: the summary, or the description of a view or a relationship
    name: 'text',
    weight: 0.5,
    getFn: hit => wordsOf(hit.type === 'view' || hit.type === 'relationship' ? hit.description : hit.summary),
  },
]

/**
 * The keys of the filters: whole values, to be equal to (a picked filter) or to have a part of (a typed one).
 * A view has neither a kind nor metadata: no filter by them finds it.
 * They do not rank (every hit of a filter matches it as well as another), so their weight is next to nothing
 */
const FILTER_KEYS: Parameters<typeof createRankedSearch<SearchHit>>[1] = [
  // what a hit is: a scope of the search is a filter by it
  { name: 'typeIs', weight: 0.01, getFn: hit => hit.type },
  { name: 'tagIs', weight: 0.01, getFn: hit => [...hit.tags] },
  { name: 'kindIs', weight: 0.01, getFn: hit => hit.type === 'view' || hit.kind === '' ? none : hit.kind },
  {
    // `key=value`, a value of a list each
    name: 'metaIs',
    weight: 0.01,
    getFn: hit =>
      hit.type === 'view'
        ? none
        : entries(hit.metadata).flatMap(([key, value]) => metadataValues(value).map(v => `${key}=${v}`)),
  },
  { name: 'metaKey', weight: 0.01, getFn: hit => hit.type === 'view' ? none : Object.keys(hit.metadata) },
]

/**
 * How fuzzy Fuse is. A pattern is matched against a word (see `TEXT_KEYS`), and where in the word counts
 * (`ignoreLocation` off): at its start it costs nothing, each letter further 1/`distance` of the score,
 * so `end` is found in `backend`, below what starts with it. `threshold` is how bad a match may be:
 * a typo in a word of four letters, two in eight.
 *
 * Tried on a generated model of about a thousand hits: a looser threshold forgives a typo in three letters,
 * but from 0.4 on a word finds whatever looks like it (`react` finds `REST`, `orders` four times what has it),
 * and what has the word is no longer first. A shorter distance (15) loses a word deep inside another (`sql` in
 * `PostgreSQL`)
 */
const FUSE_OPTIONS = { ignoreLocation: false, distance: 30, threshold: 0.25 }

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
    // in the order the groups show them: hits that match equally well (by filters only) stay in it
    search: createRankedSearch<SearchHit>(
      [...inTreeOrder(elements), ...views, ...relationships, ...inTreeOrder(deployment)],
      [...TEXT_KEYS, ...FILTER_KEYS],
      FUSE_OPTIONS,
    ),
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

/**
 * A word of the text, in any of the keys of the text: fuzzy, or if short only at the start of a word
 * (a letter or two are inside almost every word)
 */
function wordQuery(word: string): SearchExpression {
  const match = word.length < INSIDE_WORD_FROM ? { $startsWith: word } : { $fuzzy: word }
  return { $or: TEXT_KEYS.map(key => ({ [key.name]: match })) }
}

/**
 * A filter as a query: a picked one is equal to the value, a typed one is a part of it.
 * Typed metadata: `meta:key` is a part of a key, `meta:key=value` that key with a value that starts so.
 * Null for a filter still empty (`#`, `kind:`): nothing to look for yet
 */
function filterQuery({ filter, partial }: Condition): SearchExpression | null {
  switch (filter.type) {
    case 'tag':
      return filter.tag === '' ? null : { tagIs: partial ? { $contains: filter.tag } : { $eq: filter.tag } }
    case 'kind':
      return filter.kind === '' ? null : { kindIs: partial ? { $contains: filter.kind } : { $eq: filter.kind } }
    case 'metadata':
      switch (true) {
        case !partial:
          return { metaIs: { $eq: `${filter.key}=${filter.value}` } }
        case filter.key === '':
          return null
        case filter.value === '':
          return { metaKey: { $contains: filter.key } }
        default:
          return { metaIs: { $startsWith: `${filter.key}=${filter.value}` } }
      }
  }
}

/** What the hits of a scope are */
const TYPE_OF_SCOPE = {
  elements: 'element',
  views: 'view',
  relationships: 'relationship',
  deployment: 'deployment',
} as const satisfies Record<Exclude<SearchScope, 'all'>, SearchHit['type']>

/**
 * The query of Fuse for the text and the filters: every word and every filter has to match.
 * A scope other than all is one more filter, by what a hit is: the search is inside the scope.
 * Null with neither text nor filters: nothing to look for
 */
export function searchExpression(query: SearchQuery, scope: SearchScope = 'all'): SearchExpression | null {
  const { words, typed } = parseSearchText(query.text)
  const clauses = [
    ...wordsOf(words).map(wordQuery),
    ...query.filters.map(filter => filterQuery({ filter, partial: false })),
    ...typed.map(filter => filterQuery({ filter, partial: true })),
  ].filter(clause => clause !== null)
  if (clauses.length === 0) {
    return null
  }
  return { $and: scope === 'all' ? clauses : [{ typeIs: { $eq: TYPE_OF_SCOPE[scope] } }, ...clauses] }
}

function group<T extends SearchHit>(
  scope: SearchGroup['scope'],
  hits: ReadonlyArray<T>,
  limit: number,
): SearchGroup<T> {
  return { scope, total: hits.length, hits: hits.slice(0, limit) }
}

/** How many hits each scope has */
export type SearchCounts = Readonly<Record<SearchScope, number>>

/** Everything the query finds, by what it is; with neither text nor filters, everything there is */
function findAll(index: ModelSearchIndex, query: SearchQuery) {
  const expression = searchExpression(query)
  const found = expression ? index.search(expression) : null
  return {
    browsing: found === null,
    elements: found ? found.filter(hit => hit.type === 'element') : index.elements,
    views: found ? found.filter(hit => hit.type === 'view') : index.views,
    relationships: found ? found.filter(hit => hit.type === 'relationship') : index.relationships,
    deployment: found ? found.filter(hit => hit.type === 'deployment') : index.deployment,
  }
}

function countsOf({ browsing, elements, views, relationships, deployment }: ReturnType<typeof findAll>): SearchCounts {
  return {
    // what the All scope shows: browsing, it leaves the relationships out
    all: elements.length + views.length + (browsing ? 0 : relationships.length) + deployment.length,
    elements: elements.length,
    views: views.length,
    relationships: relationships.length,
    deployment: deployment.length,
  }
}

/**
 * How many hits the query has in each scope, for the scope switch: a search of its own, over everything
 * and without a limit. {@link searchModel} gives the same counts where it has them
 */
export function countModel(index: ModelSearchIndex, query: SearchQuery): SearchCounts {
  return countsOf(findAll(index, query))
}

/**
 * Searches the model: the groups of the scope, empty ones left out.
 * With neither text nor filters it browses: every element, in the order of the tree, every view, and the deployment
 * model, in the order of its tree (so typing only narrows what is shown); every relationship only in their own scope
 * (too many to go with the rest).
 * The words and the filters are one query of Fuse, and its score orders each group: a word of
 * a letter or two matches the start of a word, a longer one is fuzzy (anywhere in a word, with a typo);
 * a filter is exact, or a part of the value while it is typed.
 *
 * The scope of all searches everything, and so has the `counts` of every scope.
 * Another scope is a part of the query: Fuse gives the best of that scope, as many as it shows, and how many
 * there are in all is not known (`counts` is null, and the `total` of the group is what it shows): ask {@link countModel}
 */
export function searchModel(index: ModelSearchIndex, query: SearchQuery, scope: SearchScope): {
  groups: SearchGroup[]
  counts: SearchCounts | null
} {
  const expression = scope === 'all' ? null : searchExpression(query, scope)
  if (scope !== 'all' && expression) {
    const hits = index.search(expression, SCOPE_LIMIT)
    return { groups: hits.length > 0 ? [group(scope, hits, SCOPE_LIMIT)] : [], counts: null }
  }

  const all = findAll(index, query)
  // browsing, all the scopes but their own leave the relationships out
  const relationshipsShown = all.browsing && scope !== 'relationships' ? [] : all.relationships
  const limit = scope === 'all' ? ALL_SCOPE_LIMIT : SCOPE_LIMIT
  const groups: SearchGroup[] = []
  if (scope === 'all' || scope === 'elements') {
    groups.push(group('elements', all.elements, limit))
  }
  if (scope === 'all' || scope === 'views') {
    groups.push(group('views', all.views, limit))
  }
  if (scope === 'all' || scope === 'relationships') {
    groups.push(group('relationships', relationshipsShown, limit))
  }
  if (scope === 'all' || scope === 'deployment') {
    groups.push(group('deployment', all.deployment, limit))
  }
  return {
    groups: groups.filter(g => g.total > 0),
    counts: countsOf(all),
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
