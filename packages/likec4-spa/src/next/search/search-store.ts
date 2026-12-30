import type { LikeC4Model } from '@likec4/core/model'
import type { ReadableAtom } from 'nanostores'
import { DefaultWeakMap } from '@likec4/core'
import { shallowEqual } from 'fast-equals'
import { atom, computed, onMount } from 'nanostores'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { type ListItem, type ListRow, listRows } from './list-rows'
import {
  type ModelSearchIndex,
  type SearchCounts,
  type SearchFilter,
  type SearchGroup,
  type SearchQuery,
  type SearchScope,
  countModel,
  createModelSearchIndex,
  filterToken,
  queryFromRequest,
  searchModel,
  suggestFilters,
  typedFilterToken,
} from './model-search'

/** How long the typing pauses before the scopes are counted, in milliseconds */
const COUNT_DELAY = 150

/** The longest a search waits for the browser to be free, in milliseconds */
const SEARCH_WAIT = 100

/**
 * The search of a model: what is typed and picked, and what it finds.
 * It is kept with the model of its project: the search opens as it was left, and its index is not built again
 */
export interface SearchStore {
  /** What the search looks through */
  readonly $index: ReadableAtom<ModelSearchIndex>
  /** What is typed: the field shows it at once */
  readonly $text: ReadableAtom<string>
  /** The text the groups are of: the search follows the typing once the browser is free */
  readonly $searchedText: ReadableAtom<string>
  /** The filters picked from the suggestions (exact ones) */
  readonly $filters: ReadableAtom<ReadonlyArray<SearchFilter>>
  readonly $scope: ReadableAtom<SearchScope>
  /** The groups of the scope: what was found */
  readonly $groups: ReadableAtom<ReadonlyArray<SearchGroup>>
  /** What the list shows of the groups: the title of each, its hits, and a row to show all of it if cut */
  readonly $rows: ReadableAtom<ReadonlyArray<ListRow>>
  /** The rows that ↑ ↓ go through: the hits, and the rows that show all of a group */
  readonly $items: ReadableAtom<ReadonlyArray<ListItem>>
  /**
   * Which of the items is the active one: the keys act on it. -1 when there are none.
   * It is the first again whenever what is asked changes (the text, a filter, the scope)
   */
  readonly $active: ReadableAtom<number>
  /**
   * How many hits each scope has. Inside a scope the search does not know it of the others:
   * they are counted apart (a search over everything), once the typing pauses; meanwhile these are the last counts
   */
  readonly $counts: ReadableAtom<SearchCounts>

  setText(text: string): void
  setScope(scope: SearchScope): void
  /** Makes an item the active one */
  setActive(index: number): void
  /** Moves the active item down (1) or up (-1), no further than the ends */
  move(delta: 1 | -1): void
  /** Shows all of a group that the scope of all cut: its scope, on the first of the hits that were not shown */
  showAll(scope: SearchGroup['scope']): void
  /** The filter typed at the end of the text becomes a picked one: its token leaves the text */
  addFilter(filter: SearchFilter): void
  removeFilter(filter: SearchFilter): void
  /**
   * Picks a filter of the model, or drops it if it is picked already (a chip of the quick filters clicked).
   * If the text ends with a typed filter that suggests it, the token leaves the text, as when a suggestion is picked
   */
  toggleFilter(filter: SearchFilter): void
  clearFilters(): void
  /** Drops the picked filters of one type: the tags, the kinds or the metadata */
  clearFiltersOf(type: SearchFilter['type']): void
  /** Starts with what was asked from elsewhere (a tag on the diagram): as a filter if the model has it, else as text */
  ask(request: string): void
  /** Forgets the search: nothing typed, nothing picked, every scope */
  reset(): void
}

/**
 * The index of a model, built once and kept with it: a model does not change, another one comes instead
 */
const indexOfModel = new DefaultWeakMap((model: LikeC4Model): ModelSearchIndex => createModelSearchIndex(model))

/**
 * The same hits (the index keeps them, so by identity) in the same groups: the list has nothing to draw again.
 * A computed atom has no value before its first one, so `a` may be undefined
 */
function sameGroups(a: ReadonlyArray<SearchGroup> | undefined, b: ReadonlyArray<SearchGroup>): boolean {
  return !!a && a.length === b.length && a.every((group, i) => {
    const other = b[i]
    return !!other && group.scope === other.scope && group.total === other.total
      && shallowEqual(group.hits, other.hits)
  })
}

/** How many hits each scope has, for a query on an index */
interface Counted {
  readonly index: ModelSearchIndex
  readonly query: SearchQuery
  readonly counts: SearchCounts
}

/**
 * Runs the work once the browser is free: it has handled the key and drawn what was typed.
 * (An animation frame is not that: its callbacks run before the frame is drawn.)
 * @returns cancels it
 */
function whenFree(work: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(work, { timeout: SEARCH_WAIT })
    return () => cancelIdleCallback(id)
  }
  // no idle callbacks (Safari): after this task, at least
  const id = setTimeout(work, 0)
  return () => clearTimeout(id)
}

