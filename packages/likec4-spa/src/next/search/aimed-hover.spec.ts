import { describe, expect, it } from 'vitest'
import { aimsAt } from './aimed-hover'

/** The preview: to the right of the rows, as tall as the list */
const preview = { left: 500, top: 100, bottom: 700 }

describe('aimsAt', () => {
  const apex = { x: 200, y: 300 }

  it('is the way to the right, over the rows next to the one left', () => {
    // a row below, a third of the way made
    expect(aimsAt(apex, { x: 300, y: 344 }, preview)).toBe(true)
    // two rows above, most of the way made
    expect(aimsAt(apex, { x: 450, y: 212 }, preview)).toBe(true)
  })

  it('is not the way down or up the rows, with a drift to the right', () => {
    expect(aimsAt(apex, { x: 200, y: 344 }, preview)).toBe(false)
    expect(aimsAt(apex, { x: 210, y: 344 }, preview)).toBe(false)
    // close to the target too, where the triangle is wide
    const close = { x: 450, y: 300 }
    expect(aimsAt(close, { x: 458, y: 344 }, preview)).toBe(false)
    expect(aimsAt(close, { x: 470, y: 256 }, preview)).toBe(false)
    expect(aimsAt(close, { x: 495, y: 344 }, preview)).toBe(true)
  })

  it('is not the way back to the left, or past the target', () => {
    expect(aimsAt(apex, { x: 150, y: 300 }, preview)).toBe(false)
    expect(aimsAt(apex, { x: 520, y: 300 }, preview)).toBe(false)
  })

  it('is not the way outside of the edge of the target', () => {
    const low = { x: 200, y: 650 }
    expect(aimsAt(low, { x: 490, y: 690 }, preview)).toBe(true)
    expect(aimsAt(low, { x: 490, y: 710 }, preview)).toBe(false)
  })

  it('has no way to a target that is not on the right', () => {
    expect(aimsAt({ x: 600, y: 300 }, { x: 650, y: 300 }, preview)).toBe(false)
  })
})
