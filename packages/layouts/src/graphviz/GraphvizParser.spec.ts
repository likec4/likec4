import type { ComputedView } from '@likec4/core'
import type { GraphvizJson } from './types-dot'
import { describe, expect, it } from 'vitest'
import { parseGraphvizJson, straightEdgePoints } from './GraphvizParser'

describe('straightEdgePoints', () => {
  it('joins the borders of the two boxes', () => {
    const source = { x: 0, y: 0, width: 100, height: 50 }
    const target = { x: 300, y: 0, width: 100, height: 50 }
    expect(straightEdgePoints(source, target)).toEqual([
      [100, 25],
      [167, 25],
      [233, 25],
      [300, 25],
    ])
  })

  it('clips diagonal edges on the nearest side', () => {
    const source = { x: 0, y: 0, width: 100, height: 100 }
    const target = { x: 0, y: 400, width: 100, height: 100 }
    const points = straightEdgePoints(source, target)
    expect(points[0]).toEqual([50, 100])
    expect(points[3]).toEqual([50, 400])
  })
})

describe('parseGraphvizJson', () => {
  it('draws an edge without _draw_ straight instead of failing', () => {
    const computed = {
      id: 'index',
      _type: 'element',
      nodes: [
        { id: 'a', title: 'a' },
        { id: 'b', title: 'b' },
      ],
      edges: [{ id: 'a:b', source: 'a', target: 'b', label: null }],
    } as unknown as ComputedView
    const graphviz = {
      bb: '0,0,400,100',
      objects: [
        { _gvid: 0, likec4_id: 'a', pos: '50,50', width: '1', height: '1' },
        { _gvid: 1, likec4_id: 'b', pos: '350,50', width: '1', height: '1' },
      ],
      edges: [{ _gvid: 0, tail: 0, head: 1, likec4_id: 'a:b' }],
    } as unknown as GraphvizJson

    const diagram = parseGraphvizJson(graphviz, computed)

    expect(diagram.edges).toHaveLength(1)
    expect(diagram.edges[0]!.points).toHaveLength(4)
  })

  it('keeps the label of an edge without _draw_, in the middle of the line', () => {
    const computed = {
      id: 'index',
      _type: 'element',
      nodes: [
        { id: 'a', title: 'a' },
        { id: 'b', title: 'b' },
      ],
      edges: [{ id: 'a:b', source: 'a', target: 'b', label: 'uses' }],
    } as unknown as ComputedView
    const graphviz = {
      bb: '0,0,400,100',
      objects: [
        { _gvid: 0, likec4_id: 'a', pos: '50,50', width: '1', height: '1' },
        { _gvid: 1, likec4_id: 'b', pos: '350,50', width: '1', height: '1' },
      ],
      edges: [{ _gvid: 0, tail: 0, head: 1, likec4_id: 'a:b' }],
    } as unknown as GraphvizJson

    const edge = parseGraphvizJson(graphviz, computed).edges[0]!

    expect(edge.label).toBe('uses')
    const start = edge.points[0]
    const end = edge.points[edge.points.length - 1]!
    const labelBBox = edge.labelBBox!
    expect(labelBBox.x + labelBBox.width / 2).toBeCloseTo((start[0] + end[0]) / 2, -1)
    expect(labelBBox.y + labelBBox.height / 2).toBeCloseTo((start[1] + end[1]) / 2, -1)
  })

  it('draws a back edge without _draw_ from its target, like Graphviz', () => {
    const computed = {
      id: 'index',
      _type: 'element',
      nodes: [
        { id: 'a', title: 'a' },
        { id: 'b', title: 'b' },
      ],
      edges: [{ id: 'a:b', source: 'a', target: 'b', label: null, dir: 'back' }],
    } as unknown as ComputedView
    const graphviz = {
      bb: '0,0,400,100',
      objects: [
        { _gvid: 0, likec4_id: 'a', pos: '50,50', width: '1', height: '1' },
        { _gvid: 1, likec4_id: 'b', pos: '350,50', width: '1', height: '1' },
      ],
      edges: [{ _gvid: 0, tail: 1, head: 0, likec4_id: 'a:b', dir: 'back' }],
    } as unknown as GraphvizJson

    const edge = parseGraphvizJson(graphviz, computed).edges[0]!

    expect(edge.dir).toBe('back')
    const start = edge.points[0]
    const end = edge.points[edge.points.length - 1]!
    expect(start[0]).toBeGreaterThan(end[0])
  })
})
