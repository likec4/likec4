import type { DiagramView } from '@likec4/core/types'
import {
  DefaultFeatures,
  DiagramActorProvider,
  LikeC4DiagramCanvas,
  LikeC4DiagramContainer,
  LikeC4DiagramUI,
  selectDiagramSnapshot,
  useDiagramSelector,
} from '@likec4/diagram'
import { useId } from '@likec4/diagram/custom'
import { getRouteApi } from '@tanstack/react-router'
import { type PropsWithChildren, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useLikeC4ViewContext } from '../../context/safeCtx'
import { selectShellSnapshot, selectTabSnapshot, useCurrentTabId, useShellSelector, useTabSelector } from '../state/ctx'
import { RelationshipsLayer } from './RelationshipsLayer'
import { ZoomControlsSlot } from './zoom-slot'
import { ZoomControls } from './ZoomControls'

const selectTabDiagram = selectTabSnapshot(s => ({
  diagram: s.context.diagram,
  isReducedGraphicsMode: isBigDiagram(s.context.view),
}))

/** Same as `rowGap` of the `ShellGrid` */
const RowGap = 8

/** The top bar is over the canvas: the free center starts a gap below it */
const selectTopBarBottom = selectShellSnapshot(s => Math.max(s.context.dock.center.top - RowGap, 0))

const selectShellFeatures = selectShellSnapshot(s => s.context.diagramInput.features ?? DefaultFeatures)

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
  const id = useId()
  const { setLayoutType } = useLikeC4ViewContext()
  const [zoomSlot, setZoomSlot] = useState<HTMLElement | null>(null)

  const { diagram, isReducedGraphicsMode } = useTabSelector(selectTabDiagram)
  const features = useShellSelector(selectShellFeatures)
  const topBarBottom = useShellSelector(selectTopBarBottom)

  const handlers = useMemo(() => ({
    onLayoutTypeChange: setLayoutType,
  }), [setLayoutType])

  return (
    <LikeC4DiagramContainer
      id={id}
      isReducedGraphicsMode={isReducedGraphicsMode}
      features={features}
      handlers={handlers}
    >
      {/* Another tab, or the tab in another project: another diagram on the same canvas */}
      <DiagramActorProvider actorRef={diagram}>
        {/* the relationships of an edge show in the inspector (see `tab.machine`) */}
        <LikeC4DiagramCanvas relationshipPopover={false} stickyHeadersTop={topBarBottom}>
          <ZoomControls slot={zoomSlot} />
        </LikeC4DiagramCanvas>
        {/* Over the whole diagram, under the docks */}
        <RelationshipsLayer />
        {/* Only for the overlays (relationships), until the shell shows them itself */}
        <LikeC4DiagramUI />
        <ZoomControlsSlot value={setZoomSlot}>
          {children}
        </ZoomControlsSlot>
        {/* the URL says how a dynamic view is drawn */}
        <DynamicViewVariantInUrl />
      </DiagramActorProvider>
    </LikeC4DiagramContainer>
  )
}

const selectShown = selectDiagramSnapshot(s => ({
  viewId: s.context.view.id,
  // what the URL should say: only a dynamic view drawn as a diagram, a sequence is the default
  dynamic: s.context.view._type === 'dynamic' && s.context.dynamicViewVariant === 'diagram'
    ? 'diagram' as const
    : undefined,
}))

const { useNavigate, useSearch, useParams } = getRouteApi('/project/$projectId/next/$viewId')

/**
 * Keeps the `dynamic` search parameter as the tab on screen draws its dynamic view, whichever control switched it,
 * so the URL opens the view the same way (absent is a sequence, see the route); drops it for other views.
 * Waits while the URL is already on another tab or view: the diagram shown is still the one left.
 */
function DynamicViewVariantInUrl() {
  // from the route of the shell: without `to`, the URL stays on it
  const navigate = useNavigate()
  const tabId = useCurrentTabId()
  const { viewId, dynamic } = useDiagramSelector(selectShown)
  const url = useSearch({
    select: s => ({ tab: s.tab, dynamic: s.dynamic === 'diagram' ? s.dynamic : undefined }),
    structuralSharing: true,
  })
  const urlViewId = useParams({
    select: p => p.viewId,
    // a branded id is not JSON: the types of `select` ask for JSON unless structural sharing is off
    structuralSharing: false,
  })

  const tabInSync = url.tab === tabId && urlViewId === viewId
  const upToDate = url.dynamic === dynamic

  const updateUrl = useEffectEvent(() => {
    void navigate({
      search: prev => ({ ...prev, dynamic }),
      replace: true,
      viewTransition: false,
      resetScroll: false,
    })
  })

  useEffect(() => {
    if (tabInSync && !upToDate) {
      updateUrl()
    }
  }, [tabInSync, upToDate])

  return null
}
