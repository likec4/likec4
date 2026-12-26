import type { SearchGroup, SearchHit, SearchScope } from './model-search'

export const SCOPE_LABELS: Record<SearchScope, string> = {
  all: 'All',
  elements: 'Elements',
  views: 'Views',
  relationships: 'Relationships',
}

export const hitDomId = (index: number) => `likec4-search-hit-${index}`

export type ListRow =
  | { readonly type: 'title'; readonly group: SearchGroup }
  | { readonly type: 'hit'; readonly hit: SearchHit; readonly index: number }
  /** At the end of a group that shows only some of its hits */
  | { readonly type: 'more'; readonly group: SearchGroup; readonly index: number }

/** A row that ↑ ↓ go through: a hit, or the one that shows all of a group */
export type ListItem = Exclude<ListRow, { type: 'title' }>

/** The rows of the results: the title of each group, its hits, and a row to show all of it if cut */
export function listRows(groups: ReadonlyArray<SearchGroup>): ListRow[] {
  const rows: ListRow[] = []
  let index = 0
  for (const group of groups) {
    rows.push({ type: 'title', group })
    for (const hit of group.hits) {
      rows.push({ type: 'hit', hit, index: index++ })
    }
    if (group.hits.length < group.total) {
      rows.push({ type: 'more', group, index: index++ })
    }
  }
  return rows
}
