import type { DeploymentHit, SearchGroup, SearchHit, SearchScope } from './model-search'

export const SCOPE_LABELS: Record<SearchScope, string> = {
  all: 'All',
  elements: 'Elements',
  views: 'Views',
  relationships: 'Relationships',
  deployment: 'Deployment',
}

/** What the hits of a group are, in a sentence: "Show all 12 views" */
export const GROUP_HITS: Record<SearchGroup['scope'], string> = {
  elements: 'elements',
  views: 'views',
  relationships: 'relationships',
  // the deployment model has no one word for both
  deployment: 'deployment nodes and instances',
}

/**
 * What a deployment hit is, then where: the element of a deployed instance or the kind of a deployment node,
 * and the deployment nodes it is in
 */
export function deploymentCaption(hit: DeploymentHit): string {
  const what = hit.element ? `instance of ${hit.element.title}` : hit.kind
  return hit.path.length > 0 ? `${what} · ${hit.path.join(' / ')}` : what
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
