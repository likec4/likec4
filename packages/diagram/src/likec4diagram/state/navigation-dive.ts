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

/** How long the {@link diveTransition} moves the camera */
export const DIVE_DURATION = 490

/** The whole canvas, as one end of the move */
export type RectOrCanvas = ScreenRect | 'canvas'

/**
 * Experiment: the transition between two views as one move of a camera, from one rectangle on the screen to
 * another, through the element both views show:
 *
 * - into it: its node → the canvas (the element opens: the camera dives into it, the new view grows out of it)
 * - out of it: the canvas → its node in the new view (the element closes: the old view shrinks into it)
 * - along it: its node → its node in the new view (the element stays what it was: it is the anchor, the views
 *   change around it)
 *
 * The old picture is a copy of the canvas taken before the swap (its DOM, in the same styles), over the new view:
 * what is not the element (or in it) dims at once, the rest fades out on the way. Both pictures move by the same
 * camera, so the new view lands where it was fitted (`target`).
 */
export function diveTransition(params: {
  /** The canvas (`.react-flow`), the old view still drawn in it */
  domNode: HTMLElement
  /** Where the element is in the old picture */
  from: RectOrCanvas
  /** Where it is when the move ends */
  to: RectOrCanvas
  /** Where the new view ends */
  target: Viewport
  /** What of the old picture stays clear: the element, and what is in it */
  keep: {
    nodes: ReadonlySet<string>
    edges: ReadonlySet<string>
  }
  /**
   * The node of the element in the new view, when the old one closes into it: hidden while the old picture
   * shrinks into its place, then it takes over
   */
  closesInto?: string | undefined
  /** Sets the viewport of the new view, frame by frame */
  setViewport: (viewport: Viewport) => void
  duration?: number
}): void {
  const { domNode, target, keep, closesInto, setViewport, duration = DIVE_DURATION } = params
  cancelRunning(domNode)

  const width = domNode.clientWidth
  const height = domNode.clientHeight
  const canvas: ScreenRect = { x: 0, y: 0, width, height }
  const from = params.from === 'canvas' ? canvas : params.from
  const to = params.to === 'canvas' ? canvas : params.to
  const viewport = domNode.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport || from.width < 1 || from.height < 1 || to.width < 1 || to.height < 1 || width < 1) {
    setViewport(target)
    return
  }

  // The move: `from` fitted into `to`, centred (x' = k·x + t). Not more than MAX_ZOOM either way: the centres still
  // meet, the sizes only nearly
  const k = Math.min(MAX_ZOOM, Math.max(1 / MAX_ZOOM, Math.min(to.width / from.width, to.height / from.height)))
  const tx = to.x + to.width / 2 - k * (from.x + from.width / 2)
  const ty = to.y + to.height / 2 - k * (from.y + from.height / 2)
  const panOnly = Math.abs(1 - k) < 1e-3
  // A zoom around its fixed point, or a plain pan when the size does not change
  const px = panOnly ? 0 : tx / (1 - k)
  const py = panOnly ? 0 : ty / (1 - k)
  const camera = (e: number): { s: number; x: number; y: number } => {
    if (panOnly) {
      return { s: 1, x: tx * e, y: ty * e }
    }
    const s = Math.pow(k, e)
    return { s, x: px * (1 - s), y: py * (1 - s) }
  }

  // The new view starts where the move takes it from: the inverse of the whole move applied to the target
  const end = camera(1)
  const start: Viewport = {
    x: (target.x - end.x) / end.s,
    y: (target.y - end.y) / end.s,
    zoom: target.zoom / end.s,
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

  // What is not the element dims at once
  const dim = (el: Element) => {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      el.animate([{ opacity: 1 }, { opacity: DIMMED }], { duration: 120, easing: 'ease-out', fill: 'forwards' })
    }
  }
  for (const el of copy.querySelectorAll<HTMLElement>('.react-flow__node')) {
    if (!keep.nodes.has(el.dataset['id'] ?? '')) {
      dim(el)
    }
  }
  for (const el of copy.querySelectorAll('.react-flow__edge')) {
    if (!keep.edges.has(el.getAttribute('data-id') ?? '')) {
      dim(el)
    }
  }
  for (const el of copy.querySelectorAll('.react-flow__edgelabel-renderer [data-edge-id]')) {
    if (!keep.edges.has(el.getAttribute('data-edge-id') ?? '')) {
      dim(el)
    }
  }

  setViewport(start)

  let frame = 0
  const begin = performance.now()
  const stop = () => {
    cancelAnimationFrame(frame)
    layer.remove()
    const node = closing()
    if (node) {
      node.style.opacity = ''
    }
    running.delete(domNode)
    domNode.removeEventListener('pointerdown', interrupt)
    domNode.removeEventListener('wheel', interrupt)
  }
  // the user takes over: the new view where it is
  const interrupt = () => stop()

  // Closing into a node, the old picture stays until it is nearly in its place, then the node takes over;
  // otherwise it fades over the first part of the move
  const [fadeFrom, fadeTo] = closesInto ? [0.5, 0.9] : [0.1, 0.65]
  const closing = () =>
    closesInto ? viewport.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(closesInto)}"]`) : null

  const tick = (now: number) => {
    const t = Math.min(1, (now - begin) / duration)
    const { s, x, y } = camera(easeInOut(t))
    // the old picture: from where it was, by the camera
    layer.style.transform = `translate(${x}px, ${y}px) scale(${s})`
    layer.style.opacity = String(1 - smoothstep(fadeFrom, fadeTo, t))
    const node = closing()
    if (node) {
      node.style.opacity = String(smoothstep(fadeFrom, fadeTo, t))
    }
    // the new view: from the start, by the same camera
    setViewport({
      x: s * start.x + x,
      y: s * start.y + y,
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
 * Experiment: the transition between two views with nothing in common: no camera move, the new view in its place
 * at once, the old one dissolving over it (and receding a little, unless the user asked for less motion)
 */
export function crossfadeTransition(params: {
  /** The canvas (`.react-flow`), the old view still drawn in it */
  domNode: HTMLElement
  target: Viewport
  setViewport: (viewport: Viewport) => void
}): void {
  const { domNode, target, setViewport } = params
  cancelRunning(domNode)
  const viewport = domNode.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport) {
    setViewport(target)
    return
  }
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
    } satisfies Partial<CSSStyleDeclaration>,
  )
  const copy = viewport.cloneNode(true) as HTMLElement
  for (const el of copy.querySelectorAll('[id]')) {
    el.removeAttribute('id')
  }
  layer.appendChild(copy)
  domNode.appendChild(layer)
  setViewport(target)

  const recede = prefersReducedMotion() ? {} : { transform: 'scale(0.98)' }
  const fade = layer.animate(
    [{ opacity: 1, transform: 'none' }, { opacity: 0, ...recede }],
    { duration: 220, easing: 'ease-out', fill: 'forwards' },
  )
  const stop = () => {
    fade.cancel()
    layer.remove()
    running.delete(domNode)
  }
  running.set(domNode, stop)
  fade.finished.then(stop, () => {})
}

/** How far the camera zooms in one move, in or out: further makes the eye lose the element */
const MAX_ZOOM = 5

/** How much of the old picture around the element stays, while the element is followed */
const DIMMED = 0.3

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
