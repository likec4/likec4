import type { ViewId } from '@likec4/core'
import type { DiagramView } from '@likec4/core/types'
import {
  type EnabledFeatures,
  DefaultFeatures,
  DiagramActorProvider,
  LikeC4DiagramCanvas,
  LikeC4DiagramContainer,
  LikeC4DiagramUI,
  useCallbackRef,
  useDiagram,
} from '@likec4/diagram'
import { type PropsWithChildren, useEffect, useId } from 'react'
import { useViewContext } from '../../hooks'
import { RelationshipsLayer } from './RelationshipsLayer'
import { useNavigateToView } from './shell.context'
import { selectTabSnapshot, useTabSelector } from './shell.ctx'
import { useDockShellStore } from './store'

/**
 * What the diagrams of the shell offer, the same for every view: the shell sets them when it creates
 * a diagram, and the UI reads them from the container
 */
export const ShellFeatures: EnabledFeatures = {
  ...DefaultFeatures,
  enableReadOnly: true,
  enableFitView: true,
  enableFocusMode: true,
  enableNavigateTo: true,
  enableRelationshipDetails: true,
  enableRelationshipBrowser: true,
  // the details of an element show in the inspector (see the guards in `DockShell`)
  enableElementDetails: true,
  enableDynamicViewWalkthrough: true,
  enableElementTags: true,
  enableCompareWithLatest: true,
  enableNotes: true,
  enableExperimentalViewTransitions: true,
}

const selectTabDiagram = selectTabSnapshot(s => ({
  diagram: s.context.diagram,
  view: s.context.view,
}))

/**
 * A big diagram with compounds is drawn with less effects, as `LikeC4Diagram` does
 */
const isBigDiagram = (view: DiagramView) =>
  view.bounds.width * view.bounds.height > 16_000_000 && view.nodes.some(n => n.children.length > 0)

/**
 * The diagram around the whole shell: the canvas fills the shell under the grid,
 * and the docks and the top bar (the children) read the diagram through its hooks.
 * Shows the diagram of the tab, which the tab feeds: nothing here sends it anything.
 */
export function ShellDiagram({ children }: PropsWithChildren) {
  const { setLayoutType } = useViewContext()
  const id = useId()
  const navigateToView = useNavigateToView()

  const { diagram, view } = useTabSelector(selectTabDiagram)

  return (
    <LikeC4DiagramContainer
      id={id}
      isReducedGraphicsMode={isBigDiagram(view)}
      features={ShellFeatures}
      handlers={{
        onNavigateTo: useCallbackRef((target: string) => navigateToView(target as ViewId)),
        onLayoutTypeChange: setLayoutType,
      }}
    >
      {/* Another tab, or the tab in another project: another diagram on the same canvas */}
      <DiagramActorProvider actorRef={diagram}>
        {/* the relationships of an edge show in the inspector (see `tab.machine`) */}
        <LikeC4DiagramCanvas relationshipPopover={false}>
          <Sync />
        </LikeC4DiagramCanvas>
        {/* Over the whole diagram, under the docks */}
        <RelationshipsLayer />
        {/* Only for the overlays (relationships), until the shell shows them itself */}
        <LikeC4DiagramUI />
        {children}
      </DiagramActorProvider>
    </LikeC4DiagramContainer>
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
