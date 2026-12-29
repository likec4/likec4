import type { Fqn } from '@likec4/core/types'
import type { LoadedViewContext } from '../hooks'
import type { TabActorRef } from './state/tab.machine'
import { type LayoutedView, type ProjectId, nameFromFqn } from '@likec4/core'
import {
  extendDiagramActorLogic,
  useCallbackRef,
  useEditorActorLogic,
} from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useRafEffect } from '@react-hookz/web'
import { useSelector } from '@xstate/react'
import { deepEqual } from 'fast-equals'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { CompareModelProvider } from '../components/model-diff/CompareModelProvider'
import { useLikeC4ProjectContext } from '../context/safeCtx'
import { ShellDiagram } from './layout/ShellDiagram'
import { ShellLayout } from './layout/ShellLayout'
import { selectTabSnapshot, ShellActorContext, TabActorContext } from './state/ctx'
import { DockStorage, selectStoredDock } from './state/dock'
import { shellFeatures } from './state/features'
import { newTabId, useNavigateToTab } from './state/navigation'
import { pushRecentView } from './state/recent'
import { $savedTabs, saveTabs } from './state/saved-tabs'
import { type ShellActorRef, type ShellInput, selectSavedTabs, shellMachine } from './state/shell.machine'

/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx, tabId, element }: {
  viewctx: LoadedViewContext
  tabId: string
  /** The element the URL has the inspector of the tab expanded on */
  element: Fqn | null
}) {
  const shell = useShell(viewctx, tabId, element)

  const tabActor = useSelector(
    shell,
    useCallback(s => {
      return s.context.tabs.find(t => t.id === tabId)?.actor ?? null
    }, [tabId]),
    Object.is,
  )
  return (
    <ShellActorContext value={shell}>
      <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
        <CompareModelProvider compareView={viewctx.compareView}>
          {tabActor && <ActiveTab viewctx={viewctx} tabActor={tabActor} />}
        </CompareModelProvider>
      </styled.div>
    </ShellActorContext>
  )
}

const [selectProject] = selectTabSnapshot(s => s.context.projectId)

/**
 * The tab of the URL, in `TabActorContext`, once its diagram is of the project of the URL
 */
function ActiveTab(
  { viewctx, tabActor }: {
    viewctx: LoadedViewContext
    tabActor: TabActorRef
  },
) {
  const tabActorProject = useSelector(
    tabActor,
    selectProject,
  )
  return (
    <TabActorContext value={tabActor}>
      {tabActorProject === viewctx.projectId && (
        <ShellDiagram>
          <ShellLayout />
        </ShellDiagram>
      )}
    </TabActorContext>
  )
}

function useSaveTabs() {
  return useCallbackRef((shell: ShellActorRef) => {
    saveTabs(selectSavedTabs(shell.getSnapshot()))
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
              tabId: tabId ?? newTabId(),
            })
          },
        },
      }),
      { input: input() },
    )
  )
  const started = useRef(false)
  const pendingStop = useRef<ReturnType<typeof setTimeout> | null>(null)

  const saveShellTabs = useSaveTabs()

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
        saveShellTabs(actor)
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
  { view, projectId, isComparing, diffId, dynamicViewVariant = 'sequence' }: LoadedViewContext,
  tabId: string,
  element: Fqn | null,
): ShellActorRef {
  const { $model } = useLikeC4ProjectContext()
  const editor = useEditorActorLogic()
  const features = shellFeatures()

  const shell = useShellActorRef(() => ({
    // The shell shows the relationships browser and the relationship details itself, over the diagram,
    // and the details of an element in the inspector: the diagram only asks for them.
    // The inspector shows no deployment node: those stay in the overlay
    diagramLogic: extendDiagramActorLogic(l => l.provide({
      actors: {
        editor,
      },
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
    })),
    dock: DockStorage.read(),
    saved: $savedTabs.get(),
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

  const saveShellTabs = useSaveTabs()

  // Saves the tabs when the page goes away (a reload, the browser tab closed or hidden) or the shell does
  useEffect(() => {
    const save = () => saveShellTabs(shell)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        save()
      }
    }
    const abortController = new AbortController()
    window.addEventListener('pagehide', save, abortController)
    document.addEventListener('visibilitychange', onVisibilityChange, abortController)
    return () => {
      abortController.abort()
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
      // titled as the model has the element now (an element only a model diff adds: by its name)
      expandedElement: element
        ? { fqn: element, title: $model.get().findElement(element)?.title ?? nameFromFqn(element) }
        : null,
    })
  })

  // `dynamic` is not a dependency on purpose: it sets up a diagram as it is created,
  // then the URL follows the diagram (see `DynamicViewVariantInUrl`), not the other way round
  useEffect(() => {
    sendUrlChanged(tabId, projectId, view)
  }, [tabId, projectId, view, diffId, isComparing, element])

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
  useRafEffect(() => {
    pushRecentView({ projectId, viewId: view.id, title: view.title ?? view.id, viewType: view._type })
  }, [projectId, view.id, view.title, view._type])

  return shell
}
