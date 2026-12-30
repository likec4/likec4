import type { DocId, ProjectId, ViewId } from '@likec4/core/types'
import type { ElementSubject, SavedTab } from '../state/tab.state'
import { useStore } from '@nanostores/react'
import { useNavigate } from '@tanstack/react-router'
import { shallowEqual } from 'fast-equals'
import { $projects } from 'likec4:projects'
import { computed } from 'nanostores'
import { useCallback } from 'react'
import { expandedSearch, newTabId } from '../state/navigation'
import { $savedTabs } from '../state/saved-tabs'
import { projectTab } from './home-data'

/** Only of the projects of this workspace: another one may have been served from this origin */
const $workspaceTabs = computed([$savedTabs, $projects], (tabs, projects) => {
  const projectIds = new Set<ProjectId>(projects.map(p => p.id))
  return tabs.filter(t => projectIds.has(t.projectId))
})
$workspaceTabs.eq = shallowEqual

/**
 * Opens a view in the docking shell: in the saved tab with this id, or in a new tab
 */
export function useOpenInShell(): (
  target: {
    projectId: ProjectId
    viewId: ViewId
    tabId?: string | undefined
    /** What the inspector of the tab is expanded on */
    expanded?: ElementSubject | undefined
    /** The doc of the tab, over its view */
    doc?: DocId | undefined
  },
) => void {
  const navigate = useNavigate()
  return useCallback(({ projectId, viewId, tabId, expanded, doc }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: { tab: tabId ?? newTabId(), ...expandedSearch(expanded), doc },
    })
  }, [navigate])
}

/**
 * The tabs of the docking shell, as it saved them last
 */
export function useSavedTabs(): ReadonlyArray<SavedTab> {
  return useStore($workspaceTabs)
}

export function useProjectSavedTab(projectId: ProjectId): SavedTab | null {
  const tabs = useStore($workspaceTabs)
  return projectTab(tabs, projectId)
}
