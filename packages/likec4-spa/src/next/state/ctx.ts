import type { ProjectId, ViewId } from '@likec4/core'
import type { DockState } from './dock'
import type { ShellActorRef } from './shell.machine'
import type { TabActorRef } from './tab.machine'
import { viewTitle } from '@likec4/core/model'
import { createSafeContextForActor } from '@likec4/diagram/custom'
import { deepEqual } from 'fast-equals'

/*
 * Contexts of the shell actors. In a file of their own, as `context/safeCtx.ts`:
 * HMR updates of the components and hooks then keep the same context objects.
 * Selectors compare with `shallowEqual` unless told otherwise.
 */

export const {
  ContextProvider: ShellActorContext,
  useActorRef: useShellActor,
  selectSnapshot: selectShellSnapshot,
  useActorSelector: useShellSelector,
} = createSafeContextForActor<ShellActorRef>('ShellActor')

/**
 * Selects from the layout of the shell (`ShellContext.dock`), for `useShellSelector`
 */
export function selectDockShell<T>(fn: (dock: DockState) => T) {
  return selectShellSnapshot(s => fn(s.context.dock))
}

/**
 * The tab shown, set by `ActiveTab` while the shell is `active`: always defined below it
 */
export const {
  ContextProvider: TabActorContext,
  useActorRef: useTab,
  selectSnapshot: selectTabSnapshot,
  useActorSelector: useTabSelector,
} = createSafeContextForActor<TabActorRef>('TabActor')

export function useCurrentTabId() {
  return useTab().id
}

const selectTabs = selectShellSnapshot(
  s => s.context.tabs.map(t => {
    if (t.dormant) {
      return ({
        id: t.id,
        projectId: t.dormant.projectId,
        viewId: t.dormant.viewId,
        title: t.dormant.title,
        viewType: t.dormant.viewType,
        isCurrentActiveTab: s.context.activeTabId === t.id,
      } as const)
    }
    const c = t.actor.getSnapshot().context
    return {
      id: t.id,
      projectId: c.projectId,
      viewId: c.view.id as ViewId,
      title: viewTitle(c.view),
      viewType: c.view._type,
      isCurrentActiveTab: s.context.activeTabId === t.id,
    } as const
  }),
  deepEqual,
)

/**
 * @returns Array of all tabs in the shell
 */
export function useShellTabs(): typeof selectTabs.Out
/**
 * @param projectId Optional project ID to filter tabs by
 * @returns Array of tabs, optionally filtered by project ID
 */
export function useShellTabs(projectId: ProjectId): typeof selectTabs.Out
export function useShellTabs(projectId?: ProjectId) {
  const tabs = useShellSelector(selectTabs)
  return projectId ? tabs.filter(t => t.projectId === projectId) : tabs
}
