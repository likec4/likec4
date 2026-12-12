import type { Subscription } from 'xstate'
import type { ViewContext } from '../../hooks'
import type { TabActorRef } from './tab.machine'
import { useDiagramActorLogic } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { type PropsWithChildren, useEffect, useMemo } from 'react'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { useViewContext } from '../../hooks'
import { LeftColumn } from './LeftColumn'
import { RightColumn } from './RightColumn'
import { useShellActorRef, useUrlTabId } from './shell.context'
import { ShellActorContext, TabActorContext, useShellSelector } from './shell.ctx'
import { type ShellActorRef, selectActiveTab } from './shell.machine'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import {
  createDockStore,
  DockShellContext,
  useDockShellStore,
} from './store'
import { selectLeftDockOpen } from './tab.machine'
import { ShellGrid } from './ui'

export function DockShell() {
  const store = useMemo(() => createDockStore(), [])
  const viewctx = useViewContext()

  const shell = useShell(viewctx, store.getSnapshot().context.left.open)

  // The layout shows the left dock of the active tab: follows the tab, and moves to another when it changes.
  // Subscriptions, not an effect per tab: the layout changes with the tab, in the same render
  useEffect(() => {
    let current: TabActorRef | null = null
    let subscription: Subscription | null = null
    const follow = (tab: TabActorRef | null) => {
      if (tab === current) {
        return
      }
      subscription?.unsubscribe()
      subscription = null
      current = tab
      if (!tab) {
        return
      }
      const update = () => store.trigger.setLeftOpen({ open: selectLeftDockOpen(tab.getSnapshot()) })
      update()
      subscription = tab.subscribe(update)
    }
    follow(selectActiveTab(shell.getSnapshot()))
    const shellSubscription = shell.subscribe(snapshot => follow(selectActiveTab(snapshot)))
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
            <ActiveTab>
              <ShellDiagram viewctx={viewctx}>
                <ShellLayout />
              </ShellDiagram>
            </ActiveTab>
          </CompareModelProvider>
        </styled.div>
      </DockShellContext>
    </ShellActorContext>
  )
}

/**
 * The shell actor, its diagrams created with the logic of this page (taken once, when it is created).
 * The URL drives it: the tab it shows, in its project and view, is created if needed.
 */
function useShell({ view, viewId, projectId }: ViewContext, leftOpen: boolean): ShellActorRef {
  const diagramLogic = useDiagramActorLogic()
  const shell = useShellActorRef({ diagramLogic, leftOpen })
  const tabId = useUrlTabId()

  useEffect(() => {
    // the view of the URL, once loaded
    if (view?.id === viewId) {
      shell.send({ type: 'url.changed', tabId, projectId, view })
    }
  }, [shell, tabId, projectId, viewId, view])

  return shell
}

/**
 * Renders the children once the shell shows a tab (`active`), with that tab in `TabActorContext`.
 * When the URL asks for another tab, the shown one stays until the shell switches.
 */
function ActiveTab({ children }: PropsWithChildren) {
  const tab = useShellSelector(selectActiveTab, Object.is)
  if (!tab) {
    return null
  }
  return <TabActorContext value={tab}>{children}</TabActorContext>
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
