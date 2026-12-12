import type { ViewId } from '@likec4/core/types'
import type { CreateDiagram, TabActorRef } from './tab.machine'
import { useCallbackRef } from '@likec4/diagram'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { useShellSelector } from './shell.ctx'
import { type ShellActorRef, type ShellInput, createShellLogic, selectActiveTab } from './shell.machine'

/**
 * The active tab actor, `null` with no tab
 */
export function useActiveTab(): TabActorRef | null {
  return useShellSelector(selectActiveTab, Object.is)
}

/**
 * Moves the URL to a view of the shell (the active tab follows it, see `DockShell`)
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
 * @param input read once, when the actor is created (`createDiagram` too: keep it stable, it may call the latest closure)
 */
export function useShellActorRef(
  { createDiagram, ...input }: ShellInput & { createDiagram: CreateDiagram },
): ShellActorRef {
  // Created on every first render (twice in StrictMode), started only once: creating does nothing
  const [actor] = useState(() => createActor(createShellLogic(createDiagram), { input }))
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
        // stops the tabs, and their diagrams
        actor.stop()
      }, 0)
    }
  }, [actor])

  return actor
}
