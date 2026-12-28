/**
 * Silence that ends a gesture, in ms: wheel events have no start and end of their own,
 * and the momentum of a trackpad keeps them coming after the fingers are lifted
 */
export const GESTURE_GAP = 150

/** How far a swipe goes to count, in px */
export const SWIPE_DISTANCE = 160

/** The first px of a swipe move nothing, so a scroll that drifts does not shake the panel */
const SLACK = 12

/** How far a panel gives way before it lets go, in px */
export const MAX_PULL = 40

/** The most that one event adds: a single jump (a wheel that tilts) is not a swipe */
const MAX_STEP = 40

/**
 * How far the panel moves when the fingers went `distance` px: it resists, more and more up to {@link MAX_PULL}.
 * Past {@link SWIPE_DISTANCE} the swipe is done, and the panel goes away at once
 */
export function pull(distance: number): number {
  const progress = Math.min(1, Math.max(0, (distance - SLACK) / (SWIPE_DISTANCE - SLACK)))
  return MAX_PULL * (1 - (1 - progress) ** 2)
}

export type SwipeEvent = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'ctrlKey' | 'shiftKey' | 'timeStamp'>

/**
 * What an event is to the swipe:
 * - `none`: not a part of it, the event is for others
 * - `move`: the swipe goes on, `distance` px so far
 * - `done`: it went far enough. Nothing more until the gesture ends
 */
export type SwipeStep =
  | { type: 'none' }
  | { type: 'move'; distance: number }
  | { type: 'done' }

/**
 * Finds a horizontal swipe with two fingers in the wheel events of a trackpad.
 *
 * @param direction sign of `deltaX` of the swipe: 1 when the fingers go left, -1 when they go right
 *   (with the natural scroll direction, the default of macOS)
 */
export function createSwipe(direction: 1 | -1) {
  let distance = 0
  let lastTime = Number.NEGATIVE_INFINITY
  let blocked = false

  const none = (): SwipeStep => {
    distance = 0
    return { type: 'none' }
  }

  /**
   * @param canScroll whether something under the pointer scrolls that way: then the whole gesture is its scroll,
   *   also after it comes to its end
   */
  return (event: SwipeEvent, canScroll: () => boolean): SwipeStep => {
    if (event.timeStamp - lastTime > GESTURE_GAP) {
      distance = 0
      blocked = false
    }
    lastTime = event.timeStamp

    const step = event.deltaX * direction
    switch (true) {
      case blocked:
      // a pinch (`ctrlKey`), or the wheel of a mouse
      case event.ctrlKey || event.shiftKey || event.deltaMode !== 0:
      // a vertical scroll that drifts
      case Math.abs(step) < 2 * Math.abs(event.deltaY):
      // the other way, and there is nothing to take back
      case step <= 0 && distance === 0:
        return none()
      case step > 0 && canScroll():
        blocked = true
        return none()
    }

    distance = Math.max(0, distance + Math.min(step, MAX_STEP))
    if (distance >= SWIPE_DISTANCE) {
      distance = 0
      blocked = true
      return { type: 'done' }
    }
    return { type: 'move', distance }
  }
}
