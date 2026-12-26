import type { TabActorRef } from '../state/tab.machine'
import { selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { animate } from 'motion'
import { useEffect, useRef } from 'react'

const ease = [0.2, 0, 0, 1] as const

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

export function useRecedingDiagram(tab: TabActorRef, receded: boolean, reducedMotion: boolean) {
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
