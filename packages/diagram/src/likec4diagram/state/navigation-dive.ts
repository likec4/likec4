import type { Viewport } from '@xyflow/system'

/**
 * A rectangle on the screen, in pixels of the canvas
 */
export interface ScreenRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Experiment: the transition between two views as one move of a camera.
 *
 * - `in`: into a node of the old view. The camera dives into the node until it fills the canvas, while the new view
 *   grows out of it.
 * - `out`: back out of a view into its node in the new one. The old picture shrinks into the node
 *   while the new view comes down from above.
 *
 * The old picture is a copy of the canvas taken before the swap (its DOM, in the same styles), faded out over the
 * new view. Both move by the same camera: a zoom around one fixed point, so the new view lands where it was
 * fitted (`target`).
 */
export function diveTransition(params: {
  /** The canvas (`.react-flow`), the old view still drawn in it */
  domNode: HTMLElement
  /** The node to dive into (`in`), or to shrink into (`out`) */
  rect: ScreenRect
  direction: 'in' | 'out'
  /** Where the new view ends */
  target: Viewport
  /** Sets the viewport of the new view, frame by frame */
  setViewport: (viewport: Viewport) => void
  duration?: number
}): void {
  const { domNode, rect, direction, target, setViewport, duration = 520 } = params
  cancelRunning(domNode)

  const width = domNode.clientWidth
  const height = domNode.clientHeight
  const viewport = domNode.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport || rect.width < 1 || rect.height < 1 || width < 1 || height < 1) {
    setViewport(target)
    return
  }

  // The camera move: maps the node onto the canvas (in), or the canvas onto the node (out)
  const k = direction === 'in'
    ? Math.min(width / rect.width, height / rect.height)
    : Math.min(rect.width / width, rect.height / height)
  const from = direction === 'in' ? rect : { x: 0, y: 0, width, height }
  const to = direction === 'in'
    ? { x: (width - rect.width * k) / 2, y: (height - rect.height * k) / 2 }
    : { x: rect.x + (rect.width - width * k) / 2, y: rect.y + (rect.height - height * k) / 2 }
  // x' = k·x + t, the same for y
  const tx = to.x - from.x * k
  const ty = to.y - from.y * k
  // Its fixed point: the camera zooms around it
  const px = Math.abs(1 - k) > 1e-6 ? tx / (1 - k) : width / 2
  const py = Math.abs(1 - k) > 1e-6 ? ty / (1 - k) : height / 2

  // The new view starts where the move takes it from: the inverse of the move applied to the target
  const start: Viewport = {
    x: (target.x - tx) / k,
    y: (target.y - ty) / k,
    zoom: target.zoom / k,
  }

  // The old picture, over the new one
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(
    layer.style,
    {
      position: 'absolute',
      inset: '0',
      overflow: 'hidden',
      pointerEvents: 'none',
      zIndex: '5',
      transformOrigin: '0 0',
      willChange: 'transform, opacity',
    } satisfies Partial<CSSStyleDeclaration>,
  )
  const copy = viewport.cloneNode(true) as HTMLElement
  // the markers of the copy would shadow those of the new view
  for (const el of copy.querySelectorAll('[id]')) {
    el.removeAttribute('id')
  }
  layer.appendChild(copy)
  domNode.appendChild(layer)

  setViewport(start)

  let frame = 0
  const begin = performance.now()
  const stop = () => {
    cancelAnimationFrame(frame)
    layer.remove()
    running.delete(domNode)
    domNode.removeEventListener('pointerdown', interrupt)
    domNode.removeEventListener('wheel', interrupt)
  }
  // the user takes over: the new view where it is
  const interrupt = () => stop()

  const tick = (now: number) => {
    const t = Math.min(1, (now - begin) / duration)
    const e = easeInOut(t)
    const s = Math.pow(k, e)
    // the old picture: from where it was, by the camera, fading out over the first part of the move
    layer.style.transform = `translate(${px * (1 - s)}px, ${py * (1 - s)}px) scale(${s})`
    layer.style.opacity = String(1 - smoothstep(0.1, 0.65, t))
    // the new view: from the start, by the same camera
    setViewport({
      x: px + s * (start.x - px),
      y: py + s * (start.y - py),
      zoom: start.zoom * s,
    })
    if (t < 1) {
      frame = requestAnimationFrame(tick)
    } else {
      stop()
      setViewport(target)
    }
  }
  frame = requestAnimationFrame(tick)
  running.set(domNode, stop)
  domNode.addEventListener('pointerdown', interrupt, { once: true })
  domNode.addEventListener('wheel', interrupt, { once: true, passive: true })
}

/**
 * Whether the user asked for less motion
 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

const running = new WeakMap<HTMLElement, () => void>()

function cancelRunning(domNode: HTMLElement) {
  running.get(domNode)?.()
}

/** Slow out of the start, slow into the end: a camera with weight */
function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function smoothstep(a: number, b: number, t: number): number {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
