import { type MouseEvent, type RefObject, useEffect, useRef } from 'react'

/** How long the pointer rests on a row on its way to the preview before the row becomes active, in milliseconds */
const REST = 200

interface Point {
  readonly x: number
  readonly y: number
}

/**
 * Whether the pointer heads for what is on the right: the point is in the triangle of where the pointer left
 * from (the apex) and the left edge of the target, from its top to its bottom, and it went more to the right
 * than up or down. Without the latter a pointer that goes down the rows close to a tall target is on its way
 * to it with any drift to the right, and the rows become active late
 */
export function aimsAt(apex: Point, point: Point, target: { left: number; top: number; bottom: number }): boolean {
  const way = target.left - apex.x
  if (way <= 0 || point.x <= apex.x || point.x >= target.left) {
    return false
  }
  if (Math.abs(point.y - apex.y) > point.x - apex.x) {
    return false
  }
  // how much of the way is made: the triangle is that much open
  const made = (point.x - apex.x) / way
  const top = apex.y + (target.top - apex.y) * made
  const bottom = apex.y + (target.bottom - apex.y) * made
  return point.y >= top && point.y <= bottom
}

/**
 * The pointer makes the row under it the active one, but not on its way to the preview of the active row:
 * it crosses the rows next to it there, and the preview would change under it (a safe triangle, as a menu
 * has to its submenu). A row it rests on becomes active all the same.
 *
 * @param active the active row
 * @param target what the pointer heads for, beside the rows on their right; nothing is safe while it is hidden
 * @returns `over` for the pointer moving over a row (the active one too), `leave` for the pointer leaving the rows
 */
export function useAimedHover({ active, onHover, target }: {
  active: number
  onHover: (index: number) => void
  target: RefObject<HTMLElement | null>
}): {
  over: (event: MouseEvent, index: number) => void
  leave: () => void
} {
  // where the pointer was last on the active row
  const apex = useRef<(Point & { index: number }) | null>(null)
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(resting.current), [])

  return {
    over: (event, index) => {
      clearTimeout(resting.current)
      const point = { x: event.clientX, y: event.clientY, index }
      if (index === active) {
        apex.current = point
        return
      }
      const from = apex.current
      const rect = target.current?.getBoundingClientRect()
      const activate = () => {
        apex.current = point
        onHover(index)
      }
      // the keys may have moved the active row since: the pointer did not leave from it
      if (from?.index === active && rect && rect.width > 0 && aimsAt(from, point, rect)) {
        resting.current = setTimeout(activate, REST)
        return
      }
      activate()
    },
    leave: () => {
      clearTimeout(resting.current)
      apex.current = null
    },
  }
}
