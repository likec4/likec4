import type { DeploymentFqn, DynamicViewDisplayVariant, Fqn, ProjectId, ViewId } from '@likec4/core/types'
import type { ElementSubject } from './tab.state'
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
  /**
   * What the inspector of the tab is expanded on
   */
  expanded?: ElementSubject | undefined
  /**
   * The URL changes in place: the history of the browser gets no new entry
   */
  replace?: boolean | undefined
}

/**
 * What the URL has the inspector of a tab expanded on: one search parameter for each kind of {@link ElementSubject},
 * at most one of them set
 */
export interface ExpandedSearch {
  element?: Fqn | undefined
  instance?: DeploymentFqn | undefined
  deploymentNode?: DeploymentFqn | undefined
}

/**
 * The search parameters for what the inspector is expanded on. All three are there, so that the ones
 * of the URL left go (`null`: the inspector is collapsed)
 */
export function expandedSearch(expanded: ElementSubject | null | undefined): Required<ExpandedSearch> {
  return {
    element: expanded?.type === 'element' ? expanded.fqn : undefined,
    instance: expanded?.type === 'instance' ? expanded.fqn : undefined,
    deploymentNode: expanded?.type === 'deploymentNode' ? expanded.fqn : undefined,
  }
}

/**
 * Search of a link to a view: what the inspector is expanded on is of the view left, the rest stays.
 * Not `search` alone on the link: its `href` (a new window, a copied link) would show the expanded inspector again.
 */
export function viewSearch<S extends object>(prev: S): S & Required<ExpandedSearch> {
  return { ...prev, ...expandedSearch(null) }
}

/** What the search parameters have the inspector expanded on, `null` if none */
export function expandedFromSearch({ element, instance, deploymentNode }: ExpandedSearch): ElementSubject | null {
  switch (true) {
    case !!element:
      return { type: 'element', fqn: element }
    case !!instance:
      return { type: 'instance', fqn: instance }
    case !!deploymentNode:
      return { type: 'deploymentNode', fqn: deploymentNode }
    default:
      return null
  }
}

/**
 * Moves the URL to a tab: the tab is shown, and created if there is none with this id.
 * The model diff in the URL stays: it is selected in the project, for all its tabs
 */
export function useNavigateToTab(): (params: NavigateToTabParams) => void {
  const navigate = useNavigate()
  return useCallbackRef(({ tabId, projectId, viewId, dynamicViewVariant, expanded, replace = false }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      replace,
      params: { projectId, viewId },
      // `dynamic` was of the tab left: only how this tab draws its dynamic view, if it says
      search: prev => ({
        ...prev,
        tab: tabId,
        dynamic: dynamicViewVariant,
        // the inspector of the tab left was expanded, not of this one
        ...expandedSearch(expanded),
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
      // the inspector was expanded over the view left
      search: viewSearch,
      viewTransition: false,
      // The shell is no scrolling page: nothing to reset
      resetScroll: false,
    })
  })
}
