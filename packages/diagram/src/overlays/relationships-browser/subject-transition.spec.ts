import type { Rect, Viewport } from '@xyflow/system'
import { describe, expect, it } from 'vitest'
import { type NodeMove, moveBetweenViewports } from './subject-transition'

const onScreen = (rect: Rect, { x, y, zoom }: Viewport): Rect => ({
  x: rect.x * zoom + x,
  y: rect.y * zoom + y,
  width: rect.width * zoom,
  height: rect.height * zoom,
})

/** The move as CSS applies it: the size, the shift, then the scale around the center */
const moved = (rect: Rect, move: NodeMove): Rect => {
  const width = move.width * move.scale
  const height = move.height * move.scale
  return {
    x: rect.x + move.x + (move.width - width) / 2,
    y: rect.y + move.y + (move.height - height) / 2,
    width,
    height,
  }
}

describe('moveBetweenViewports', () => {
  it.each([
    {
      name: 'the same zoom',
      from: { rect: { x: 0, y: 40, width: 330, height: 180 }, viewport: { x: 20, y: 60, zoom: 0.6 } },
      to: { rect: { x: 500, y: 200, width: 330, height: 180 }, viewport: { x: -40, y: 10, zoom: 0.6 } },
    },
    {
      name: 'another zoom and size',
      from: { rect: { x: 900, y: -100, width: 330, height: 180 }, viewport: { x: 22, y: 140, zoom: 0.63 } },
      to: { rect: { x: 480, y: 0, width: 410, height: 670 }, viewport: { x: 35, y: 40, zoom: 1.2 } },
    },
  ])('puts the node where the next layout draws it: $name', ({ from, to }) => {
    const actual = onScreen(moved(from.rect, moveBetweenViewports(from, to)), from.viewport)
    const expected = onScreen(to.rect, to.viewport)
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(actual[key]).toBeCloseTo(expected[key])
    }
  })
})
