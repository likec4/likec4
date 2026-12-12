import { RelationshipsBrowser, selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { ErrorBoundary, isEventFromSearch } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { animate } from 'motion'
import { type Transition, AnimatePresence, m, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTab, useTabSelector } from './shell.ctx'
import { useDockShell } from './store'
import { type TabActorRef, selectRelationshipsBrowser } from './tab.machine'

const ease = [0.2, 0, 0, 1] as const

/**
 * The browser comes forward, out of the screen, and goes back quicker
 */
const browserMotion = {
  initial: { opacity: 0, transformPerspective: 1600, z: 80 },
  animate: {
    opacity: 1,
    z: 0,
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
}

/**
 * With reduced motion it only fades
 */
const browserFade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2, ease: 'easeOut' } satisfies Transition },
  exit: { opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } satisfies Transition },
}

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
 * The relationships browser of the tab, over the whole diagram and with no background of its own:
 * the diagram recedes behind it, the dots stay. The tab runs it; its close button and
 * what it asks of the diagram go to the tab. If it fails, its error is shown, and the reset closes it.
 */
export function RelationshipsLayer() {
  const tab = useTab()
  const browser = useTabSelector(selectRelationshipsBrowser, Object.is)
  const reducedMotion = useReducedMotion() ?? false
  // the search recedes it too
  const searching = useDockShell(s => s.search)
  useRecedingDiagram(tab, browser !== null || searching, reducedMotion)

  const layerRef = useRef<HTMLElement>(null)
  const center = useDockShell(s => s.center)
  // CSS variables for its bars (React's style has no type for them)
  useLayoutEffect(() => {
    const layer = layerRef.current
    if (!layer) {
      return
    }
    layer.style.setProperty('--center-top', `${center.top}px`)
    layer.style.setProperty('--center-left', `${center.left}px`)
    layer.style.setProperty('--center-right', `${center.right}px`)
  }, [browser, center])

  const isOpen = browser !== null
  // Escape closes it. In the capture, as the overlays do: before the diagram's own Escape
  useEffect(() => {
    if (!isOpen) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // the search opened over it, or its own dropdown, closes first
      if (event.key !== 'Escape' || isEventFromSearch(event) || isEventFromDropdown(event)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      tab.send({ type: 'relationships.close' })
    }
    document.body.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      document.body.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [tab, isOpen])

  const motion = reducedMotion ? browserFade : browserMotion
  return (
    // Another tab is shown as it is, nothing animates: the presence starts over with it
    // (the browser of the tab before goes at once, the one of this tab is there already)
    <AnimatePresence key={tab.id} initial={false}>
      {browser && (
        <Layer
          ref={layerRef}
          key={browser.sessionId}
          aria-label="Relationships"
          // A double click on the empty canvas closes it (on an element or a bar it does not)
          onDoubleClick={e => {
            if (e.target instanceof Element && e.target.classList.contains('react-flow__pane')) {
              tab.send({ type: 'relationships.close' })
            }
          }}>
          <m.div {...motion} style={{ width: '100%', height: '100%' }}>
            {/* A browser that fails (a subject not in the model...) is closed on reset, not the page */}
            <ErrorBoundary onReset={() => tab.send({ type: 'relationships.close' })}>
              <RelationshipsBrowser actorRef={browser} background="transparent" />
            </ErrorBoundary>
          </m.div>
        </Layer>
      )}
    </AnimatePresence>
  )
}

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

/**
 * From inside an open Mantine dropdown (the subject's tree): it closes on Escape itself
 */
function isEventFromDropdown(event: Event) {
  return event.composedPath().some(target =>
    target instanceof HTMLElement && target.hasAttribute('data-mantine-escape-popover')
  )
}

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
