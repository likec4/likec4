/**
 * Silence that ends a gesture, in ms: wheel events have no start and end of their own,
 * and the momentum of a trackpad keeps them coming after the fingers are lifted
 */
export const GESTURE_GAP = 150

/**
 * How long a started swipe waits for the next event, in ms. Longer than {@link GESTURE_GAP}:
 * slow fingers send an event only when they have gone the next px
 */
export const SWIPE_HOLD = 300

/** How far a swipe goes to count, in px */
export const SWIPE_DISTANCE = 160

/**
 * The way that shows where the fingers go, in px. A single event does not: slow ones are 1px, and half of them drift.
 * The panel does not move yet
 */
const SLACK = 12

/** How far a panel gives way before it lets go, in px */
export const MAX_PULL = 40

/** Fingers this fast throw the panel away, whatever the distance, in px per ms */
export const FLICK_VELOCITY = 2

/** The last events that tell the velocity, in ms */
const VELOCITY_WINDOW = 80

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
 * - `done`: it went far or fast enough, `velocity` is in px per ms. Nothing more until the gesture ends
 */
export type SwipeStep =
  | { type: 'none' }
  | { type: 'move'; distance: number }
  | { type: 'done'; velocity: number }

/**
 * Finds a horizontal swipe with two fingers in the wheel events of a trackpad.
 *
 * @param direction sign of `deltaX` of the swipe: 1 when the fingers go left, -1 when they go right
 *   (with the natural scroll direction, the default of macOS)
 */
export function createSwipe(direction: 1 | -1) {
  /**
   * - `idle`: not clear yet where the fingers go
   * - `swiping`: they go our way, and small drifts do not matter any more
   * - `blocked`: the rest of the gesture is not ours
   */
  let state: 'idle' | 'swiping' | 'blocked' = 'idle'
  let distance = 0
  let drift = 0
  let lastTime = Number.NEGATIVE_INFINITY
  let recent: Array<{ time: number; step: number }> = []

  const none = (next: 'idle' | 'blocked' = 'idle'): SwipeStep => {
    state = next
    distance = 0
    drift = 0
    recent = []
    return { type: 'none' }
  }

  const velocity = (): number => {
    const [first, ...rest] = recent
    const last = rest.at(-1)
    // two events may be a wheel that tilts
    if (!first || !last || rest.length < 2 || last.time <= first.time) {
      return 0
    }
    return rest.reduce((sum, { step }) => sum + step, 0) / (last.time - first.time)
  }

  /**
   * @param canScroll whether something under the pointer scrolls that way: then the whole gesture is its scroll,
   *   also after it comes to its end
   */
  return (event: SwipeEvent, canScroll: () => boolean): SwipeStep => {
    const time = event.timeStamp
    if (time - lastTime > (state === 'swiping' ? SWIPE_HOLD : GESTURE_GAP)) {
      none()
    }
    lastTime = time

    const step = event.deltaX * direction
    switch (true) {
      case state === 'blocked':
        return none('blocked')
      // a pinch (`ctrlKey`), or the wheel of a mouse
      case event.ctrlKey || event.shiftKey || event.deltaMode !== 0:
      // the fingers are back where they started
      case state === 'swiping' && step <= 0 && distance === 0:
        return none()
    }

    distance += Math.min(step, MAX_STEP)
    drift += event.deltaY
    recent = [...recent.filter(e => time - e.time <= VELOCITY_WINDOW), { time, step }]

    if (state === 'idle') {
      const isSwipe = distance > 0 && distance >= 2 * Math.abs(drift)
      if (isSwipe && canScroll()) {
        return none('blocked')
      }
      if (Math.max(Math.abs(distance), Math.abs(drift)) < SLACK) {
        return isSwipe ? { type: 'move', distance } : { type: 'none' }
      }
      if (!isSwipe) {
        // a scroll, but the same fingers may start a swipe after it
        return none()
      }
      state = 'swiping'
    }

    distance = Math.max(0, distance)
    if (Math.abs(drift) > distance + SLACK) {
      return none()
    }

    const speed = velocity()
    if (distance >= SWIPE_DISTANCE || speed >= FLICK_VELOCITY) {
      none('blocked')
      return { type: 'done', velocity: speed }
    }
    return { type: 'move', distance }
  }
}
