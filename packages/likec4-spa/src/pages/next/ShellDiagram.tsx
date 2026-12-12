import type { LayoutedDynamicView, LayoutedView, ViewId } from '@likec4/core'
import { LikeC4Diagram, useCallbackRef, useDiagram } from '@likec4/diagram'
import { useRafCallback } from '@react-hookz/web'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { type ViewContext, useViewContext } from '../../hooks'
import { useDockShellStore } from './store'

/**
 * The diagram under the shell grid, fitted into the free center
 */
export function ShellDiagram({ viewctx }: { viewctx: ViewContext }) {
  const navigate = useNavigate()
  const { projectId, setLayoutType, view, dynamicViewVariant } = viewctx
  const { trigger, use } = useDockShellStore()
  const padding = use.fitPadding()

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
    <LikeC4Diagram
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
      <Sync />
    </LikeC4Diagram>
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
