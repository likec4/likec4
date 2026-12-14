import type { Subscription } from 'xstate'
import type { LoadedViewContext } from '../../hooks'
import type { TabActorRef } from './tab.machine'
import { useDiagramActorLogic } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { type PropsWithChildren, useEffect, useMemo } from 'react'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { LeftColumn } from './LeftColumn'
import { RecentViewsStorage } from './recent'
import { RightColumn } from './RightColumn'
import { ModelSearch } from './search/ModelSearch'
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
import { selectIsWalkthrough, selectLeftDockOpen } from './tab.machine'
import { SavedTabsStorage } from './tab.state'
import { ShellGrid } from './ui'

/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx }: { viewctx: LoadedViewContext }) {
  const store = useMemo(() => createDockStore(), [])

  const shell = useShell(viewctx, store)

  // The layout shows the left dock of the active tab, and opens the inspector when the tab asks:
  // follows the tab, and moves to another when it changes.
  // Subscriptions, not an effect per tab: the layout changes with the tab, in the same render
  useEffect(() => {
    let current: TabActorRef | null = null
    let subscriptions: Subscription[] = []
    const unsubscribe = () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe()
      }
      subscriptions = []
    }
    const follow = (tab: TabActorRef | null) => {
      if (tab === current) {
        return
      }
      unsubscribe()
      current = tab
      if (!tab) {
        return
      }
      const update = () => {
        const snapshot = tab.getSnapshot()
        store.trigger.setWalkthrough({ walkthrough: selectIsWalkthrough(snapshot) })
        store.trigger.setLeftOpen({ open: selectLeftDockOpen(snapshot) })
      }
      update()
      subscriptions = [
        tab.subscribe(update),
        tab.on('inspector.requested', () => store.trigger.showRight()),
        tab.on('search.requested', ({ search }) => store.trigger.openSearch({ request: search })),
      ]
    }
    follow(selectActiveTab(shell.getSnapshot()))
    const shellSubscription = shell.subscribe(snapshot => follow(selectActiveTab(snapshot)))
    return () => {
      shellSubscription.unsubscribe()
      unsubscribe()
    }
  }, [shell, store])

  return (
    <ShellActorContext value={shell}>
      <DockShellContext value={store}>
        <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
          <CompareModelProvider compareView={viewctx.compareView}>
            <ActiveTab>
              <ShellDiagram>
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
  { view, projectId, dynamicViewVariant }: LoadedViewContext,
  store: DockShellStore,
): ShellActorRef {
  const pageLogic = useDiagramActorLogic()
  // The shell shows the relationships browser itself, over the diagram, and the details of an element
  // in the inspector: the diagram only asks for them. The inspector shows no deployment node: those stay in the overlay
  const diagramLogic = useMemo(
    () =>
      pageLogic.provide({
        guards: {
          'relationshipsBrowser: in overlay': () => false,
          'elementDetails: in overlay': (_, { subject }) => subject.type !== 'element',
        },
      }),
    [pageLogic],
  )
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
    shell.send({ type: 'url.changed', tabId, projectId, view, dynamicViewVariant })
  }, [shell, tabId, projectId, view, dynamicViewVariant])

  // The views shown, for the workspace overview ("Recently opened")
  useEffect(() => {
    RecentViewsStorage.push({ projectId, viewId: view.id, title: view.title ?? view.id, viewType: view._type })
  }, [projectId, view.id, view.title, view._type])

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
      <ModelSearch />
    </ShellGrid>
  )
}
