import { useKeepSelectionHighlighted } from './selection-highlight'

/**
 * While mounted, keeps the diagram dimmed around what is selected.
 * A component of its own, so the list beside it does not render with the selection
 */
export function KeepSelectionHighlighted(): null {
  useKeepSelectionHighlighted()
  return null
}
