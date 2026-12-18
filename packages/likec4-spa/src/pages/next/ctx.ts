import type { ShellActorRef } from './shell.machine'
import type { DockShellStore } from './store'
import type { TabActorRef } from './tab.machine'
import { createSafeContextForActor } from '@likec4/diagram/custom'
import { createContext } from 'react'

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
 * The tab shown, set by `ActiveTab` while the shell is `active`: always defined below it
 */
export const {
  ContextProvider: TabActorContext,
  useActorRef: useTab,
  selectSnapshot: selectTabSnapshot,
  useActorSelector: useTabSelector,
} = createSafeContextForActor<TabActorRef>('TabActor')

export const DockShellContext = createContext<DockShellStore | null>(null)
