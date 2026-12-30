import { DiagramFeatures, RelationshipDetails, RelationshipsBrowser } from '@likec4/diagram'
import { ErrorBoundary, isEscapeForPopover, isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { type Transition, AnimatePresence, m, useReducedMotion } from 'motion/react'
import { type MouseEvent, useEffect, useLayoutEffect, useRef } from 'react'
import { pick } from 'remeda'
import { ShareIconButton } from '../controls/ShareButton'
import { selectDockShell, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectRelationshipDetails, selectRelationshipsBrowser } from '../state/tab.selectors'
import { useRecedingDiagram } from './useRecedingDiagram'

const ease = [0.2, 0, 0, 1] as const

/**
 * A layer comes from the front, out of the screen, and leaves the same way, quicker.
 * Covered by another one it goes back, as the diagram does, and waits there hidden
 */
const layerMotion = {
  initial: { opacity: 0, transformPerspective: 1600, z: 80 },
  animate: {
    opacity: 1,
    z: 0,
    visibility: 'visible',
    transition: {
      z: { duration: 0.4, ease, delay: 0.06 },
      opacity: { duration: 0.3, ease: 'easeOut', delay: 0.06 },
    } satisfies Transition,
  },
  exit: {
    opacity: 0,
    z: 80,
    transition: { duration: 0.15, ease: 'easeOut' } satisfies Transition,
  },
  covered: {
    opacity: 0,
    z: -80,
    transition: { duration: 0.15, ease: 'easeOut' } satisfies Transition,
    transitionEnd: { visibility: 'hidden' },
  },
} as const

/**
 * With reduced motion it only fades
 */
const layerFade = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    visibility: 'visible',
    transition: { duration: 0.2, ease: 'easeOut' } satisfies Transition,
  },
  exit: { opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } satisfies Transition },
  covered: {
    opacity: 0,
    transition: { duration: 0.2, ease: 'easeOut' } satisfies Transition,
    transitionEnd: { visibility: 'hidden' },
  },
} as const

const Layer = styled('section', {
  base: {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'auto',
    // The layer takes the whole shell (see `selectIsCovered`), only an inspector pinned over it stays: its bar is
    // not under that one
    '& .react-flow__panel.right': {
      right: '[var(--center-right)]',
    },
  },
})

/**
 * A double click on the empty canvas of a layer (not on an element or a bar)
 */
function isPaneDoubleClick(e: MouseEvent<HTMLElement>) {
  return e.target instanceof Element && e.target.classList.contains('react-flow__pane')
}

const selectCenterAndSearch = selectDockShell(pick(['center', 'search']))

/**
 * The relationships browser and the relationship details of the tab, over the whole shell (its top bar, left dock
 * and tools hide meanwhile, see `selectIsCovered`) and with
 * no background of their own: the diagram recedes behind them, the dots stay. The details come over the browser,
 * which waits hidden until they close. The tab runs both; their close buttons and what they ask of the diagram
 * go to the tab. If one fails, its error is shown, and the reset closes it.
 */
export function RelationshipsLayer() {
  const tab = useTab()
  const browser = useTabSelector(selectRelationshipsBrowser, Object.is)
  const details = useTabSelector(selectRelationshipDetails, Object.is)
  const reducedMotion = useReducedMotion() ?? false
  // the search recedes it too
  const { center, search: searching } = useShellSelector(selectCenterAndSearch)
  useRecedingDiagram(tab, browser !== null || details !== null || searching, reducedMotion)

  const browserRef = useRef<HTMLElement>(null)
  const detailsRef = useRef<HTMLElement>(null)
  // CSS variable for their bars (React's style has no type for it)
  useLayoutEffect(() => {
    for (const layer of [browserRef.current, detailsRef.current]) {
      layer?.style.setProperty('--center-right', `${center.right}px`)
    }
  }, [browser, details, center.right])

  // what Escape closes: the details first, they are on top
  const closeOnEscape = details
    ? 'relationshipDetails.close' as const
    : browser
    ? 'relationships.close' as const
    : null
  // In the capture, as the overlays do: before the diagram's own Escape
  useEffect(() => {
    if (!closeOnEscape) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // the search opened over it, or its own dropdown, closes first
      if (event.key !== 'Escape' || isEventFromSearch(event) || isEscapeForPopover(event)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      tab.send({ type: closeOnEscape })
    }
    document.body.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      document.body.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [tab, closeOnEscape])

  const { covered, ...motion } = reducedMotion ? layerFade : layerMotion
  return (
    // Another tab is shown as it is, nothing animates: the presence starts over with it
    // (the layers of the tab before go at once, the ones of this tab are there already)
    <AnimatePresence key={tab.id} initial={false}>
      {browser && (
        <Layer
          ref={browserRef}
          key={browser.sessionId}
          aria-label="Relationships"
          // under the details: hidden, it keeps its canvas for when they close
          {...details && { 'aria-hidden': true, inert: true }}
          onDoubleClick={e => {
            if (isPaneDoubleClick(e)) {
              tab.send({ type: 'relationships.close' })
            }
          }}>
          <m.div {...motion} {...details && { animate: covered }} style={{ width: '100%', height: '100%' }}>
            {/* A browser that fails (a subject not in the model...) is closed on reset, not the page */}
            <ErrorBoundary onReset={() => tab.send({ type: 'relationships.close' })}>
              <RelationshipsBrowser actorRef={browser} background="transparent" actions={shareAction} />
            </ErrorBoundary>
          </m.div>
        </Layer>
      )}
      {details && (
        <Layer
          ref={detailsRef}
          key={details.sessionId}
          aria-label="Relationship details"
          onDoubleClick={e => {
            if (isPaneDoubleClick(e)) {
              tab.send({ type: 'relationshipDetails.close' })
            }
          }}>
          <m.div {...motion} style={{ width: '100%', height: '100%' }}>
            {/* Details that fail (an edge not in the view...) are closed on reset, not the page */}
            <ErrorBoundary onReset={() => tab.send({ type: 'relationshipDetails.close' })}>
              <OverrideDiagramFeatures>
                <RelationshipDetails actorRef={details} background="transparent" actions={shareAction} />
              </OverrideDiagramFeatures>
            </ErrorBoundary>
          </m.div>
        </Layer>
      )}
    </AnimatePresence>
  )
}

// the top bar, with its own, is hidden under the layer
const shareAction = <ShareIconButton />

const OverrideDiagramFeatures = DiagramFeatures.withOverrides({ enableRelationshipBrowser: false })
