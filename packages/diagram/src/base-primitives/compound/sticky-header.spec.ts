// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { HEADER_HEIGHT, stickyHeader } from './sticky-header'

const viewport = { x: 0, y: 0, width: 1000, height: 800 }

describe('stickyHeader', () => {
  it('stays in place when the compound is in the view', () => {
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 300 }, viewport)).toBeNull()
  })

  it('stays in place when only the bottom is out of the view', () => {
    expect(stickyHeader({ x: 100, y: 100, width: 300, height: 3000 }, viewport)).toBeNull()
  })

  it('ignores compounds out of the view', () => {
    expect(stickyHeader({ x: 1000, y: 100, width: 300, height: 300 }, viewport)).toBeNull()
    expect(stickyHeader({ x: -300, y: 100, width: 300, height: 300 }, viewport)).toBeNull()
    expect(stickyHeader({ x: 100, y: 800, width: 300, height: 300 }, viewport)).toBeNull()
    expect(stickyHeader({ x: 100, y: -300, width: 300, height: 300 }, viewport)).toBeNull()
  })

  it('takes the visible width of a wide compound', () => {
    expect(stickyHeader({ x: -500, y: 100, width: 5000, height: 300 }, viewport)).toEqual({
      x: 0,
      y: 100,
      width: 1000,
    })
  })

  it('stays at the top of the compound, and leaves the view with it', () => {
    const compound = { x: -500, width: 5000, height: 5000 }
    expect(stickyHeader({ ...compound, y: 1 - HEADER_HEIGHT }, viewport)).toMatchObject({ y: 1 - HEADER_HEIGHT })
    expect(stickyHeader({ ...compound, y: -HEADER_HEIGHT }, viewport)).toBeNull()
  })

  it('stays in place in a tall compound that is not wider than the view', () => {
    expect(stickyHeader({ x: 100, y: -20, width: 300, height: 5000 }, viewport)).toBeNull()
  })

  it('never leaves the compound sideways', () => {
    const left = stickyHeader({ x: -290, y: 100, width: 300, height: 300 }, viewport)!
    expect(left.x + left.width).toBe(10)
    expect(left.width).toBeGreaterThan(10)

    const right = stickyHeader({ x: 990, y: 100, width: 300, height: 300 }, viewport)!
    expect(right.x).toBe(990)
    expect(right.width).toBe(left.width)
  })
})
