import {
  DiagramFeatures,
  RelationshipDetails,
  RelationshipsBrowser,
  selectDiagramContext,
  useDiagram,
  useDiagramSelector,
} from '@likec4/diagram'
import { ErrorBoundary, isEscapeForPopover, isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { animate } from 'motion'
import { type Transition, AnimatePresence, m, useReducedMotion } from 'motion/react'
import { type MouseEvent, useEffect, useLayoutEffect, useRef } from 'react'
import { pick } from 'remeda'
import { selectDockShell, useShellSelector, useTab, useTabSelector } from './ctx'
import { type TabActorRef, selectRelationshipDetails, selectRelationshipsBrowser } from './tab.machine'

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
    // The canvas takes the whole diagram, its bars stay in the free center: not under the header or the docks
    '& .react-flow__panel.top': {
      top: '[var(--center-top)]',
    },
    '& .react-flow__panel.left': {
      left: '[var(--center-left)]',
    },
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
 * The relationships browser and the relationship details of the tab, over the whole diagram and with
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
  // CSS variables for their bars (React's style has no type for them)
  useLayoutEffect(() => {
    for (const layer of [browserRef.current, detailsRef.current]) {
      layer?.style.setProperty('--center-top', `${center.top}px`)
      layer?.style.setProperty('--center-left', `${center.left}px`)
      layer?.style.setProperty('--center-right', `${center.right}px`)
    }
  }, [browser, details, center])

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
              <RelationshipsBrowser actorRef={browser} background="transparent" />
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
                <RelationshipDetails actorRef={details} background="transparent" />
              </OverrideDiagramFeatures>
            </ErrorBoundary>
          </m.div>
        </Layer>
      )}
    </AnimatePresence>
  )
}

const OverrideDiagramFeatures = DiagramFeatures.withOverrides({ enableRelationshipBrowser: false })

/**
 * While the browser is open the nodes and edges of the diagram recede: back, blurred and faded.
 * The dots of the canvas are not part of them and stay.
 */
const receding = 'blur(6px) saturate(0.3)'
/**
 * The prototype's `perspective(1600px) translateZ(-260px)`, flat: the diagram is flat, so it is the same
 * (a CSS transform from 'none' to a perspective goes through tiny ones, and the diagram shrinks to a dot)
 */
const recededTransform = `translateY(-12px) scale(${1600 / (1600 + 260)})`
const inPlaceTransform = 'translateY(0px) scale(1)'
const inPlace = 'blur(0px) saturate(1)'

const selectCanvasReady = selectDiagramContext(c => c.initialized.xyflow)

function useRecedingDiagram(tab: TabActorRef, receded: boolean, reducedMotion: boolean) {
  const diagram = useDiagram()
  // the tab the pane shows; none until the canvas is there (then it shows its state at once, as after a reload)
  const shownTab = useRef<TabActorRef | null>(null)
  // with the page the browser may come before the canvas
  const canvasReady = useDiagramSelector(selectCanvasReady)

  useEffect(() => {
    // The pane, not the renderer around it: the diagram animates the renderer (behind its element details)
    const pane = diagram.getContext().xystore?.getState().domNode
      ?.querySelector<HTMLElement>('.react-flow__pane')
    if (!pane) {
      return
    }
    // Another tab, or the first time: its diagram is shown as it is, at once
    const isTabSwitch = shownTab.current !== tab
    shownTab.current = tab
    // already where it should be (another tab with its browser open too, or none)
    const isReceded = pane.style.opacity !== '' && pane.style.opacity !== '1'
    if (receded === isReceded) {
      return
    }
    if (isTabSwitch) {
      for (const animation of pane.getAnimations()) {
        animation.cancel()
      }
      if (receded) {
        pane.style.opacity = '0.14'
        pane.style.filter = receding
        pane.style.transform = recededTransform
      } else {
        pane.style.removeProperty('opacity')
        pane.style.removeProperty('filter')
        pane.style.removeProperty('transform')
      }
      return
    }
    // From where it is: in place, or midway when it reverses
    const current = getComputedStyle(pane)
    const fromFilter = current.filter === 'none' ? inPlace : current.filter
    const fromTransform = current.transform === 'none' ? inPlaceTransform : current.transform
    const controls = reducedMotion
      ? animate(pane, { opacity: receded ? 0.14 : 1 }, { duration: 0.2, ease: 'easeOut' })
      : animate(
        pane,
        receded
          ? {
            opacity: 0.14,
            // never from 'none': the filter would jump
            filter: [fromFilter, receding],
            transform: [fromTransform, recededTransform],
          }
          : { opacity: 1, filter: [fromFilter, inPlace], transform: [fromTransform, inPlaceTransform] },
        { duration: 0.45, ease, delay: receded ? 0 : 0.1 },
      )
    // Back in place: no styles left (a transform or a filter makes a layer to compose).
    // A frame later: the animation writes its last values when it finishes
    let frame: number | null = null
    void controls.then(() => {
      if (!receded) {
        frame = requestAnimationFrame(() => {
          pane.style.removeProperty('transform')
          pane.style.removeProperty('filter')
          pane.style.removeProperty('opacity')
        })
      }
    })
    return () => {
      controls.stop()
      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
    }
  }, [tab, diagram, canvasReady, receded, reducedMotion])
}
