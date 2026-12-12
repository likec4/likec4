import type { DiagramView } from '@likec4/core/types'
import type { Subscription } from 'xstate'
import type { ViewContext } from '../../hooks'
import type { LeftColumnActorRef } from './leftColumn.machine'
import { createDiagramActor, useCallbackRef, useDiagramActorLogic } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useDidUpdate } from '@mantine/hooks'
import { useEffect, useMemo } from 'react'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { useViewContext } from '../../hooks'
import { LeftColumn } from './LeftColumn'
import { selectLeftColumnOpen } from './leftColumn.machine'
import { RightColumn } from './RightColumn'
import { useShellActorRef } from './shell.context'
import { ShellActorContext } from './shell.ctx'
import { type ShellActorRef, selectLeftColumn } from './shell.machine'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import {
  createDockStore,
  DockShellContext,
  useDockShellStore,
} from './store'
import { ShellGrid } from './ui'

export function DockShell() {
  const store = useMemo(() => createDockStore(), [])
  const viewctx = useViewContext()
  useDidUpdate(() => {
    store.trigger.viewChanged()
  }, [store, viewctx.viewId])

  const shell = useShell(viewctx, store.getSnapshot().context.left.open)

  // The layout shows the left dock of the active tab: follows it, and moves to another when the tab changes.
  // Subscriptions, not an effect per tab: the layout changes with the tab, in the same render
  useEffect(() => {
    let current: LeftColumnActorRef | null = null
    let subscription: Subscription | null = null
    const follow = (leftColumn: LeftColumnActorRef | null) => {
      if (leftColumn === current) {
        return
      }
      subscription?.unsubscribe()
      subscription = null
      current = leftColumn
      if (!leftColumn) {
        return
      }
      const update = () => store.trigger.setLeftOpen({ open: selectLeftColumnOpen(leftColumn.getSnapshot()) })
      update()
      subscription = leftColumn.subscribe(update)
    }
    follow(selectLeftColumn(shell.getSnapshot()))
    const shellSubscription = shell.subscribe(snapshot => follow(selectLeftColumn(snapshot)))
    return () => {
      shellSubscription.unsubscribe()
      subscription?.unsubscribe()
    }
  }, [shell, store])

  return (
    <ShellActorContext value={shell}>
      <DockShellContext value={store}>
        <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
          <CompareModelProvider compareView={viewctx.compareView}>
            <ShellDiagram viewctx={viewctx}>
              <ShellLayout />
            </ShellDiagram>
          </CompareModelProvider>
        </styled.div>
      </DockShellContext>
    </ShellActorContext>
  )
}

/**
 * The shell actor, its diagrams created with the logic and project of this page.
 * Opens the first tab once the view is known; the URL then drives the view of the active tab.
 */
function useShell({ view, viewId, projectId }: ViewContext, leftOpen: boolean): ShellActorRef {
  const logic = useDiagramActorLogic()
  // Stable, calls the latest closure: diagrams get the logic and project of the moment they are created
  const createDiagram = useCallbackRef((initialView: DiagramView) =>
    createDiagramActor({ logic, projectId, view: initialView })
  )
  const shell = useShellActorRef({ createDiagram, leftOpen })

  useEffect(() => {
    if (view && shell.getSnapshot().context.tabs.length === 0) {
      shell.send({ type: 'tab.open', view })
    }
  }, [shell, view])

  // The URL shows the active tab: a navigation in the page moves that tab to the new view
  useEffect(() => {
    shell.send({ type: 'tab.viewChanged', viewId })
  }, [shell, viewId])

  return shell
}

function ShellLayout() {
  const columns = useDockShellStore().use.gridColumns()
  return (
    <ShellGrid style={{ gridTemplateColumns: columns }}>
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
    </ShellGrid>
  )
}
