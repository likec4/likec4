import type { LayoutedView, ProjectId } from '@likec4/core'
import type { LoadedViewContext } from '../../hooks'
import { useDiagramActorLogic } from '@likec4/diagram'
import { deepEqual } from 'fast-equals'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { useModelDiffState } from '../../components/model-diff/state'
import { DockStorage, selectStoredDock } from './dock'
import { useShellFeatures } from './features'
import { newTabId, useNavigateToTab } from './navigation'
import { RecentViewsStorage } from './recent'
import { type ShellActorRef, type ShellInput, selectSavedTabs, shellMachine } from './shell.machine'
import { SavedTabsStorage } from './tab.state'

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
export function useShell(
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
