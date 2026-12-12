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
import { useNavigateToView } from './shell.context'
import { selectTabSnapshot, useTabSelector } from './shell.ctx'
import { useDockShellStore } from './store'

const selectTabDiagram = selectTabSnapshot(s => ({
  diagram: s.context.diagram,
  projectId: s.context.projectId,
  view: s.context.view,
}))

/**
 * The diagram providers around the whole shell: the canvas fills the shell under the grid,
 * and the docks and the top bar (the children) read the diagram through its hooks.
 * Shows the tab of the shell: its diagram, its view, its project.
 */
export function ShellDiagram({ viewctx, children }: PropsWithChildren<{ viewctx: ViewContext }>) {
  const navigateToView = useNavigateToView()
  const { setLayoutType, dynamicViewVariant } = viewctx
  const { trigger, use } = useDockShellStore()
  const padding = use.fitPadding()

  const onNavigateTo = useCallbackRef((target: string) => navigateToView(target as ViewId))

  const { diagram, projectId, view } = useTabSelector(selectTabDiagram)

  return (
    <LikeC4DiagramProvider
      // Another tab, or the tab in another project: another diagram, so another provider (its actor must not change)
      key={diagram.sessionId}
      actorRef={diagram}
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
