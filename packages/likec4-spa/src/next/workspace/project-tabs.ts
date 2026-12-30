import type { ProjectId } from '@likec4/core/types'
import type { SearchParams } from '../../searchParams'
import type { ExpandedSearch } from '../state/navigation'
import { useShellTabs } from '../state/ctx'
import { expandedSearch } from '../state/navigation'

/**
 * Tabs of the project, and the one its links open in: the active tab if it is of the project, else the first one
 */
export function useProjectTabs(projectId: ProjectId) {
  const tabs = useShellTabs(projectId)
  return {
    tabs,
    projectTab: tabs.find(t => t.isCurrentActiveTab) ?? tabs[0],
  }
}

const tabId = (nextTab: { id: string } | string | undefined) =>
  nextTab ? (typeof nextTab === 'string' ? nextTab : nextTab.id) : undefined

/**
 * Search of a link that opens in the tab with the given id, else in the current one.
 * `dynamic`, the focus and what the inspector is expanded on are of the view left.
 */
export function inTab(nextTab: { id: string } | string | undefined) {
  return (prev: Partial<SearchParams> & { tab?: string } & ExpandedSearch) => ({
    ...prev,
    tab: tabId(nextTab) ?? prev.tab,
    dynamic: undefined,
    focusOnElement: undefined,
    ...expandedSearch(null),
  })
}
