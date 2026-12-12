import type { ViewId } from '@likec4/core'
import type { ViewContext } from '../../hooks'
import type { ShellTab } from './shell.machine'
import {
  LikeC4DiagramCanvas,
  LikeC4DiagramProvider,
  LikeC4DiagramUI,
  useCallbackRef,
  useDiagram,
} from '@likec4/diagram'
import { useStore } from '@nanostores/react'
import { type PropsWithChildren, Activity, createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useActiveTab, useNavigateToView } from './shell.context'
import { useDockShellStore } from './store'

/**
 * The view of the tab: the one of the URL once it shows this tab (manual layout, comparing...),
 * the model's meanwhile (a tab was just switched, the URL follows a moment later)
 */
function useTabView({ view, $likec4model }: ViewContext, tab: ShellTab | null) {
  const model = useStore($likec4model)
  if (!tab) {
    return null
  }
  if (view?.id === tab.viewId) {
    return view
  }
  return model.findView(tab.viewId)?.$view ?? null
}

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
 * The diagram actor is the active tab's, owned by the shell actor; nothing renders until the first tab opens.
 */
export function ShellDiagram({ viewctx, children }: PropsWithChildren<{ viewctx: ViewContext }>) {
  const navigateToView = useNavigateToView()
  const { projectId, setLayoutType, dynamicViewVariant } = viewctx
  const { trigger, use } = useDockShellStore()
  const padding = use.fitPadding()
  const [canvasHidden, setCanvasHidden] = useState(false)
  const canvasToggle = useMemo(() => ({
    hidden: canvasHidden,
    toggle: () => setCanvasHidden(h => !h),
  }), [canvasHidden])

  const onNavigateTo = useCallbackRef((target: string) => navigateToView(target as ViewId))

  const tab = useActiveTab()
  const view = useTabView(viewctx, tab)

  if (!tab) {
    return null
  }
  if (!view) {
    return <div>View not found</div>
  }

  return (
    <LikeC4DiagramProvider
      key={tab.id}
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
      <Activity mode={canvasHidden ? 'hidden' : 'visible'}>
        <LikeC4DiagramCanvas>
          <Sync />
        </LikeC4DiagramCanvas>
      </Activity>
      {/* Only for the overlays (relationships), until the shell shows them itself */}
      <LikeC4DiagramUI />
      <CanvasToggleContext.Provider value={canvasToggle}>
        {children}
      </CanvasToggleContext.Provider>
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
