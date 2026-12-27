import type { DynamicViewDisplayVariant, ProjectId, ViewId } from '@likec4/core/types'
import { useCallbackRef } from '@likec4/diagram'
import { useNavigate } from '@tanstack/react-router'

/**
 * Id for a new tab
 */
export function newTabId(): string {
  return Math.random().toString(36).slice(2, 8)
}

export type NavigateToTabParams = {
  tabId: string
  projectId: ProjectId
  viewId: ViewId
  dynamicViewVariant?: DynamicViewDisplayVariant
}

/**
 * Moves the URL to a tab: the tab is shown, and created if there is none with this id.
 * The model diff in the URL stays: it is selected in the project, for all its tabs
 */
export function useNavigateToTab(): (params: NavigateToTabParams) => void {
  const navigate = useNavigate()
  return useCallbackRef(({ tabId, projectId, viewId, dynamicViewVariant }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      // `dynamic` was of the tab left: only how this tab draws its dynamic view, if it says
      search: prev => ({
        ...prev,
        tab: tabId,
        dynamic: dynamicViewVariant,
      }),
      viewTransition: false,
      resetScroll: false,
    })
  })
}

/**
 * Moves the URL to a view, in the same tab (the tab follows it, see `useShell`)
 */
export function useNavigateToView(): (viewId: ViewId) => void {
  const navigate = useNavigate()
  return useCallbackRef((viewId: ViewId) => {
    void navigate({
      from: '/project/$projectId',
      to: './next/$viewId/',
      params: { viewId },
      search: true,
      viewTransition: false,
      // The shell is no scrolling page: nothing to reset
      resetScroll: false,
    })
  })
}
