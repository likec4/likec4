// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { ColumnLayoutEdge, ColumnLayoutNode } from './column-layout'
import { describe, expect, it } from 'vitest'
import { columnLayout } from './column-layout'

const sizes = {
  nodeWidth: 330,
  nodeGap: 40,
  labelGap: 10,
  columnGap: 400,
  maxColumnGap: 3200,
  paddingX: 40,
  paddingTop: 60,
  paddingBottom: 40,
}

const node = (id: string, column: ColumnLayoutNode['column'], parent: string | null = null): ColumnLayoutNode => ({
  id,
  column,
  parent,
  height: 180,
})
const edge = (source: string, target: string): ColumnLayoutEdge => ({
  id: `${source}->${target}`,
  source,
  target,
  label: { width: 120, height: 24 },
})

const incomers = Array.from({ length: 12 }, (_, i) => `in${i}`)
const outgoers = Array.from({ length: 5 }, (_, i) => `out${i}`)
const nodes = [
  node('system', 'incomers'),
  // Half of incomers are nested
  ...incomers.map((id, i) => node(id, 'incomers', i % 2 === 0 ? 'system' : null)),
  node('subject', 'subjects'),
  node('partA', 'subjects', 'subject'),
  node('partB', 'subjects', 'subject'),
  ...outgoers.map(id => node(id, 'outgoers')),
]
const edges = [
  ...incomers.map((id, i) => edge(id, i % 3 === 0 ? 'partA' : 'partB')),
  ...outgoers.map(id => edge('partA', id)),
]

describe('columnLayout', () => {
  const result = columnLayout(nodes, edges, sizes)
  const rect = (id: string) => result.nodes.get(id)!
  const overlap = (a: typeof result.nodes extends Map<string, infer R> ? R : never, b: typeof a) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

  it('places incomers, subjects and outgoers from left to right, labels between them', () => {
    for (const { source, target, id } of edges) {
      const label = result.labels.get(id)!
      expect(rect(source).x + rect(source).width).toBeLessThan(label.x)
      expect(label.x + label.width).toBeLessThan(rect(target).x)
    }
  })

  it('does not overlap siblings and labels', () => {
    const parents = new Map(nodes.map(n => [n.id, n.parent]))
    for (const a of nodes) {
      for (const b of nodes) {
        if (a.id < b.id && parents.get(a.id) === parents.get(b.id)) {
          expect(overlap(rect(a.id), rect(b.id)), `${a.id} and ${b.id}`).toBe(false)
        }
      }
    }
    const labels = [...result.labels.values()]
    labels.forEach((a, i) => labels.slice(i + 1).forEach(b => expect(overlap(a, b)).toBe(false)))
  })

  it('keeps nested nodes inside of their parents, and everything inside of the bounds', () => {
    for (const { id, parent } of nodes) {
      const { x, y, width, height } = rect(id)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y + height).toBeLessThanOrEqual(result.height)
      expect(x + width).toBeLessThanOrEqual(result.width)
      if (parent) {
        const outer = rect(parent)
        expect(x).toBeGreaterThan(outer.x)
        expect(x + width).toBeLessThan(outer.x + outer.width)
        expect(y).toBeGreaterThan(outer.y)
        expect(y + height).toBeLessThan(outer.y + outer.height)
      }
    }
  })
})
