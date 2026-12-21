/**
 * Checks if the event comes from inside the search overlay (marked with `data-likec4-search`).
 *
 * Search can be opened on top of overlays and the diagram (e.g. by clicking a tag or metadata
 * in element details). Global hotkey handlers must leave such events to the search:
 * Escape closes the search, arrows move the caret in the search input.
 *
 * Uses `composedPath`, as the diagram may be rendered in a shadow root.
 */
export function isEventFromSearch(event: Pick<Event, 'composedPath'>): boolean {
  return event.composedPath().some(target =>
    'dataset' in target && (target as HTMLElement).dataset['likec4Search'] === 'true'
  )
}

/**
 * Checks if an Escape is for an open Mantine popover (a dropdown, a picker) rather than for what holds it.
 *
 * The popover closes on Escape itself: from inside its dropdown, or with a listener of its own
 * (as the picker of the relationship details does, its dropdown taking no focus). A global handler in the capture leaves Escape to it then,
 * while any popover is open in the document (or the shadow root) of the event.
 *
 * Uses `composedPath`, as the diagram may be rendered in a shadow root.
 */
export function isEscapeForPopover(event: Pick<Event, 'composedPath'>): boolean {
  const [target] = event.composedPath()
  if (!target || !('getRootNode' in target)) {
    return false
  }
  const root = (target as Node).getRootNode()
  return 'querySelector' in root
    && (root as ParentNode).querySelector('[data-mantine-escape-popover]') !== null
}
