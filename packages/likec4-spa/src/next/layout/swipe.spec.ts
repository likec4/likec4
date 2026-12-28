import { describe, expect, it, vi } from 'vitest'
import { type SwipeEvent, createSwipe, GESTURE_GAP, MAX_PULL, pull, SWIPE_DISTANCE, SWIPE_HOLD } from './swipe'

/** Sends events 16ms apart, returns what each of them was */
function setup(direction: 1 | -1 = 1) {
  const swipe = createSwipe(direction)
  let timeStamp = 0
  const canScroll = vi.fn<() => boolean>(() => false)
  return {
    canScroll,
    wait: (ms: number) => void (timeStamp += ms),
    send: (deltaX: number, props: Partial<SwipeEvent> = {}) => {
      timeStamp += 16
      return swipe(
        { deltaX, deltaY: 0, deltaMode: 0, ctrlKey: false, shiftKey: false, timeStamp, ...props },
        canScroll,
      )
    },
  }
}

const none = { type: 'none' }

describe('createSwipe', () => {
  it('is done after the distance, once per gesture', () => {
    const { send, wait } = setup()
    const steps = Array.from({ length: 8 }, () => send(20))
    expect(steps.slice(0, -1)).toEqual([20, 40, 60, 80, 100, 120, 140].map(distance => ({ type: 'move', distance })))
    expect(steps.at(-1)).toEqual({ type: 'done', velocity: 1.25 })
    // the momentum
    expect([send(40), send(40), send(40), send(40)]).toEqual([none, none, none, none])
    wait(GESTURE_GAP)
    expect(send(30)).toEqual({ type: 'move', distance: 30 })
  })

  it('is done at once when the fingers are fast', () => {
    const { send } = setup()
    expect([send(10), send(40), send(80)]).toEqual([
      { type: 'move', distance: 10 },
      { type: 'move', distance: 50 },
      { type: 'done', velocity: 120 / 32 },
    ])
    expect(send(80)).toEqual(none)
  })

  it('takes only the last events for the velocity', () => {
    const { send, wait } = setup()
    send(10)
    send(10)
    wait(100)
    // fast, but there is one more event to come
    expect([send(40), send(40)].map(s => s.type)).toEqual(['move', 'move'])
    expect(send(40).type).toBe('done')
  })

  it('takes only its own direction', () => {
    expect(setup(1).send(-30)).toEqual(none)
    expect(setup(-1).send(30)).toEqual(none)
    expect(setup(-1).send(-30)).toEqual({ type: 'move', distance: 30 })
  })

  it('goes back with the fingers', () => {
    const { send } = setup()
    send(40)
    expect(send(-15)).toEqual({ type: 'move', distance: 25 })
    expect(send(-40)).toEqual({ type: 'move', distance: 0 })
    expect(send(-40)).toEqual(none)
  })

  it('starts over after a pause', () => {
    const { send, wait } = setup()
    send(40)
    send(40)
    wait(SWIPE_HOLD)
    expect(send(40)).toEqual({ type: 'move', distance: 40 })
  })

  it('does not stop when slow fingers drift', () => {
    const { send } = setup()
    const steps = Array.from({ length: 10 }, () => [
      send(2),
      send(1, { deltaY: 1 }),
      send(0, { deltaY: -1 }),
      send(1, { deltaY: -1 }),
      send(1, { deltaY: 1 }),
    ]).flat()
    const distances = steps.map(step => step.type === 'move' ? step.distance : step.type)
    expect(distances).toEqual(distances.toSorted((a, b) => Number(a) - Number(b)))
    expect(distances.at(-1)).toBe(50)
  })

  it('waits for slow fingers', () => {
    const { send, wait } = setup()
    send(40)
    wait(GESTURE_GAP + 50)
    expect(send(1)).toEqual({ type: 'move', distance: 41 })
  })

  it('is not a vertical scroll that drifts', () => {
    const { send } = setup()
    const steps = Array.from({ length: 20 }, () => [send(3, { deltaY: 10 }), send(1, { deltaY: 2 })]).flat()
    expect(steps).toEqual(steps.map(() => none))
    // and the same fingers can start a swipe after it
    expect(send(20)).toEqual({ type: 'move', distance: 20 })
  })

  it('gives up when the fingers turn to scroll', () => {
    const { send } = setup()
    send(20)
    expect(send(0, { deltaY: 20 })).toEqual({ type: 'move', distance: 20 })
    expect(send(0, { deltaY: 20 })).toEqual(none)
    expect(send(0, { deltaY: 20 })).toEqual(none)
  })

  it('is not a pinch or a mouse wheel', () => {
    const { send } = setup()
    expect(send(40, { ctrlKey: true })).toEqual(none)
    expect(send(40, { shiftKey: true })).toEqual(none)
    expect(send(3, { deltaMode: 1 })).toEqual(none)
  })

  it('is not done with one jump', () => {
    expect(setup().send(500)).toEqual({ type: 'move', distance: 40 })
  })

  it('leaves the gesture to what scrolls under the pointer, also when that comes to its end', () => {
    const { send, wait, canScroll } = setup()
    canScroll.mockReturnValueOnce(true)
    expect([send(40), send(40), send(40), send(40)]).toEqual([none, none, none, none])
    wait(GESTURE_GAP)
    expect(send(40)).toEqual({ type: 'move', distance: 40 })
  })
})

describe('pull', () => {
  it('resists more the further the fingers go', () => {
    const steps = [40, 80, 120, 160].map((to) => pull(to) - pull(to - 28))
    expect(steps).toEqual(steps.toSorted((a, b) => b - a))
    expect(pull(80)).toBeLessThan(80 / 2)
  })

  it('stays put at the start, and gives way up to its limit', () => {
    expect(pull(0)).toBe(0)
    expect(pull(10)).toBe(0)
    expect(pull(SWIPE_DISTANCE)).toBe(MAX_PULL)
    expect(pull(SWIPE_DISTANCE * 2)).toBe(MAX_PULL)
  })
})
