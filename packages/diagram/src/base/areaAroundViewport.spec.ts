// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { areaAroundViewport, isInArea } from './areaAroundViewport'

const state = (x: number, y: number, zoom: number) => ({
  transform: [x, y, zoom] as [number, number, number],
  width: 1000,
  height: 800,
})

describe('areaAroundViewport', () => {
  it('is null until the size is known', () => {
    expect(areaAroundViewport({ ...state(0, 0, 1), width: 0 })).toBeNull()
  })

  it('covers the viewport with a margin at any position and zoom', () => {
    for (const zoom of [0.05, 0.19, 0.37, 1, 1.3, 3]) {
      for (const [x, y] of [[0, 0], [-12345, 678], [333, -98765]] as const) {
        const area = areaAroundViewport(state(x, y, zoom))!
        const left = -x / zoom, top = -y / zoom, width = 1000 / zoom, height = 800 / zoom
        expect(area.x).toBeLessThanOrEqual(left - width * 0.25)
        expect(area.y).toBeLessThanOrEqual(top - height * 0.25)
        expect(area.x + area.width).toBeGreaterThanOrEqual(left + width * 1.5)
        expect(area.y + area.height).toBeGreaterThanOrEqual(top + height * 1.5)
      }
    }
  })

  it('does not change on small moves', () => {
    expect(areaAroundViewport(state(-110, -110, 1))).toEqual(areaAroundViewport(state(-190, -180, 1)))
    expect(areaAroundViewport(state(-110, -110, 1))).not.toEqual(areaAroundViewport(state(-510, -110, 1)))
  })
})

it('isInArea checks intersection', () => {
  const area = { x: 0, y: 0, width: 100, height: 100 }
  expect(isInArea(area, { x: 90, y: 90, width: 50, height: 50 })).toBe(true)
  expect(isInArea(area, { x: -10, y: -10, width: 500, height: 500 })).toBe(true)
  expect(isInArea(area, { x: 100, y: 0, width: 50, height: 50 })).toBe(false)
})
