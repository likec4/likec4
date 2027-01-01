import type { AnyActorRef } from 'xstate'
import type { OverlaysActorRef } from './overlaysActor'
import { nonexhaustive } from '@likec4/core'
import { animate } from 'motion'
import { AnimatePresence, LayoutGroup, useReducedMotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { isNonNullish } from 'remeda'
import { ErrorBoundary } from '../components/ErrorFallback'
import { DiagramFeatures } from '../context'
import { useDiagram } from '../hooks'
import { LazyElementDetails } from './element-details/LazyElementDetails'
import { OverlaysActorContext, selectOverlaysSnapshot, useSelectOverlaysActor } from './hooks'
import { Overlay } from './overlay/Overlay'
import { LazyRelationshipDetails } from './relationship-details/LazyRelationshipDetails'
import { LazyRelationshipsBrowser } from './relationships-browser/LazyRelationshipsBrowser'

type OverlaysProps = {
  overlaysActorRef: OverlaysActorRef
}
export const Overlays = ({ overlaysActorRef }: OverlaysProps) => (
  <OverlaysActorContext value={overlaysActorRef}>
    <OverlaysSurface overlaysActorRef={overlaysActorRef} />
  </OverlaysActorContext>
)

const selectOverlays = selectOverlaysSnapshot(
  s => {
    return s.context.overlays.map((overlay) => {
      switch (overlay.type) {
        case 'relationshipsBrowser':
          return s.children[overlay.id]
            ? {
              type: overlay.type,
              actorRef: s.children[overlay.id]!,
            }
            : null
        case 'relationshipDetails':
          return s.children[overlay.id]
            ? {
              type: overlay.type,
              actorRef: s.children[overlay.id]!,
            }
            : null
        case 'elementDetails':
          return s.children[overlay.id]
            ? {
              type: overlay.type,
              actorRef: s.children[overlay.id]!,
            }
            : null
        default:
          nonexhaustive(overlay)
      }
    }).filter(isNonNullish)
  },
  (a, b) => !!a && !!b && a.length === b.length && a.every((overlay, i) => overlay.actorRef === b[i]!.actorRef),
)

function OverlaysSurface({ overlaysActorRef }: OverlaysProps) {
  const diagram = useDiagram()

  const overlays = useSelectOverlaysActor(selectOverlays)
  const isMotionReduced = useReducedMotionConfig() ?? false

  const isActiveOverlay = overlays.some((overlay) => overlay.type === 'elementDetails')

  useEffect(() => {
    const xyflowDomNode = diagram.getContext().xystore?.getState().domNode
    const xyflowRendererDom = xyflowDomNode?.querySelector<HTMLDivElement>('.react-flow__renderer')
    if (!xyflowRendererDom || isMotionReduced) return
    const current = animate(xyflowRendererDom, {
      opacity: isActiveOverlay ? 0.7 : 1,
      filter: isActiveOverlay ? 'grayscale(1)' : 'grayscale(0)',
      transform: isActiveOverlay ? `perspective(400px) translateZ(-12px) translateY(3px)` : `translateY(0)`,
    }, {
      duration: isActiveOverlay ? 0.35 : 0.17,
    })

    let cleanupTm: ReturnType<typeof setTimeout> | null = null
    if (!isActiveOverlay) {
      // Remove styles after animation when closing overlay
      // This improves performance by reducing number of layers being rendered
      cleanupTm = setTimeout(() => {
        xyflowRendererDom.style.transform = ''
        xyflowRendererDom.style.filter = ''
        cleanupTm = null
      }, 450)
    }

    return () => {
      if (cleanupTm) {
        clearTimeout(cleanupTm)
      }
      current.stop()
    }
  }, [isActiveOverlay])

  const close = (actorRef: AnyActorRef) => () => {
    overlaysActorRef.send({ type: 'close', actorId: actorRef.id })
  }

  const overlaysReact = overlays.map((overlay, index) => {
    const onClose = close(overlay.actorRef)
    switch (overlay.type) {
      case 'relationshipsBrowser':
        return (
          <Overlay
            key={overlay.actorRef.sessionId}
            overlayLevel={index}
            onClose={onClose}>
            <ErrorBoundary onReset={onClose}>
              <LazyRelationshipsBrowser actorRef={overlay.actorRef} />
            </ErrorBoundary>
          </Overlay>
        )
      case 'relationshipDetails':
        return (
          <Overlay
            key={overlay.actorRef.sessionId}
            overlayLevel={index}
            onClose={onClose}>
            <ErrorBoundary onReset={onClose}>
              <LazyRelationshipDetails actorRef={overlay.actorRef} />
            </ErrorBoundary>
          </Overlay>
        )
      case 'elementDetails':
        return (
          <ErrorBoundary
            key={overlay.actorRef.sessionId}
            onReset={onClose}>
            <LazyElementDetails
              actorRef={overlay.actorRef}
              onClose={onClose} />
          </ErrorBoundary>
        )
      default:
        nonexhaustive(overlay)
    }
  })

  return (
    <DiagramFeatures.Overlays>
      <LayoutGroup id={overlaysActorRef.sessionId}>
        <AnimatePresence propagate mode="popLayout">
          {overlaysReact}
        </AnimatePresence>
      </LayoutGroup>
    </DiagramFeatures.Overlays>
  )
}
