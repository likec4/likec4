import type { ViewId } from '@likec4/core'
import type { ViewContext } from '../../hooks'
import {
  LikeC4DiagramCanvas,
  LikeC4DiagramProvider,
  LikeC4DiagramUI,
  useCallbackRef,
  useDiagram,
} from '@likec4/diagram'
import { type PropsWithChildren, useEffect } from 'react'
import { useActiveTab, useNavigateToView } from './shell.context'
import { selectTabSnapshot, TabActorContext, useTabSelector } from './shell.ctx'
import { useDockShellStore } from './store'

const selectTabDiagram = selectTabSnapshot(s => ({
  diagram: s.context.diagram,
  projectId: s.context.projectId,
}))

/**
 * The diagram providers around the whole shell: the canvas fills the shell under the grid,
 * and the docks and the top bar (the children) read the diagram through its hooks.
 * The diagram actor is the active tab's; nothing renders until the first tab opens.
 * The children read the active tab from its context.
 */
export function ShellDiagram({ viewctx, children }: PropsWithChildren<{ viewctx: ViewContext }>) {
  const tab = useActiveTab()
  if (!tab) {
    return null
  }
  return (
    <TabActorContext value={tab}>
      <TabDiagram key={tab.id} viewctx={viewctx}>{children}</TabDiagram>
    </TabActorContext>
  )
}

function TabDiagram({ viewctx, children }: PropsWithChildren<{ viewctx: ViewContext }>) {
  const navigateToView = useNavigateToView()
  const { projectId, setLayoutType, dynamicViewVariant } = viewctx
  const { trigger, use } = useDockShellStore()
  const padding = use.fitPadding()

  const onNavigateTo = useCallbackRef((target: string) => navigateToView(target as ViewId))

  const tab = useTabSelector(selectTabDiagram)
  // The tab of the URL shows the view of the URL; until the shell moves it to the project of the URL
  // (a new diagram), its diagram is of another project: nothing to show yet
  if (tab.projectId !== projectId) {
    return null
  }
  const view = viewctx.view
  if (!view) {
    return <div>View not found</div>
  }

  return (
    <LikeC4DiagramProvider
      // a new diagram (the tab moved to another project) is a new provider: its actor must not change
      // a new diagram (the tab moved to another project) is a new provider: its actor must not change
      // key={tab.diagram.sessionId}
      actorRef={tab.diagram}
      view={view}
      projectId={projectId}
      zoomable
      pannable
      controls={false}
      showNavigationButtons={false}
      fitViewPadding={padding}
      enableSearch={false}
      enableFocusMode
      enableElementDetails={false}
      enableDynamicViewWalkthrough
      enableWalkthroughOutline={false}
      enableRelationshipDetails
      enableRelationshipBrowser
      enableElementTags
      enableCompareWithLatest
      nodesSelectable
      dynamicViewVariant={dynamicViewVariant}
      onNavigateTo={onNavigateTo}
      onLayoutTypeChange={setLayoutType}
      onNodeClick={(node) => trigger.select({ fqn: node.modelRef ?? null })}
      onCanvasClick={() => trigger.select({ fqn: null })}
    >
      <LikeC4DiagramCanvas>
        <Sync />
      </LikeC4DiagramCanvas>
      {/* Only for the overlays (relationships), until the shell shows them itself */}
      <LikeC4DiagramUI />
      {children}
    </LikeC4DiagramProvider>
  )
}

function Sync() {
  const diagram = useDiagram()
  const store = useDockShellStore()

  // const [fit] = useRafCallback(() => {

  //     diagram.fitDiagram()
  //   }
  // })

  useEffect(() => {
    let frameId: number | null = null

    const cancelFit = () => {
      if (frameId) {
        clearTimeout(frameId)
        frameId = null
      }
    }

    const scheduleFit = () => {
      cancelFit()
      frameId = setTimeout(() => {
        frameId = null
        // viewport changed manually, skipping fit
        if (diagram.getContext().viewportChangedManually) {
          return
        }
        diagram.fitDiagram()
      }, 130) as unknown as number
    }

    const subscription = store.on('panelChanged', () => {
      if (!diagram.getContext().viewportChangedManually) {
        scheduleFit()
      }
    })

    const resizeSubscription = store.on('centerUpdated', () => {
      // if frame is already scheduled - debounce
      if (frameId) {
        scheduleFit()
      }
    })

    return () => {
      cancelFit()
      subscription.unsubscribe()
      resizeSubscription.unsubscribe()
    }
    // TODO
  }, [])
  return null
}
