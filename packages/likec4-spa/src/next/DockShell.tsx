import type { Fqn } from '@likec4/core/types'
import type { LoadedViewContext } from '../hooks'
import type { DeploymentAnswer } from './state/tab.machine.setup'
import type { ElementSubject } from './state/tab.state'
import { type LayoutedView, type ProjectId, nameFromFqn } from '@likec4/core'
import {
  extendDiagramActorLogic,
  useCallbackRef,
  useEditorActorLogic,
  useLikeC4Model,
} from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useRafEffect } from '@react-hookz/web'
import { useSelector } from '@xstate/react'
import { deepEqual } from 'fast-equals'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { createActor } from 'xstate'
import { CompareModelProvider } from '../components/model-diff/CompareModelProvider'
import { useLikeC4ProjectContext, useLikeC4ViewContext } from '../context/safeCtx'
import { ShellDiagram } from './layout/ShellDiagram'
import { ShellLayout } from './layout/ShellLayout'
import { selectTabSnapshot, ShellActorContext, TabActorContext } from './state/ctx'
import { type DockState, DockStorage, selectStoredDock } from './state/dock'
import { shellFeatures } from './state/features'
import { newTabId, useNavigateToTab } from './state/navigation'
import { openLinkedTab } from './state/open-shared-tab'
import { pushRecentView } from './state/recent'
import { $savedTabs, saveTabs } from './state/saved-tabs'
import { type ShellActorRef, type ShellInput, selectSavedTabs, shellMachine } from './state/shell.machine'
import { type TabActorRef, tabMachine } from './state/tab.machine'

/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx, tabId, expanded }: {
  viewctx: LoadedViewContext
  tabId: string
  /** What the URL has the inspector of the tab expanded on */
  expanded: ElementSubject | null
}) {
  const shell = useShell(viewctx, tabId, expanded)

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
  const isOfProject = tabActorProject === viewctx.projectId
  useAnswerDeploymentQuestions(tabActor, isOfProject)
  return (
    <TabActorContext value={tabActor}>
      {isOfProject && (
        <ShellDiagram>
          <ShellLayout />
        </ShellDiagram>
      )}
    </TabActorContext>
  )
}

/**
 * Answers what the tab asks about a deployment element (`deployment.asked`, see `DeploymentQuestion`
 * for the whole exchange), from the model the diagram of the tab reads: it subscribes again when that changes.
 * No answer while the tab is of another project than the URL: then the tab picks nothing.
 */
function useAnswerDeploymentQuestions(tabActor: TabActorRef, isOfProject: boolean) {
  const model = useLikeC4Model()
  useEffect(() => {
    if (!isOfProject) {
      return
    }
    const subscription = tabActor.on('deployment.asked', ({ question }) => {
      const found = model.deployment.findElement(question.fqn)
      const answer: DeploymentAnswer = found && (
        found.isInstance() ? { type: 'instance', element: found.element.id } : { type: 'deploymentNode' }
      )
      tabActor.send({ type: 'deployment.answered', question, answer })
    })
    return () => {
      subscription.unsubscribe()
    }
  }, [tabActor, model, isOfProject])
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
        actors: {
          // a tab changes its own URL in place (see `replaceUrl`)
          tab: tabMachine.provide({
            actions: {
              replaceUrl: ({ context }, params) => navigate({ ...params, tabId: context.id, replace: true }),
            },
          }),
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
  { view, projectId, isComparing, diffId, $likec4model, dynamicViewVariant = 'sequence' }: LoadedViewContext,
  tabId: string,
  expanded: ElementSubject | null,
): ShellActorRef {
  const editor = useEditorActorLogic()
  const project = useLikeC4ProjectContext()
  const viewAtoms = useLikeC4ViewContext()
  const navigate = useNavigateToTab()
  const features = shellFeatures()

  const shell = useShellActorRef(() => ({
    // The shell shows the relationships browser and the relationship details itself, over the diagram,
    // and the details of an element, a deployed instance or a deployment node in the inspector:
    // the diagram only asks for them
    diagramLogic: extendDiagramActorLogic(l => l.provide({
      actors: {
        editor,
      },
      guards: {
        'relationshipsBrowser: in overlay': () => false,
        'relationshipDetails: in overlay': () => false,
        'elementDetails: in overlay': () => false,
      },
      actions: {
        persistToggledFeatures: () => {
          // Do nothing
        },
      },
    })),
    dock: DockStorage.read(),
    // without the tab of a link that was not shown (its view is gone): there is nothing to come back to
    saved: $savedTabs.get().filter(t => !t.link || t.id === tabId),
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

  // as the model has it now (one only a model diff adds: by its name)
  const titleOf = (subject: ElementSubject): string => {
    const model = $likec4model.get()
    const found = subject.type === 'element'
      ? model.findElement(subject.fqn)
      : model.deployment.findElement(subject.fqn)
    return found?.title ?? nameFromFqn(subject.fqn)
  }

  // The docks as the user keeps them, once a shared link has opened its own over them
  const keptDock = useRef<DockState | null>(null)

  const sendUrlChanged = useEffectEvent((tabId: string, projectId: ProjectId, view: LayoutedView) => {
    const { tabs, dock } = shell.getSnapshot().context
    const tab = tabs.find(t => t.id === tabId)
    // not of the shell: saved after it has started, by a shared link opened in the same page
    const saved = tab ? tab.dormant : $savedTabs.get().find(t => t.id === tabId)
    const linked = saved?.link && saved.projectId === projectId && saved.viewId === view.id
      ? openLinkedTab({ tab: saved, view, expanded, project, viewAtoms })
      : null
    if (linked) {
      keptDock.current ??= dock
      shell.send({ type: 'tab.put', tab: linked.tab })
      shell.send({ type: 'dock.showLeftSection', section: linked.tab.link?.section ?? 'views' })
    }
    const shown = linked ?? {
      view,
      diff: diffId ? { id: diffId, isCompareView: isComparing } : null,
      expanded,
    }
    shell.send({
      type: 'url.changed',
      tabId,
      projectId,
      view: shown.view,
      diff: shown.diff,
      dynamicViewVariant,
      expandedElement: shown.expanded ? { ...shown.expanded, title: titleOf(shown.expanded) } : null,
    })
    // the model does not have what the link expands the inspector on: the URL goes without it
    if (expanded && !shown.expanded) {
      navigate({ tabId, projectId, viewId: view.id, dynamicViewVariant, replace: true })
    }
  })

  // `dynamic` is not a dependency on purpose: it sets up a diagram as it is created,
  // then the URL follows the diagram (see `DynamicViewVariantInUrl`), not the other way round
  useEffect(() => {
    sendUrlChanged(tabId, projectId, view)
  }, [tabId, projectId, view, diffId, isComparing, expanded])

  // Keeps the docks for the next visit, as they change
  useEffect(() => {
    const subscription = shell
      .select(s => selectStoredDock(s.context.dock), deepEqual)
      .subscribe(() => DockStorage.write(shell.getSnapshot().context.dock, keptDock.current))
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
