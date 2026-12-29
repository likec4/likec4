import type { Fqn, ProjectId, ViewId } from '@likec4/core/types'
import { useStore } from '@nanostores/react'
import { useNavigate } from '@tanstack/react-router'
import { $projects } from 'likec4:projects'
import { atom, onMount } from 'nanostores'
import { useCallback } from 'react'
import { newTabId } from '../state/navigation'
import { type SavedTab, SavedTabsStorage } from '../state/tab.state'
import { projectTab } from './home-data'

const $savedTabs = atom<ReadonlyArray<SavedTab>>([])

onMount($savedTabs, () => {
  $savedTabs.set([])
  requestAnimationFrame(() => {
    // tabs of projects of this workspace (another one may have been served from this origin)
    const projectIds = new Set<string>($projects.get().map(p => p.id))
    $savedTabs.set(SavedTabsStorage.read().filter(t => projectIds.has(t.projectId)))
  })
})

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
 * The tabs of the docking shell, as it saved them. Read after mount:
 * the shell saves its tabs when it unmounts, after the overview renders.
 */
export function useSavedTabs(): ReadonlyArray<SavedTab> {
  return useStore($savedTabs)
}

export function useProjectSavedTab(projectId: ProjectId): SavedTab | null {
  const tabs = useStore($savedTabs)
  return projectTab(tabs, projectId)
}
