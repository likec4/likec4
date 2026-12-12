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
import { type ShellActorRef, selectActiveTab, selectSavedTabs } from './shell.machine'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram, ShellFeatures } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import {
  type DockShellStore,
  createDockStore,
  DockShellContext,
  useDockShellStore,
} from './store'
import { selectLeftDockOpen } from './tab.machine'
import { SavedTabsStorage } from './tab.state'
import { ShellGrid } from './ui'

export function DockShell() {
  const store = useMemo(() => createDockStore(), [])
  const viewctx = useViewContext()

  const shell = useShell(viewctx, store)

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
 * The shell actor, its diagrams created with the logic of this page and the features of the shell
 * (taken once, when it is created). The URL drives it: the tab it shows, in its project and view,
 * is created if needed. The layout tells it where the diagrams fit.
 */
function useShell(
  { view, viewId, projectId, dynamicViewVariant }: ViewContext,
  store: DockShellStore,
): ShellActorRef {
  const diagramLogic = useDiagramActorLogic()
  const shell = useShellActorRef(() => ({
    diagramLogic,
    leftOpen: store.getSnapshot().context.left.open,
    saved: SavedTabsStorage.read(),
    diagramInput: {
      features: ShellFeatures,
      zoomable: true,
      pannable: true,
      fitView: true,
      nodesDraggable: true,
      nodesSelectable: true,
      fitViewPadding: store.selectors.fitPadding.get(),
    },
  }))
  const tabId = useUrlTabId()

  // Saves the tabs when the page goes away (a reload, the browser tab closed or hidden) or the shell does
  useEffect(() => {
    const save = () => SavedTabsStorage.write(selectSavedTabs(shell.getSnapshot()))
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        save()
      }
    }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      save()
    }
  }, [shell])

  useEffect(() => {
    const subscription = store.selectors.fitPadding.subscribe(padding => {
      shell.send({ type: 'fitPadding.changed', padding })
    })
    return () => subscription.unsubscribe()
  }, [shell, store])

  useEffect(() => {
    // the view of the URL, once loaded
    if (view?.id === viewId) {
      shell.send({ type: 'url.changed', tabId, projectId, view, dynamicViewVariant })
    }
  }, [shell, tabId, projectId, viewId, view, dynamicViewVariant])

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
