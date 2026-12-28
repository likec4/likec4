import { type RefObject, useEffect, useState } from 'react'

/**
 * Whether a panel still shows its content: while it is open, and on its way out until its transitions end.
 * Without it the panel is empty at once, and what leaves is a blank box.
 *
 * @param ref the panel, its transitions are the ones to wait for
 */
export function useLingering(open: boolean, ref: RefObject<HTMLElement | null>): boolean {
  const [lingers, setLingers] = useState(open)
  if (open && !lingers) {
    setLingers(true)
  }

  useEffect(() => {
    if (open) {
      return
    }
    let reopened = false
    const leaving = ref.current?.getAnimations() ?? []
    void Promise.allSettled(leaving.map(a => a.finished)).then(() => {
      if (!reopened) {
        setLingers(false)
      }
    })
    return () => {
      reopened = true
    }
  }, [open, ref])

  return open || lingers
}