/** The search of a model that an atom holds: it follows the model. {@link useSearchStore} keeps one for a project */
export function createSearchStore($model: ReadableAtom<LikeC4Model>): SearchStore {
  const $index = computed($model, model => indexOfModel.get(model))
  const $text = atom('')
  const $filters = atom<ReadonlyArray<SearchFilter>>([])
  $filters.eq = shallowEqual
  const $scope = atom<SearchScope>('all')
  const $query = computed([$text, $filters], (text, filters): SearchQuery => ({ text, filters }))
  $query.eq = shallowEqual

  // The query the hits are of. It follows the query once the browser is free, so a key is never held by a search,
  // and what changes together (a filter picked takes its token out of the text) is one search.
  // Only the query waits: another scope, or another model, is searched at once
  const $searchedQuery = atom<SearchQuery>($query.get())
  onMount($searchedQuery, () => {
    $searchedQuery.set($query.get())
    let cancel: (() => void) | undefined
    const stop = $query.listen(query => {
      cancel?.()
      cancel = whenFree(() => $searchedQuery.set(query))
    })
    return () => {
      stop()
      cancel?.()
    }
  })

  const $found = computed(
    [$index, $searchedQuery, $scope],
    (index, query, scope) => ({ ...searchModel(index, query, scope), index, query }),
  )

  // The scope of all counts every scope as it searches. Inside a scope the others are counted apart, by a search
  // over everything, once the typing pauses, and not again for what is counted already
  const $counted = atom<Counted>({
    index: $index.get(),
    query: $query.get(),
    counts: countModel($index.get(), $query.get()),
  })
  onMount($counted, () => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const follow = ({ index, query, counts }: ReturnType<typeof $found.get>) => {
      clearTimeout(timer)
      const counted = $counted.get()
      switch (true) {
        case counts !== null:
          $counted.set({ index, query, counts })
          break
        case counted.index === index && counted.query === query:
          break
        default:
          timer = setTimeout(() => $counted.set({ index, query, counts: countModel(index, query) }), COUNT_DELAY)
      }
    }
    follow($found.get())
    const stop = $found.listen(follow)
    return () => {
      stop()
      clearTimeout(timer)
    }
  })

  const $counts = computed($counted, counted => counted.counts)
  $counts.eq = shallowEqual

  const $groups = computed([$found, $counted], (found, counted) => {
    // the counts of another query (the typing has not paused yet) say nothing of these groups
    if (counted.index !== found.index || counted.query !== found.query) {
      return found.groups
    }
    // a scope shows the best of its hits: how many there are in all is in the counts
    return found.groups.map(group => ({ ...group, total: Math.max(group.total, counted.counts[group.scope]) }))
  })
  $groups.eq = sameGroups

  const $searchedText = computed($searchedQuery, query => query.text)

  const $rows = computed($groups, listRows)
  const $items = computed($rows, rows => rows.filter((row): row is ListItem => row.type !== 'title'))
  // the item that was made active; there may be fewer items by now
  const $picked = atom(0)
  const $active = computed([$picked, $items], (picked, items) => Math.min(picked, items.length - 1))

  return {
    $index,
    $text,
    $searchedText,
    $filters,
    $scope,
    $groups,
    $rows,
    $items,
    $active,
    $counts,
    setText: text => {
      $text.set(text)
      $picked.set(0)
    },
    setScope: scope => {
      $scope.set(scope)
      $picked.set(0)
    },
    setActive: index => $picked.set(index),
    move: delta => $picked.set(Math.max(0, $active.get() + delta)),
    showAll: scope => {
      const shown = $groups.get().find(group => group.scope === scope)?.hits.length ?? 0
      $scope.set(scope)
      $picked.set(shown)
    },
    addFilter: filter => {
      const text = $text.get()
      $filters.set([...$filters.get(), filter])
      $text.set(text.slice(0, text.length - (typedFilterToken(text)?.length ?? 0)))
      $picked.set(0)
    },
    removeFilter: filter => {
      $filters.set($filters.get().filter(f => f !== filter))
      $picked.set(0)
    },
    toggleFilter: filter => {
      const token = filterToken(filter)
      const filters = $filters.get()
      const others = filters.filter(f => filterToken(f) !== token)
      if (others.length < filters.length) {
        $filters.set(others)
      } else {
        const text = $text.get()
        const typed = typedFilterToken(text)
        $filters.set([...filters, filter])
        if (typed && suggestFilters([{ filter, count: 0 }], typed, []).length > 0) {
          $text.set(text.slice(0, text.length - typed.length))
        }
      }
      $picked.set(0)
    },
    clearFilters: () => {
      $filters.set([])
      $picked.set(0)
    },
    clearFiltersOf: type => {
      $filters.set($filters.get().filter(f => f.type !== type))
      $picked.set(0)
    },
    ask: request => {
      const asked = queryFromRequest($index.get().facets, request)
      $text.set(asked.text)
      $filters.set(asked.filters)
      $scope.set('all')
      $picked.set(0)
    },
    reset: () => {
      $text.set('')
      $filters.set([])
      $scope.set('all')
      $picked.set(0)
    },
  }
}

/** One for the model of a project, as the atoms of its views */
const stores = new DefaultWeakMap(($model: ReadableAtom<LikeC4Model.Layouted>) => createSearchStore($model))

/** The search of the model of the project */
export function useSearchStore(): SearchStore {
  return stores.get(useLikeC4ProjectContext().$model)
}
