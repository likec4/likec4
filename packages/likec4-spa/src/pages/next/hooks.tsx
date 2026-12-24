import type { DynamicViewDisplayVariant, ProjectId, ViewId } from '@likec4/core/types'
import type { Insets, LastSearch } from './dock'
import { useCallbackRef } from '@likec4/diagram'
import { useSyncedRef } from '@react-hookz/web'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { useShellActor } from './ctx'
import { type NavigateToParams, type ShellActorRef, type ShellInput, shellMachine } from './shell.machine'

/**
 * Id for a new tab
 */
export function newTabId(): string {
  return Math.random().toString(36).slice(2, 8)
}

/**
 * Moves the URL to a tab: the tab is shown, and created if there is none with this id
 */
export function useNavigateToTab(): (
  tab: { id: string; projectId: ProjectId; viewId: ViewId; dynamicViewVariant?: DynamicViewDisplayVariant },
) => void {
  const navigate = useNavigate()
  return useCallbackRef(({ id, projectId, viewId, dynamicViewVariant }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      // `dynamic` was of the tab left: only how this tab draws its dynamic view, if it says
      search: prev => ({ ...prev, tab: id, dynamic: dynamicViewVariant }),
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
 * The events of the shell, as functions
 */
export function useShellActions() {
  const shell = useShellActor()
  return useMemo(() => ({
    toggleRight: () => shell.send({ type: 'dock.toggleRight' }),
    pinRight: () => shell.send({ type: 'dock.pinRight' }),
    dismissRight: () => shell.send({ type: 'dock.dismissRight' }),
    setResizing: ({ resizing }: { resizing: boolean }) => shell.send({ type: 'dock.setResizing', resizing }),
    resizeLeft: ({ width }: { width: number }) => shell.send({ type: 'dock.resizeLeft', width }),
    resizeRight: ({ width }: { width: number }) => shell.send({ type: 'dock.resizeRight', width }),
    centerMeasured: ({ insets }: { insets: Insets }) => shell.send({ type: 'dock.centerMeasured', insets }),
    openSearch: ({ request }: { request?: string } = {}) => shell.send({ type: 'dock.openSearch', request }),
    closeSearch: ({ last }: { last?: LastSearch | null } = {}) => shell.send({ type: 'dock.closeSearch', last }),
    navigateTo: (params: NavigateToParams) => shell.send({ type: 'navigateTo', params }),
  }), [shell])
}
