import type { Rect, Viewport } from '@xyflow/system'
import type { RelationshipsBrowserTypes } from './_types'
import { ZIndexes } from '../../base/const'
import { prefersReducedMotion } from '../../likec4diagram/state/navigation-dive'

/**
 * The transition of the relationships browser to another subject:
 *
 * 1. {@link leave}: the edges are gone, everything but the element picked fades out, then the element moves
 *    to where the next layout has it, in one move with the zoom of that layout;
 * 2. the layouts (and their viewports) are swapped: the element is where it was on the screen;
 * 3. {@link enter}: everything else fades in around it, the edges last.
 *
 * The animations are on the DOM nodes, not in the state: React and XYFlow only see the swap.
 */

const FADE_OUT = 100
/** The move starts before the rest is gone completely, so the element does not hesitate */
const MOVE_DELAY = 50
const MOVE = 280
const FADE_IN = 180
/** The edges come last, when the nodes are nearly there */
const EDGES_DELAY = 110
const EDGES_FADE_IN = 120
/** Starts and lands softly: the element travels across the screen */
const MOVE_EASING = 'cubic-bezier(0.45, 0, 0.15, 1)'
/** How far the neighbours come from, out of the subject */
const ENTER_OFFSET = 20

interface Running {
  /** The canvas is faded out, and waits for the next layout */
  left: boolean
  animations: Animation[]
  cleanup: Array<() => void>
}
const running = new WeakMap<HTMLElement, Running>()

/**
 * Whether the canvas is faded out: a transition was interrupted before it had the next layout
 */
export function hasLeft(domNode: HTMLElement): boolean {
  return running.get(domNode)?.left === true
}

export interface NodeMove {
  /** Shift of the node's top left corner, in the units of the canvas */
  x: number
  y: number
  /** Around the center of the node */
  scale: number
  width: number
  height: number
}

/**
 * How to change a node drawn at `from` in one viewport to look as it does at `to` in another
 */
export function moveBetweenViewports(
  from: { rect: Rect; viewport: Viewport },
  to: { rect: Rect; viewport: Viewport },
): NodeMove {
  const scale = to.viewport.zoom / from.viewport.zoom
  // The center it goes to: on the screen, then in the units of the first viewport
  const centerX = ((to.rect.x + to.rect.width / 2) * to.viewport.zoom + to.viewport.x - from.viewport.x) /
    from.viewport.zoom
  const centerY = ((to.rect.y + to.rect.height / 2) * to.viewport.zoom + to.viewport.y - from.viewport.y) /
    from.viewport.zoom
  return {
    x: centerX - from.rect.x - to.rect.width / 2,
    y: centerY - from.rect.y - to.rect.height / 2,
    scale,
    width: to.rect.width,
    height: to.rect.height,
  }
}

const nodeElements = (domNode: HTMLElement) =>
  [...domNode.querySelectorAll<HTMLElement>('.react-flow__node')].map(el => ({ id: el.dataset['id'] ?? '', el }))

/**
 * Hides the edges, their labels and the sticky headers (they are outside of the nodes), at once. On their layers and by the visibility, that is inherited: XYFlow
 * mounts the edges anew on the way, and the layers have no box (`display: contents`) for the opacity to work
 */
const hideEdges = (domNode: HTMLElement, timing: KeyframeAnimationOptions): Animation[] =>
  [...domNode.querySelectorAll('.react-flow__edges, .likec4-edge-label-layer, .likec4-sticky-headers-layer')].map(
    layer => layer.animate({ visibility: ['hidden', 'hidden'] }, timing),
  )

/** Keeps the edges hidden for the `delay`, then fades them in */
function revealEdges(domNode: HTMLElement, delay: number): Animation[] {
  const hidden = hideEdges(domNode, { duration: delay })
  Promise.all(hidden.map(a => a.finished)).then(
    () => {
      domNode.querySelectorAll('.react-flow__edges > *, .likec4-edge-label-layer > *').forEach(el => {
        el.animate([{ opacity: 0, offset: 0 }], { duration: EDGES_FADE_IN, easing: 'ease-out' })
      })
    },
    // interrupted
    () => {},
  )
  return hidden
}

/**
 * Fades out everything but `keep`, that moves to its next place.
 * Goes on from what is on the screen, if another transition runs. The canvas stays as it is at the end,
 * until {@link enter}.
 *
 * @returns how long it takes, in ms
 */
