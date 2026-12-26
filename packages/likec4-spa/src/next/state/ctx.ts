import type { DockState } from './dock'
import type { ShellActorRef } from './shell.machine'
import type { TabActorRef } from './tab.machine'
import { createSafeContextForActor } from '@likec4/diagram/custom'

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

const selectTabId = selectTabSnapshot(s => s.context.id, Object.is)

export function useCurrentTabId() {
  return useTabSelector(selectTabId)
}
