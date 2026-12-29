import type { Fqn, ProjectId, ViewId } from '@likec4/core/types'
import type { SavedTab } from '../state/tab.state'
import { useStore } from '@nanostores/react'
import { useNavigate } from '@tanstack/react-router'
import { shallowEqual } from 'fast-equals'
import { $projects } from 'likec4:projects'
import { computed } from 'nanostores'
import { useCallback } from 'react'
import { newTabId } from '../state/navigation'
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
    /** The element the inspector of the tab is expanded on */
    element?: Fqn | undefined
  },
) => void {
  const navigate = useNavigate()
  return useCallback(({ projectId, viewId, tabId, element }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: { tab: tabId ?? newTabId(), element },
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
