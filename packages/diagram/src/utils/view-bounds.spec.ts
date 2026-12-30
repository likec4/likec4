import type { DiagramEdge } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { calcEdgeBounds } from './view-bounds'

describe('calcEdgeBounds', () => {
  const points: DiagramEdge['points'] = [[100, 100], [110, 110], [120, 120], [130, 130]]
  const size = { width: 50, height: 20 }

  it('includes a label that touches an axis', () => {
    expect(calcEdgeBounds({ points, labelBBox: { x: 0, y: 50, ...size } })).toEqual({
      x: 0,
      y: 50,
      width: 130,
      height: 80,
    })
    expect(calcEdgeBounds({ points, labelBBox: { x: 50, y: 0, ...size } })).toEqual({
      x: 50,
      y: 0,
      width: 80,
      height: 130,
    })
  })

  it('leaves out a label with no position yet', () => {
    expect(calcEdgeBounds({ points, labelBBox: { x: 0, y: 0, ...size } })).toEqual({
      x: 100,
      y: 100,
      width: 30,
      height: 30,
    })
  })

  it('takes a straight edge of two points', () => {
    expect(calcEdgeBounds({ points: [[0, 0], [10, 20]] })).toEqual({ x: 0, y: 0, width: 10, height: 20 })
  })
})
