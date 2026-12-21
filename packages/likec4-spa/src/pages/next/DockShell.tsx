import type { ProjectId } from '@likec4/core'
import type { LoadedViewContext } from '../../hooks'
import type { TabActorRef } from './tab.machine'
import { useDiagramActorLogic } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useSelector } from '@xstate/react'
import { type PropsWithChildren, useCallback, useEffect, useMemo } from 'react'
import { type Snapshot, type Subscription, createEmptyActor } from 'xstate'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { DockShellContext, selectTabSnapshot, ShellActorContext, TabActorContext, useShellSelector } from './ctx'
import { useDockShellStore, useShellActorRef, useUrlTabId } from './hooks'
import { LeftColumn } from './LeftColumn'
import { RecentViewsStorage } from './recent'
import { RightColumn } from './RightColumn'
import { ModelSearch } from './search/ModelSearch'
import { type ShellActorRef, type ShellSnapshot, selectActiveTab, selectSavedTabs } from './shell.machine'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram, ShellFeatures } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import {
  type DockShellStore,
  createDockStore,
} from './store'
import { selectInspectorHidden, selectIsWalkthrough, selectLeftDockOpen } from './tab.machine'
import { SavedTabsStorage } from './tab.state'
import { ShellGrid } from './ui'

const matchesActive = (s: ShellSnapshot) => s.matches('active')
/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx }: { viewctx: LoadedViewContext }) {
  const store = useMemo(() => createDockStore(), [])
  const tabId = useUrlTabId()
  const shell = useShell(viewctx, store, tabId)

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
      // another tab: the inspector that floated over the one left goes
      if (current) {
        store.trigger.dismissRight()
      }
      current = tab
      if (!tab) {
        return
      }
      const sel = selectTabSnapshot(
        s => ({
          walkthrough: selectIsWalkthrough(s),
          leftOpen: selectLeftDockOpen(s),
          inspectorHidden: selectInspectorHidden(s),
        }),
        (a, b) =>
          a.walkthrough === b.walkthrough && a.leftOpen === b.leftOpen && a.inspectorHidden === b.inspectorHidden,
      )
      const update = (s: typeof sel.Out) => {
        store.trigger.setWalkthrough({ walkthrough: s.walkthrough })
        store.trigger.setLeftOpen({ open: s.leftOpen })
        // idempotent: puts back only what it hid
        store.trigger.suspendRight({ state: s.inspectorHidden ? 'hide' : 'restore' })
      }
      update(sel[0](tab.getSnapshot()))
      subscriptions = [
        tab.select(sel[0], sel[1]).subscribe(update),
        tab.on('inspector.requested', () => store.trigger.peekRight()),
        tab.on('inspector.dismissed', () => store.trigger.dismissRight()),
        tab.on('search.requested', ({ search }) => store.trigger.openSearch({ request: search })),
        store.on('panelChanged', ({ panel, state }) => {
          tab.send({ type: 'shell.panelChanged', panel, state })
        }),
      ]
    }
    follow(selectActiveTab(shell.getSnapshot()))
    const shellSubscription = shell.subscribe(snapshot => follow(selectActiveTab(snapshot)))
    return () => {
      shellSubscription.unsubscribe()
      unsubscribe()
    }
  }, [shell, store])

  const isActive = useSelector(shell, matchesActive)

  if (!isActive) {
    return null
  }

  return (
    <DockShellContext value={store}>
      <ShellActorContext value={shell}>
        <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
          <ActiveTab viewctx={viewctx} tabId={tabId}>
            <CompareModelProvider compareView={viewctx.compareView}>
              <ShellDiagram>
                <ShellLayout />
              </ShellDiagram>
            </CompareModelProvider>
          </ActiveTab>
        </styled.div>
      </ShellActorContext>
    </DockShellContext>
  )
}

/**
 * The shell actor, its diagrams created with the logic of this page and the features of the shell
 * (taken once, when it is created). The URL drives it: the tab it shows, in its project and view,
 * is created if needed. The layout tells it where the diagrams fit.
 */
function useShell(
  { view, projectId, dynamicViewVariant = 'sequence' }: LoadedViewContext,
  store: DockShellStore,
  tabId: string,
): ShellActorRef {
  const pageLogic = useDiagramActorLogic()

  const shell = useShellActorRef(() => ({
    // The shell shows the relationships browser and the relationship details itself, over the diagram,
    // and the details of an element in the inspector: the diagram only asks for them.
    // The inspector shows no deployment node: those stay in the overlay
    diagramLogic: pageLogic.provide({
      guards: {
        'relationshipsBrowser: in overlay': () => false,
        'relationshipDetails: in overlay': () => false,
        'elementDetails: in overlay': (_, { subject }) => subject.type !== 'element',
      },
    }),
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
    activeTabId: tabId,
  }))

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
    shell.send({ type: 'url.changed', tabId, projectId, view, dynamicViewVariant })
  }, [shell, tabId, projectId, view, dynamicViewVariant])

  useEffect(() => {
    const subscription = store.selectors.fitPadding.subscribe(padding => {
      shell.send({ type: 'fitPadding.changed', padding })
    })
    return () => {
      subscription.unsubscribe()
    }
  }, [shell, store])

  // The views shown, for the workspace overview ("Recently opened")
  useEffect(() => {
    RecentViewsStorage.push({ projectId, viewId: view.id, title: view.title ?? view.id, viewType: view._type })
  }, [projectId, view.id, view.title, view._type])

  return shell
}

const dummmy = createEmptyActor()

const selectProject = (s: Snapshot<unknown> & { context?: { projectId?: ProjectId } }) => {
  return s.context?.projectId ?? null
}
/**
 * Renders the children once the shell shows a tab (`active`), with that tab in `TabActorContext`.
 * When the URL asks for another tab, the shown one stays until the shell switches.
 */
function ActiveTab(
  { children, viewctx: { projectId }, tabId }: PropsWithChildren<{ viewctx: LoadedViewContext; tabId: string }>,
) {
  const tabActor = useShellSelector(
    useCallback(s => {
      return s.context.tabs.find(t => t.id === tabId)?.actor ?? null
    }, [tabId]),
    Object.is,
  )
  const tabActorProject = useSelector(
    tabActor ?? dummmy,
    selectProject,
  )
  if (!tabActor || tabActorProject !== projectId) {
    return null
  }
  return <TabActorContext value={tabActor}>{children}</TabActorContext>
}

function ShellLayout() {
  const { use } = useDockShellStore()
  const columns = use.gridColumns()
  const resizing = use.resizing()
  return (
    <ShellGrid style={{ gridTemplateColumns: columns }} {...resizing && { 'data-resizing': true }}>
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
      <ModelSearch />
    </ShellGrid>
  )
}