export function leave(
  domNode: HTMLElement,
  keep: {
    nodeId: string
    from: Rect
    move: NodeMove
  } | null,
): number {
  const run: Running = {
    left: true,
    // The new animations start from the values of those under them
    animations: running.get(domNode)?.animations ?? [],
    cleanup: running.get(domNode)?.cleanup ?? [],
  }
  running.set(domNode, run)

  const fadeOut = (el: Element) =>
    run.animations.push(
      el.animate({ opacity: 0 }, { duration: FADE_OUT, easing: 'ease-out', fill: 'forwards' }),
    )

  run.animations.push(...hideEdges(domNode, { duration: FADE_OUT, fill: 'forwards' }))
  let moves = false
  for (const { id, el } of nodeElements(domNode)) {
    const inner = el.firstElementChild
    if (id !== keep?.nodeId || !(inner instanceof HTMLElement)) {
      fadeOut(el)
      continue
    }
    moves = true
    const { from, move } = keep
    run.animations.push(
      // it may be fading out
      el.animate({ opacity: 1 }, { duration: MOVE_DELAY + MOVE, fill: 'forwards' }),
      inner.animate([
        { width: `${from.width}px`, height: `${from.height}px`, offset: 0 },
        {
          width: `${move.width}px`,
          height: `${move.height}px`,
          translate: `${move.x}px ${move.y}px`,
          scale: `${move.scale}`,
        },
      ], { duration: MOVE, delay: MOVE_DELAY, easing: MOVE_EASING, fill: 'forwards' }),
    )
    // The shape takes the size of the node on the way
    for (const svg of inner.querySelectorAll(':scope > svg')) {
      svg.setAttribute('preserveAspectRatio', 'none')
      run.cleanup.push(() => svg.removeAttribute('preserveAspectRatio'))
    }
  }
  return moves ? MOVE_DELAY + MOVE : FADE_OUT
}

/**
 * A copy of the node, to dissolve over the one that takes its place: the next layout draws an element with
 * nested ones as a compound
 */
export function copyNode(domNode: HTMLElement, nodeId: string, place: Rect): HTMLElement | null {
  const node = nodeElements(domNode).find(n => n.id === nodeId)?.el
  if (!node) {
    return null
  }
  const copy = node.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-id')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  Object.assign(
    copy.style,
    {
      transform: `translate(${place.x}px, ${place.y}px)`,
      width: `${place.width}px`,
      height: `${place.height}px`,
      zIndex: `${ZIndexes.Max}`,
      pointerEvents: 'none',
    } satisfies Partial<CSSStyleDeclaration>,
  )
  return copy
}

/**
 * Ends the transition at once, whatever it has hidden is visible again
 */
export function finishRunning(domNode: HTMLElement) {
  const run = running.get(domNode)
  running.delete(domNode)
  run?.animations.forEach(a => a.cancel())
  run?.cleanup.forEach(fn => fn())
}

function start(domNode: HTMLElement, animations: Animation[], cleanup: Array<() => void> = []) {
  const run: Running = { left: false, animations, cleanup }
  running.set(domNode, run)
  Promise.all(animations.map(a => a.finished)).then(
    () => {
      if (running.get(domNode) === run) {
        finishRunning(domNode)
      }
    },
    // interrupted
    () => {},
  )
}

/**
 * Fades in the layout just rendered, call it before the browser paints it.
 * The neighbours come out of the subject, the subject itself is there already, if it is `kept`.
 *
 * @param copy dissolves over the new subject, see {@link copyNode}
 */
export function enter(
  domNode: HTMLElement,
  nodes: ReadonlyArray<RelationshipsBrowserTypes.AnyNode>,
  { kept, copy }: { kept: string | null; copy: HTMLElement | null },
): void {
  finishRunning(domNode)
  const timing = { duration: FADE_IN, easing: 'ease-out', fill: 'backwards' } as const
  const columns = new Map(nodes.map(n => [n.id, n.data.column]))
  const offsets = prefersReducedMotion()
    ? { incomers: 0, subjects: 0, outgoers: 0 }
    : { incomers: ENTER_OFFSET, subjects: 0, outgoers: -ENTER_OFFSET }

  const animations = nodeElements(domNode).flatMap(({ id, el }) => {
    if (id === kept) {
      return []
    }
    const offset = offsets[columns.get(id) ?? 'subjects']
    return el.animate({ opacity: [0, 1], translate: [`${offset}px 0px`, '0px 0px'] }, timing)
  })
  animations.push(...revealEdges(domNode, EDGES_DELAY))
  const viewport = copy && domNode.querySelector('.react-flow__viewport')
  if (viewport) {
    viewport.append(copy)
    animations.push(copy.animate({ opacity: [1, 0] }, { ...timing, fill: 'both' }))
  }
  start(domNode, animations, copy ? [() => copy.remove()] : [])
}

/**
 * The same subject in another layout (of another scope, or after the model has changed): the nodes that stay
 * glide to their new places, the new ones fade in. Call it before the browser paints the new layout.
 *
 * @param shifts where the nodes were, from where they are now
 */
export function glide(domNode: HTMLElement, shifts: ReadonlyMap<string, { x: number; y: number }>): void {
  const isStill = ({ x, y }: { x: number; y: number }) => Math.abs(x) < 0.5 && Math.abs(y) < 0.5
  let changed = false
  const { animations = [], cleanup = [] } = running.get(domNode) ?? {}
  for (const { id, el } of nodeElements(domNode)) {
    const shift = shifts.get(id)
    if (shift && isStill(shift)) {
      continue
    }
    changed = true
    animations.push(
      shift
        ? el.animate({ translate: [`${shift.x}px ${shift.y}px`, '0px 0px'] }, { duration: MOVE, easing: MOVE_EASING })
        : el.animate([{ opacity: 0, offset: 0 }], { duration: FADE_IN, easing: 'ease-out' }),
    )
  }
  if (changed) {
    animations.push(...revealEdges(domNode, MOVE))
  }
  start(domNode, animations, cleanup)
}
