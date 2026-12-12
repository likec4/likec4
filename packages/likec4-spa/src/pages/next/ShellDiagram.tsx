import type { LayoutedDynamicView, LayoutedView, ViewId } from '@likec4/core'
import {
  LikeC4DiagramCanvas,
  LikeC4DiagramProvider,
  LikeC4DiagramUI,
  useCallbackRef,
  useDiagram,
  useOnDiagramEvent,
} from '@likec4/diagram'
import { useRafCallback } from '@react-hookz/web'
import { useNavigate } from '@tanstack/react-router'
import { type PropsWithChildren, Activity, createContext, useContext, useEffect, useMemo, useState } from 'react'
import { type ViewContext, useViewContext } from '../../hooks'
import { useDockShellActions, useDockShellStore } from './store'

/**
 * TEMP (debug): hides the canvas as a background tab would (`Activity` hidden),
 * to try the diagram actor outliving its canvas: `canvas.detach`, then `canvas.attach` on show.
 */
const CanvasToggleContext = createContext<{ hidden: boolean; toggle: () => void } | null>(null)

export function useCanvasToggle() {
  return useContext(CanvasToggleContext)
}

/**
 * The diagram providers around the whole shell: the canvas fills the shell under the grid,
 * and the docks and the top bar (the children) read the diagram through its hooks.
 */
export function ShellDiagram({ viewctx, children }: PropsWithChildren<{ viewctx: ViewContext }>) {
  const navigate = useNavigate()
  const { projectId, setLayoutType, view, dynamicViewVariant } = viewctx
  const { trigger, use } = useDockShellStore()
  const padding = use.fitPadding()
  const [canvasHidden, setCanvasHidden] = useState(false)
  const canvasToggle = useMemo(() => ({
    hidden: canvasHidden,
    toggle: () => setCanvasHidden(h => !h),
  }), [canvasHidden])

  const onNavigateTo = useCallbackRef((target: string) => {
    void navigate({
      from: '/project/$projectId',
      to: './next/$viewId/',
      params: { viewId: target as ViewId },
      search: true,
      viewTransition: false,
    })
  })

  if (!view) {
    return <div>View not found</div>
  }

  return (
    <LikeC4DiagramProvider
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
      <Activity mode={canvasHidden ? 'hidden' : 'visible'}>
        <LikeC4DiagramCanvas>
          <Sync />
        </LikeC4DiagramCanvas>
      </Activity>
      {/* Only for the overlays (relationships), until the shell shows them itself */}
      <LikeC4DiagramUI />
      <WalkthroughSync />
      <CanvasToggleContext.Provider value={canvasToggle}>
        {children}
      </CanvasToggleContext.Provider>
    </LikeC4DiagramProvider>
  )
}

/**
 * Tells the shell when a walkthrough starts and stops, so the left dock shows its outline
 */
function WalkthroughSync() {
  const trigger = useDockShellActions()
  useOnDiagramEvent('walkthroughStarted', () => trigger.walkthroughChanged({ active: true }))
  useOnDiagramEvent('walkthroughStopped', () => trigger.walkthroughChanged({ active: false }))
  return null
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
