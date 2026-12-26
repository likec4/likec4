import type { LayoutedView, ProjectId } from '@likec4/core'
import type { LoadedViewContext } from '../../hooks'
import { useDiagramActorLogic } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useSelector } from '@xstate/react'
import { deepEqual } from 'fast-equals'
import { type PropsWithChildren, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { type Snapshot, createActor, createEmptyActor } from 'xstate'
import { CompareModelProvider } from '../../components/model-diff/CompareModelProvider'
import { useModelDiffState } from '../../components/model-diff/state'
import {
  selectDockShell,
  selectTabSnapshot,
  ShellActorContext,
  TabActorContext,
  useShellSelector,
  useTabSelector,
} from './ctx'
import { DockStorage, selectGridColumns, selectStoredDock } from './dock'
import { useShellFeatures } from './features'
import { newTabId, useNavigateToTab } from './hooks'
import { LeftColumn } from './LeftColumn'
import { RecentViewsStorage } from './recent'
import { RightColumn } from './RightColumn'
import { ModelSearch } from './search/ModelSearch'
import { type ShellActorRef, type ShellInput, type ShellSnapshot, selectSavedTabs, shellMachine } from './shell.machine'
import { ShellCenter } from './ShellCenter'
import { ShellDiagram } from './ShellDiagram'
import { ShellHeader } from './ShellHeader'
import { selectIsCovered } from './tab.machine'
import { SavedTabsStorage } from './tab.state'
import { ShellGrid } from './ui'

const matchesActive = (s: ShellSnapshot) => s.matches('active')
/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx, tabId }: { viewctx: LoadedViewContext; tabId: string }) {
  const shell = useShell(viewctx, tabId)

  const isActive = useSelector(shell, matchesActive)

  if (!isActive) {
    return null
  }

  return (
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
  )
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
function useShellActorRef(input: () => ShellInput): ShellActorRef {
  const navigate = useNavigateToTab()
  // Created on every first render (twice in StrictMode), started only once: creating does nothing
  const [actor] = useState(() =>
    createActor(
      shellMachine.provide({
        actions: {
          navigateTo: (_, { tabId, ...params }) => {
            navigate({
              ...params,
              id: tabId ?? newTabId(),
            })
          },
        },
      }),
      { input: input() },
    )
  )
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

/**
 * The shell actor, its diagrams created with the logic of this page and the features of the shell
 * (taken once, when it is created). The URL drives it: the tab it shows, in its project and view,
 * is created if needed. The layout tells it where the diagrams fit.
 */
function useShell(
  { view, projectId, isComparing, dynamicViewVariant = 'sequence' }: LoadedViewContext,
  tabId: string,
): ShellActorRef {
  const pageLogic = useDiagramActorLogic()
  const features = useShellFeatures()
  const { diffId } = useModelDiffState()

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
      actions: {
        persistToggledFeatures: () => {
          // Do nothing
        },
      },
    }),
    dock: DockStorage.read(),
    saved: SavedTabsStorage.read(),
    diagramInput: {
      features,
      zoomable: true,
      pannable: true,
      fitView: true,
      nodesDraggable: features.enableEditor,
      nodesSelectable: true,
      dynamicViewVariant,
      // By default, diagram is read-only (can be enabled)
      toggledFeatures: {
        enableReadOnly: true,
      },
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

  const sendUrlChanged = useEffectEvent((tabId: string, projectId: ProjectId, view: LayoutedView) => {
    shell.send({
      type: 'url.changed',
      tabId,
      projectId,
      view,
      diff: diffId ? { id: diffId, isCompareView: isComparing } : null,
      dynamicViewVariant,
    })
  })

  // `dynamic` is not a dependency on purpose: it sets up a diagram as it is created,
  // then the URL follows the diagram (see `DynamicViewVariantInUrl`), not the other way round
  useEffect(() => {
    sendUrlChanged(tabId, projectId, view)
  }, [tabId, projectId, view, diffId, isComparing])

  // Keeps the docks for the next visit, as they change
  useEffect(() => {
    const subscription = shell
      .select(s => selectStoredDock(s.context.dock), deepEqual)
      .subscribe(() => DockStorage.write(shell.getSnapshot().context.dock))
    return () => {
      subscription.unsubscribe()
    }
  }, [shell])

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

const selectGridLayout = selectDockShell(d => ({
  columns: selectGridColumns(d),
  resizing: d.resizing,
}))

const selectCovered = selectTabSnapshot(selectIsCovered)

function ShellLayout() {
  const { columns, resizing } = useShellSelector(selectGridLayout)
  const covered = useTabSelector(selectCovered)
  return (
    <ShellGrid
      style={{ gridTemplateColumns: columns }}
      {...resizing && { 'data-resizing': true }}
      {...covered && { 'data-covered': true }}
    >
      <ShellHeader />
      <LeftColumn />
      <ShellCenter />
      <RightColumn />
      <ModelSearch />
    </ShellGrid>
  )
}
