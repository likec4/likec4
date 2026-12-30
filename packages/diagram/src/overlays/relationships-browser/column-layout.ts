// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { nonNullable } from '@likec4/core/utils'

/**
 * Layout of the relationships browser for big graphs.
 *
 * The browser always has three columns: incomers, subjects and outgoers. Dagre does not know that,
 * and its time grows much faster than the graph, so big graphs freeze the page.
 * Knowing the columns, it is enough to order the boxes inside each of them.
 */

export type ColumnName = 'incomers' | 'subjects' | 'outgoers'

export type ColumnLayoutNode = {
  id: string
  column: ColumnName
  parent: string | null
  /** Ignored for nodes with children */
  height: number
}

export type ColumnLayoutEdge = {
  id: string
  source: string
  target: string
  label: { width: number; height: number }
}

type Rect = { x: number; y: number; width: number; height: number }

export type ColumnLayoutResult = {
  /** Top left corner and size */
  nodes: Map<string, Rect>
  /** Top left corner and size of edge labels */
  labels: Map<string, Rect>
  width: number
  height: number
}

export type ColumnLayoutSizes = {
  nodeWidth: number
  /** Vertical space between boxes */
  nodeGap: number
  /** Vertical space between labels */
  labelGap: number
  /** Horizontal space between a box and its nested boxes */
  paddingX: number
  paddingTop: number
  paddingBottom: number
  /** Least horizontal space between columns */
  columnGap: number
  /** Limit for the space between columns of a tall graph */
  maxColumnGap: number
}

type Box = {
  id: string
  children: Box[]
  /** Levels of nested boxes */
  depth: number
  height: number
  /** Top, relative to the parent */
  y: number
  /** Edges of this box, without nested boxes */
  links: Box[]
  /** Centre, absolute */
  center: number
  /** Where the edges of the box and of its nested boxes pull it: sum of positions and their number */
  pull: number
  pulls: number
}

const SWEEPS = 6

/**
 * Nearest positions to the desired ones that keep the order and do not overlap
 * (isotonic regression, "pool adjacent violators").
 */
function placeInOrder(items: ReadonlyArray<{ height: number; desired: number }>, gap: number): number[] {
  const blocks: Array<{ sum: number; count: number }> = []
  let offset = 0
  const offsets = items.map(({ height }) => {
    const current = offset
    offset += height + gap
    return current
  })
  items.forEach(({ desired }, i) => {
    let block = { sum: desired - nonNullable(offsets[i]), count: 1 }
    let prev = blocks.at(-1)
    while (prev && prev.sum / prev.count >= block.sum / block.count) {
      blocks.pop()
      block = { sum: prev.sum + block.sum, count: prev.count + block.count }
      prev = blocks.at(-1)
    }
    blocks.push(block)
  })
  let i = 0
  const result: number[] = []
  for (const { sum, count } of blocks) {
    for (let n = 0; n < count; n++) {
      result.push(sum / count + nonNullable(offsets[i++]))
    }
  }
  return result
}

