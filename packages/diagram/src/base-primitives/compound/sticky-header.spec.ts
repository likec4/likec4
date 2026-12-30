// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { HEADER_HEIGHT, stickyHeader } from './sticky-header'

const viewport = { x: 0, y: 0, width: 1000, height: 800 }
const TOP = 50

describe('stickyHeader', () => {
  it('stays in place when the compound is in the view', () => {
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 300 }, viewport, TOP, 1)).toBeNull()
  })

  it('stays in place when only the bottom is out of the view', () => {
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 3000 }, viewport, TOP, 1)).toBeNull()
  })

  it('ignores compounds out of the view', () => {
    expect(stickyHeader({ x: 1000, y: 100, width: 300, height: 300 }, viewport, TOP, 1)).toBeNull()
    expect(stickyHeader({ x: -300, y: 100, width: 300, height: 300 }, viewport, TOP, 1)).toBeNull()
    expect(stickyHeader({ x: 100, y: 800, width: 300, height: 300 }, viewport, TOP, 1)).toBeNull()
    expect(stickyHeader({ x: 100, y: -300, width: 300, height: 300 }, viewport, TOP, 1)).toBeNull()
  })

  it('takes the visible width of a wide compound', () => {
    expect(stickyHeader({ x: -500, y: 100, width: 5000, height: 300 }, viewport, TOP, 1)).toEqual({
      x: 0,
      y: 100,
      width: 1000,
      scale: 1,
      hiddenTop: 0,
      isOverContent: false,
    })
  })

  it('sticks to the top line in a tall compound', () => {
    expect(stickyHeader({ x: 100, y: -500, width: 300, height: 5000 }, viewport, TOP, 1)).toEqual({
      x: 100,
      y: TOP,
      width: 300,
      scale: 1,
      hiddenTop: 0,
      isOverContent: true,
    })
  })

  it('leaves the view whole, together with the bottom of the compound', () => {
    expect(stickyHeader({ x: 100, y: -500, width: 300, height: 560 }, viewport, TOP, 1)).toMatchObject({
      y: 60 - HEADER_HEIGHT,
      hiddenTop: 0,
    })
    expect(stickyHeader({ x: 100, y: -500, width: 300, height: 510 }, viewport, TOP, 1)).toMatchObject({
      y: 10 - HEADER_HEIGHT,
      hiddenTop: 0,
    })
  })

  it('never leaves the compound sideways', () => {
    const left = stickyHeader({ x: -290, y: 100, width: 300, height: 300 }, viewport, TOP, 1)!
    expect(left.x + left.width).toBe(10)
    expect(left.width).toBeGreaterThan(10)

    const right = stickyHeader({ x: 990, y: 100, width: 300, height: 300 }, viewport, TOP, 1)!
    expect(right.x).toBe(990)
    expect(right.width).toBe(left.width)
  })

  describe('when zoomed in', () => {
    const at = (y: number) => stickyHeader({ x: 100, y, width: 300, height: 5000 }, viewport, TOP, 3)!

    it('does not grow over the content', () => {
      expect(at(-500)).toMatchObject({ y: TOP, scale: 1 / 3 })
    })

    it('shrinks while its own place goes above the line', () => {
      expect(at(TOP - 9)).toMatchObject({ y: TOP, scale: (HEADER_HEIGHT - 9) / HEADER_HEIGHT })
    })

    it('keeps its size at its own place', () => {
      expect(stickyHeader({ x: -500, y: 100, width: 5000, height: 300 }, viewport, TOP, 3)).toMatchObject({
        y: 100,
        scale: 1,
        isOverContent: false,
      })
    })
  })

  describe('with a nested compound', () => {
    const parent = { x: -100, y: -500, width: 1200, height: 5000 }
    const withNested = (y: number, { x = 100, width = 800, height = 1000 } = {}) =>
      stickyHeader(parent, viewport, TOP, 1, [{ x, y, width, height }])

    it('stays until the nested header comes', () => {
      expect(withNested(TOP + HEADER_HEIGHT)).toMatchObject({ y: TOP, hiddenTop: 0 })
    })

    it('is pushed out by the nested header', () => {
      expect(withNested(TOP + HEADER_HEIGHT - 10)).toMatchObject({ y: TOP - 10, hiddenTop: 10 })
      expect(withNested(TOP)).toMatchObject({ hiddenTop: HEADER_HEIGHT })
      expect(withNested(TOP - 500)).toMatchObject({ hiddenTop: HEADER_HEIGHT })
    })

    it('is uncovered when the nested compound leaves the view', () => {
      expect(withNested(TOP + 10 - 1000)).toMatchObject({ y: TOP, hiddenTop: 10 })
      expect(withNested(TOP - 1000)).toMatchObject({ y: TOP, hiddenTop: 0 })
    })

    it('leaves the view below the nested header', () => {
      const bottom = TOP + 10
      const nested = { x: 100, y: -400, width: 800, height: bottom - 30 + 400 }
      expect(stickyHeader({ ...parent, height: bottom + 500 }, viewport, TOP, 1, [nested])).toMatchObject({
        y: bottom - HEADER_HEIGHT,
        hiddenTop: HEADER_HEIGHT - 30,
      })
      expect(stickyHeader(nested, viewport, TOP, 1)).toMatchObject({ y: bottom - 30 - HEADER_HEIGHT, hiddenTop: 0 })
    })

    it('takes the space between two nested compounds', () => {
      const leaving = { x: 100, y: -400, width: 800, height: 400 + TOP + 10 }
      const coming = { x: 100, y: TOP + 30, width: 800, height: 400 }
      const header = stickyHeader(parent, viewport, TOP, 1, [leaving, coming])!
      expect(header.y + header.hiddenTop).toBe(TOP + 10)
      expect(header.y + HEADER_HEIGHT).toBe(TOP + 30)
    })

    it('stays when the nested compound is only at the side of the view', () => {
      expect(withNested(TOP - 500, { x: 600, width: 400 })).toMatchObject({ y: TOP, hiddenTop: 0 })
    })

    it.each([
      { side: 'right', x: 990, nestedX: 1010 },
      { side: 'left', x: -290, nestedX: -150 },
    ])('stays when the nested compound is out of the view on the $side', ({ x, nestedX }) => {
      const nested = { x: nestedX, y: -400, width: 140, height: 1000 }
      expect(stickyHeader(nested, viewport, TOP, 1)).toBeNull()
      expect(stickyHeader({ x, y: -500, width: 300, height: 5000 }, viewport, TOP, 1, [nested]))
        .toMatchObject({ y: TOP, hiddenTop: 0 })
    })
  })
})
