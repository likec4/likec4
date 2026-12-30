import { useEffect, useEffectEvent } from 'react'

/**
 * Closes a popover on Escape wherever the focus is.
 *
 * Mantine closes it only from inside of its dropdown. Where the dropdown takes no focus, nothing else would:
 * what holds the popover (an overlay, a layer of the host app) leaves Escape to it while it is open,
 * see `isEscapeForPopover`.
 */
export function useCloseOnEscape(opened: boolean, close: () => void) {
  const onEscape = useEffectEvent(close)
  useEffect(() => {
    if (!opened) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscape()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [opened])
}
