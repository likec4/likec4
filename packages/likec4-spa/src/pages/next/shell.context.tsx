import type { ViewId } from '@likec4/core/types'
import { useCallbackRef } from '@likec4/diagram'
import { useNavigate } from '@tanstack/react-router'
import { useSelector } from '@xstate/react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createActor } from 'xstate'
import {
  type ShellActorRef,
  type ShellInput,
  type ShellSnapshot,
  type ShellTab,
  selectActiveTab,
  shellMachine,
} from './shell.machine'

export const ShellActorContext = createContext<ShellActorRef | null>(null)

export function useShellActor(): ShellActorRef {
  const actor = useContext(ShellActorContext)
  if (!actor) {
    throw new Error('useShellActor must be used inside ShellActorContext')
  }
  return actor
}

export function useShellSelector<T>(selector: (snapshot: ShellSnapshot) => T, compare?: (a: T, b: T) => boolean): T {
  return useSelector(useShellActor(), selector, compare)
}

export function useActiveTab(): ShellTab | null {
  return useShellSelector(selectActiveTab)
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
 * @param input read once, when the actor is created
 */
export function useShellActorRef(input: ShellInput): ShellActorRef {
  // Created on every first render (twice in StrictMode), started only once: creating does nothing
  const [actor] = useState(() => createActor(shellMachine, { input }))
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
        actor.send({ type: 'destroy' })
        actor.stop()
      }, 0)
    }
  }, [actor])

  return actor
}
