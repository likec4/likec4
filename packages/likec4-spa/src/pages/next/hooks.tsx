import type { ProjectId, ViewId } from '@likec4/core/types'
import type { DockShellState, DockShellStore } from './store'
import { useCallbackRef } from '@likec4/diagram'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useSelector } from '@xstate/store-react'
import { shallowEqual } from 'fast-equals'
import { use, useEffect, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { DockShellContext } from './ctx'
import { type ShellActorRef, type ShellInput, shellMachine } from './shell.machine'

/**
 * Id of the tab the URL asks for. Only for the shell to follow the URL (see `DockShell`):
 * the UI shows the tab of the shell (`useTab`)
 */
export function useUrlTabId(): string {
  return useSearch({ from: '/project/$projectId/next/$viewId', select: s => s.tab })
}

/**
 * Id for a new tab
 */
export function newTabId(): string {
  return Math.random().toString(36).slice(2, 8)
}

/**
 * Moves the URL to a tab: the tab is shown, and created if there is none with this id
 */
export function useNavigateToTab(): (tab: { id: string; projectId: ProjectId; viewId: ViewId }) => void {
  const navigate = useNavigate()
  return useCallbackRef(({ id, projectId, viewId }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      // `dynamic` set up the diagram of the tab left: not for this one
      search: prev => ({ ...prev, tab: id, dynamic: undefined }),
      viewTransition: false,
      resetScroll: false,
    })
  })
}

/**
 * Moves the URL to a view, in the same tab (the tab follows it, see `DockShell`)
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

/**
 * Creates the shell actor for the lifetime of the component.
 *
 * Not `useActorRef`: on unmount (StrictMode included) it stops the actor and rehydrates it
 * from a persisted snapshot, and the diagram actors referenced in the context would not survive that.
 * Here the actor is created once, started on mount, and destroyed (diagrams stopped) only
 * if the component does not mount again right away.
 *
 * @param input read once, when the actor is created
 */
export function useShellActorRef(input: () => ShellInput): ShellActorRef {
  // Created on every first render (twice in StrictMode), started only once: creating does nothing
  const [actor] = useState(() => createActor(shellMachine, { input: input() }))
  const started = useRef(false)
  const pendingStop = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (pendingStop.current) {
      clearTimeout(pendingStop.current)
      pendingStop.current = null
    }
    if (!started.current) {
      started.current = true
      actor.start()
    }
    return () => {
      pendingStop.current = setTimeout(() => {
        pendingStop.current = null
        started.current = false
        // stops the tabs, and their diagrams
        actor.stop()
      }, 0)
    }
  }, [actor])

  return actor
}

const withSelectors = (store: DockShellStore) => Object.assign(store, {
  use: {
    gridColumns: () => useSelector(store.selectors.gridColumns),
    fitPadding: () => useSelector(store.selectors.fitPadding),
    left: () => useSelector(store.selectors.left),
    leftWidth: () => useSelector(store.selectors.leftWidth),
    right: () => useSelector(store.selectors.right),
    resizing: () => useSelector(store.selectors.resizing),
    searchRequest: () => useSelector(store.selectors.searchRequest),
    lastSearch: () => useSelector(store.selectors.lastSearch),
    openedState: () => useSelector(store.selectors.openedState),
  },
})

export type DockShellStoreWithSelectors = ReturnType<typeof withSelectors>

export function useDockShellStore(): DockShellStoreWithSelectors {
  const store = use(DockShellContext)
  if (!store) {
    throw new Error('DockShellContext is missing')
  }
  return withSelectors(store)
}

/**
 * Selects from the shell state
 */
export function useDockShell<T>(selector: (state: DockShellState) => T): T {
  return useSelector(useDockShellStore(), s => selector(s.context), shallowEqual)
}

/**
 * Events of the shell state
 */
export function useDockShellActions(): DockShellStore['trigger'] {
  return useDockShellStore().trigger
}
