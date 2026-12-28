import { type RefObject, useEffect, useEffectEvent, useRef } from 'react'
import { flushSync } from 'react-dom'
import { createSwipe, GESTURE_GAP, pull } from './swipe'

/** Past the edge, so no shadow of the panel stays in the window */
const EDGE_MARGIN = 16

/**
 * A swipe with two fingers on a trackpad, toward the edge of the window the panel is at, puts the panel away.
 * The panel follows the fingers with resistance, then lets go; it comes back if the swipe stops halfway.
 *
 * @param onAway closes the panel, called when it is out of the window; it must also set `enabled` to false
 * @returns ref for the panel
 */
export function useSwipeAway<T extends HTMLElement>({ side, enabled, onAway }: {
  side: 'left' | 'right'
  enabled: boolean
  onAway: () => void
}): RefObject<T | null> {
  const ref = useRef<T>(null)
  const putAway = useEffectEvent(onAway)

  useEffect(() => {
    const panel = ref.current
    if (!enabled || !panel) {
      return
    }
    const direction = side === 'left' ? 1 : -1
    const swipe = createSwipe(direction)
    let quiet: ReturnType<typeof setTimeout> | undefined
    let comingBack: Animation | undefined
    let leaving: Animation | undefined

    // Not a state: it changes on every event
    const follow = (distance: number) => {
      comingBack?.cancel()
      const offset = pull(distance)
      panel.style.translate = offset > 0 ? `${-direction * offset}px` : ''
    }

    const comeBack = () => {
      const from = panel.style.translate
      if (from === '') {
        return
      }
      follow(0)
      if (!prefersReducedMotion()) {
        comingBack = panel.animate(
          { translate: [from, '0px'] },
          { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
        )
      }
    }

    /**
     * The panel leaves as it is, with its content, and closes when nobody sees it:
     * a closed panel is empty at once, and has transitions of its own
     */
    const leave = () => {
      if (prefersReducedMotion()) {
        follow(0)
        putAway()
        return
      }
      comingBack?.cancel()
      const from = panel.style.translate || '0px'
      const { left, right } = panel.getBoundingClientRect()
      const rest = side === 'left' ? -right - EDGE_MARGIN : window.innerWidth - left + EDGE_MARGIN
      const animation = panel.animate(
        { translate: [from, `${Number.parseFloat(from) + rest}px`] },
        // from a stop, as something that was held and is let go
        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'forwards' },
      )
      leaving = animation
      animation.onfinish = () => {
        leaving = undefined
        flushSync(() => putAway())
        // stays out there until its own transitions have hidden it
        const hiding = panel.getAnimations().filter(a => a !== animation)
        void Promise.allSettled(hiding.map(a => a.finished)).then(() => animation.cancel())
      }
    }

    const onWheel = (event: WheelEvent) => {
      if (leaving) {
        return
      }
      clearTimeout(quiet)
      const step = swipe(event, () => canScrollInside(event.target, panel, direction))
      if (step.type === 'none') {
        comeBack()
        return
      }
      // or the browser goes back in its history: it has the same gesture
      event.preventDefault()
      if (step.type === 'move') {
        follow(step.distance)
        quiet = setTimeout(comeBack, GESTURE_GAP)
        return
      }
      swallowMomentum()
      leave()
    }

    // React adds its wheel listeners as passive, they can't prevent the default
    panel.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      panel.removeEventListener('wheel', onWheel)
      clearTimeout(quiet)
      // closed by something else on its way out: `onAway` is not called for it
      leaving?.cancel()
      panel.style.translate = ''
    }
  }, [side, enabled])

  return ref
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Whether an element from the target up to the panel scrolls in the direction
 */
function canScrollInside(target: EventTarget | null, panel: HTMLElement, direction: 1 | -1): boolean {
  for (let el = target instanceof Element ? target : null; el && panel.contains(el); el = el.parentElement) {
    const room = direction === 1 ? el.scrollWidth - el.clientWidth - el.scrollLeft : el.scrollLeft
    if (room >= 1 && ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)) {
      return true
    }
  }
  return false
}

/**
 * The panel is gone, but the momentum of the swipe goes on: without this it pans the diagram that is there now
 */
function swallowMomentum() {
  const options = { capture: true, passive: false }
  const stop = () => {
    clearTimeout(timer)
    window.removeEventListener('wheel', onWheel, options)
  }
  let timer = setTimeout(stop, GESTURE_GAP)
  const onWheel = (event: WheelEvent) => {
    // the user already does something else
    if (event.ctrlKey || Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      stop()
      return
    }
    event.preventDefault()
    event.stopPropagation()
    clearTimeout(timer)
    timer = setTimeout(stop, GESTURE_GAP)
  }
  window.addEventListener('wheel', onWheel, options)
}