export function columnLayout(
  nodes: ReadonlyArray<ColumnLayoutNode>,
  edges: ReadonlyArray<ColumnLayoutEdge>,
  sizes: ColumnLayoutSizes,
): ColumnLayoutResult {
  const boxes = new Map<string, Box>()
  const columns: Record<ColumnName, Box[]> = { incomers: [], subjects: [], outgoers: [] }

  for (const { id, height } of nodes) {
    boxes.set(id, { id, height, children: [], depth: 0, y: 0, links: [], center: 0, pull: 0, pulls: 0 })
  }
  const box = (id: string) => nonNullable(boxes.get(id), `Box ${id} not found`)
  for (const { id, parent, column } of nodes) {
    ;(parent ? box(parent).children : columns[column]).push(box(id))
  }
  for (const { source, target } of edges) {
    box(source).links.push(box(target))
    box(target).links.push(box(source))
  }

  // Stacks boxes in the current order, returns the height of the stack
  const stack = (siblings: Box[], top: number): number => {
    let y = top
    for (const b of siblings) {
      b.y = y
      if (b.children.length > 0) {
        b.height = stack(b.children, sizes.paddingTop) + sizes.paddingBottom
        b.depth = 1 + Math.max(...b.children.map(c => c.depth))
      }
      y += b.height + sizes.nodeGap
    }
    return y - sizes.nodeGap
  }

  const updateCenters = (siblings: Box[], top: number) => {
    for (const b of siblings) {
      const y = top + b.y
      // Edges of a box with nested boxes go to its title
      b.center = b.children.length > 0 ? y + sizes.paddingTop / 2 : y + b.height / 2
      updateCenters(b.children, y)
    }
  }

  const updatePulls = (siblings: Box[]) => {
    for (const b of siblings) {
      updatePulls(b.children)
      b.pull = b.links.reduce((sum, link) => sum + link.center, 0) + b.children.reduce((sum, c) => sum + c.pull, 0)
      b.pulls = b.links.length + b.children.reduce((sum, c) => sum + c.pulls, 0)
    }
  }

  const desiredCenter = (b: Box) => b.pulls > 0 ? b.pull / b.pulls : b.center

  const reorder = (siblings: Box[]) => {
    const desired = new Map(siblings.map(b => [b, desiredCenter(b)]))
    siblings.sort((a, b) => nonNullable(desired.get(a)) - nonNullable(desired.get(b)))
    siblings.forEach(b => reorder(b.children))
  }

  // Columns are centred on the same line
  const restack = (column: Box[]) => {
    const height = stack(column, 0)
    updateCenters(column, -height / 2)
    return height
  }
  const restackAll = () => {
    restack(columns.incomers)
    restack(columns.subjects)
    restack(columns.outgoers)
  }

  const totalLength = () => edges.reduce((sum, e) => sum + Math.abs(box(e.source).center - box(e.target).center), 0)

  const snapshot = () => {
    const orders: Array<[Box[], Box[]]> = [
      ...Object.values(columns),
      ...[...boxes.values()].map(b => b.children),
    ].flatMap((siblings): Array<[Box[], Box[]]> => siblings.length > 1 ? [[siblings, [...siblings]]] : [])
    return () => {
      orders.forEach(([siblings, order]) => siblings.splice(0, siblings.length, ...order))
    }
  }

  // Order the boxes: move them towards their edges, the side columns and the subjects in turn
  restackAll()
  let best = { length: totalLength(), restore: snapshot() }
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (const turn of [[columns.incomers, columns.outgoers], [columns.subjects]]) {
      for (const column of turn) {
        updatePulls(column)
        reorder(column)
        restack(column)
      }
    }
    const length = totalLength()
    if (length >= best.length) {
      break
    }
    best = { length, restore: snapshot() }
  }
  best.restore()
  restackAll()

  // The tallest column is packed, boxes of the others move towards their edges
  const heightOf = (column: Box[]) => column.reduce((h, b) => h + b.height + sizes.nodeGap, 0)
  const tallest = Math.max(...Object.values(columns).map(heightOf))
  const spread = (column: Box[]) => {
    if (heightOf(column) === tallest) {
      return
    }
    updatePulls(column)
    const tops = placeInOrder(
      column.map(b => ({
        height: b.height,
        desired: desiredCenter(b) - b.height / 2,
      })),
      sizes.nodeGap,
    )
    column.forEach((b, i) => {
      b.y = nonNullable(tops[i])
    })
    updateCenters(column, 0)
  }
  const packed = heightOf(columns.subjects) === tallest
  if (!packed) {
    spread(columns.subjects)
  }
  spread(columns.incomers)
  spread(columns.outgoers)

  // Labels stand in a column of their own, in the middle between their nodes
  const labels = new Map<string, Rect>()
  const isIncoming = new Set(nodes.filter(n => n.column === 'incomers').map(n => n.id))
  const labelColumns = [edges.filter(e => isIncoming.has(e.source)), edges.filter(e => !isIncoming.has(e.source))]
    .map(group => {
      const sorted = group
        .map(edge => ({
          edge,
          height: edge.label.height,
          desired: (box(edge.source).center + box(edge.target).center - edge.label.height) / 2,
        }))
        .sort((a, b) => a.desired - b.desired)
      const tops = placeInOrder(sorted, sizes.labelGap)
      return sorted.map(({ edge }, i) => ({ edge, y: nonNullable(tops[i]) }))
    })

  // Collect absolute positions
  const result = new Map<string, Rect>()
  let minY = Infinity, maxY = -Infinity, x = 0
  // Lines of a tall graph are long, give them space to stay apart
  const columnGap = Math.min(sizes.maxColumnGap, Math.max(sizes.columnGap, tallest / 25))
  const collect = (siblings: Box[], top: number, center: number) => {
    for (const b of siblings) {
      const width = sizes.nodeWidth + b.depth * 2 * sizes.paddingX
      const y = top + b.y
      result.set(b.id, { x: center - width / 2, y, width, height: b.height })
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y + b.height)
      collect(b.children, y, center)
    }
  }
  ;(['incomers', 'subjects', 'outgoers'] as const).forEach((name, i) => {
    const column = columns[name]
    const width = sizes.nodeWidth + Math.max(0, ...column.map(b => b.depth)) * 2 * sizes.paddingX
    const top = heightOf(column) === tallest ? -(tallest - sizes.nodeGap) / 2 : 0
    collect(column, top, x + width / 2)
    x += width
    if (i < 2) {
      for (const { edge, y } of nonNullable(labelColumns[i])) {
        labels.set(edge.id, { x: x + (columnGap - edge.label.width) / 2, y, ...edge.label })
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y + edge.label.height)
      }
      x += columnGap
    }
  })

  for (const rect of [...result.values(), ...labels.values()]) {
    rect.y -= minY
  }

  return {
    nodes: result,
    labels,
    width: x,
    height: maxY - minY,
  }
}
