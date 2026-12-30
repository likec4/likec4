import { isEscapeForPopover } from '@likec4/diagram/custom'

/**
 * What an Escape is offered to.
 * @returns false to pass it on, to the one before; anything else takes it
 */
export type EscapeHandler = (event: KeyboardEvent) => boolean | void

/**
 * What lies over what in the shell, from the bottom. An Escape goes to the topmost level first,
 * whenever its handlers were added: the diagram adds its own again each time its canvas comes back
 * (another tab is shown), and must not get over an inspector that was open all along
 */
const LEVELS = ['diagram', 'doc', 'inspector', 'relationships', 'overlay'] as const

export type EscapeLevel = typeof LEVELS[number]

export interface EscapeStack {
  /**
   * Adds a handler on top of its level: it gets the next Escape, before those added earlier.
   * @param level `overlay` by default
   * @returns removes it, from wherever it is by then: the one before gets the Escape again
   */
  push(handler: EscapeHandler, level?: EscapeLevel): () => void
}

/**
 * One listener for all that Escape closes, so that one press closes one thing: the topmost.
 * It listens in the capture phase, before any handler of the page, and stops an Escape that was taken.
 *
 * Left alone, as if the stack was not there:
 * - an Escape for an open popover (a menu, a dropdown): it closes itself
 * - one that ends a composition (IME)
 * - one from where the user types, or from a dialog, unless an `overlay` takes it: the field may clear itself
 */
export function createEscapeStack(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>): EscapeStack {
  const levels: Record<EscapeLevel, Array<{ handler: EscapeHandler }>> = {
    diagram: [],
    doc: [],
    inspector: [],
    relationships: [],
    overlay: [],
  }
  const isEmpty = () => LEVELS.every(level => levels[level].length === 0)

  const onKeyDown = (e: Event) => {
    const event = e as KeyboardEvent
    if (event.key !== 'Escape' || event.isComposing || isEscapeForPopover(event)) {
      return
    }
    const offeredTo = isFromField(event) ? levels.overlay : LEVELS.flatMap(level => levels[level])
    // a copy: a handler may remove itself, or add another
    const taken = [...offeredTo].reverse().some(({ handler }) => handler(event) !== false)
    if (taken) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  return {
    push: (handler, level = 'overlay') => {
      if (isEmpty()) {
        target.addEventListener('keydown', onKeyDown, { capture: true })
      }
      const entry = { handler }
      levels[level].push(entry)
      return () => {
        const index = levels[level].indexOf(entry)
        if (index < 0) {
          return
        }
        levels[level].splice(index, 1)
        if (isEmpty()) {
          target.removeEventListener('keydown', onKeyDown, { capture: true })
        }
      }
    },
  }
}

const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=dialog], [role=menu]'

function isFromField(event: Event): boolean {
  const target = event.target
  return target !== null && 'closest' in target && (target as Element).closest(FIELD) !== null
}

/**
 * The one of the page: components add to it with `useEscape`, the diagrams of the shell with their hotkey actor
 */
export const escapeStack: EscapeStack = createEscapeStack(document)
