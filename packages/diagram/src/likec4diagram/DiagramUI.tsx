import { isDynamicView } from '@likec4/core'
import { useRerender } from '@react-hookz/web'
import { memo, useCallback } from 'react'
import { ErrorBoundary } from '../components/ErrorFallback'
import { useEnabledFeatures } from '../context/DiagramFeatures'
import { selectDiagramSnapshot, useDiagramSelector } from '../hooks'
import { NavigationPanel } from '../navigationpanel'
import { Overlays } from '../overlays/Overlays'
import { Search } from '../search/Search'
import { RelationshipPopover } from './relationship-popover/RelationshipPopover'
import { isComparingLayouts } from './state/machine.setup'
import { FloatingSequenceActors, NotationPanel, SequenceOutlinePanel } from './ui'

const selectSequence = selectDiagramSnapshot(s =>
  isDynamicView(s.context.view)
    ? {
      isSequenceView: s.context.dynamicViewVariant === 'sequence',
      isActiveWalkthrough: s.matches({ ready: { walkthrough: 'active' } }),
    }
    : {
      isSequenceView: false,
      isActiveWalkthrough: false,
    }
)

/**
 * What lives on the canvas itself, in its coordinates: the sticky sequence actors
 * and the relationship popover on edge hover. Part of {@link LikeC4DiagramCanvas}.
 */
export const LikeC4DiagramCanvasLayer = memo(({ relationshipPopover = true }: {
  /**
   * The popover of the relationships of an edge, on hover or selection. A host that shows them itself
   * (listening to `edgeClick`) leaves it out.
   * @default true
   */
  relationshipPopover?: boolean | undefined
}) => {
  const {
    enableRelationshipDetails,
    enableReadOnly,
  } = useEnabledFeatures()
  const { isSequenceView, isActiveWalkthrough } = useDiagramSelector(selectSequence)
  return (
    <ErrorBoundary>
      {isSequenceView && <FloatingSequenceActors isActiveWalkthrough={isActiveWalkthrough} />}
      {relationshipPopover && enableRelationshipDetails && enableReadOnly && <RelationshipPopover />}
    </ErrorBoundary>
  )
})
LikeC4DiagramCanvasLayer.displayName = 'LikeC4DiagramCanvasLayer'

const selectChildren = selectDiagramSnapshot(s => ({
  overlays: s.children.overlays ?? null,
  search: s.children.search ?? null,
  navigation: s.children.navigationPanel ?? null,
  isComparing: isComparingLayouts(s),
  isActiveWalkthrough: isDynamicView(s.context.view) && s.matches({ ready: { walkthrough: 'active' } }),
}))

/**
 * The standard UI around the canvas: navigation panel, overlays, notations, search
 * and the walkthrough outline. A host with its own UI (the docking shell) leaves it out.
 */
export const LikeC4DiagramUI = memo(() => {
  const {
    enableControls,
    enableNotations,
    enableSearch,
    enableWalkthroughOutline,
  } = useEnabledFeatures()
  const rerender = useRerender()
  const { isActiveWalkthrough, isComparing, ...actors } = useDiagramSelector(selectChildren)

  const handleReset = useCallback(() => {
    if (import.meta.env.DEV) {
      console.warn('DiagramUI: resetting error boundary and rerendering...')
    }
    rerender()
  }, [])

  return (
    <ErrorBoundary onReset={handleReset}>
      {isActiveWalkthrough && enableWalkthroughOutline && <SequenceOutlinePanel />}
      {(
        enableControls &&
        actors.navigation &&
        !isActiveWalkthrough
      ) && <NavigationPanel actorRef={actors.navigation} isComparing={isComparing} />}
      {actors.overlays && <Overlays overlaysActorRef={actors.overlays} />}
      {enableNotations && <NotationPanel />}
      {enableSearch && actors.search && (
        <ErrorBoundary onReset={() => actors.search?.send({ type: 'reset' })}>
          <Search searchActorRef={actors.search} />
        </ErrorBoundary>
      )}
    </ErrorBoundary>
  )
})
LikeC4DiagramUI.displayName = 'LikeC4DiagramUI'
