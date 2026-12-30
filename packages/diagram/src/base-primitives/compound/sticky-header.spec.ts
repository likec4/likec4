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
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 300 }, viewport, TOP)).toBeNull()
  })

  it('stays in place when only the bottom is out of the view', () => {
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 3000 }, viewport, TOP)).toBeNull()
  })

  it('ignores compounds out of the view', () => {
    expect(stickyHeader({ x: 1000, y: 100, width: 300, height: 300 }, viewport, TOP)).toBeNull()
    expect(stickyHeader({ x: -300, y: 100, width: 300, height: 300 }, viewport, TOP)).toBeNull()
    expect(stickyHeader({ x: 100, y: 800, width: 300, height: 300 }, viewport, TOP)).toBeNull()
    expect(stickyHeader({ x: 100, y: -300, width: 300, height: 300 }, viewport, TOP)).toBeNull()
  })

  it('takes the visible width of a wide compound', () => {
    expect(stickyHeader({ x: -500, y: 100, width: 5000, height: 300 }, viewport, TOP)).toEqual({
      x: 0,
      y: 100,
      width: 1000,
      isOverContent: false,
    })
  })

  it('sticks to the top line in a tall compound', () => {
    expect(stickyHeader({ x: 100, y: -500, width: 300, height: 5000 }, viewport, TOP)).toEqual({
      x: 100,
      y: TOP,
      width: 300,
      isOverContent: true,
    })
  })

  it('leaves the view together with the bottom of the compound', () => {
    expect(stickyHeader({ x: 100, y: -500, width: 300, height: 530 }, viewport, TOP)).toMatchObject({
      y: 30 - HEADER_HEIGHT,
      isOverContent: true,
    })
  })

  it('never leaves the compound sideways', () => {
    const left = stickyHeader({ x: -290, y: 100, width: 300, height: 300 }, viewport, TOP)!
    expect(left.x + left.width).toBe(10)
    expect(left.width).toBeGreaterThan(10)

    const right = stickyHeader({ x: 990, y: 100, width: 300, height: 300 }, viewport, TOP)!
    expect(right.x).toBe(990)
    expect(right.width).toBe(left.width)
  })
})
