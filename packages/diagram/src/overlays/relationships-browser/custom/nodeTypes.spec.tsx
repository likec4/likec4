// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import type { RelationshipsBrowserTypes } from '../_types'
import type { NodeDetail } from '../NodeDetailContext'
import { scalar } from '@likec4/core'
import { MantineProvider } from '@mantine/core'
import { ReactFlow } from '@xyflow/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { NodeDetailContext } from '../NodeDetailContext'
import { portHandles } from '../ports'
import { CompoundNode, ElementNode } from './nodeTypes'

vi.hoisted(() => {
  vi.resetModules()
})
vi.mock('../../../hooks/useDiagram', async importOriginal => ({
  ...await importOriginal<typeof import('../../../hooks/useDiagram')>(),
  useDiagram: () => ({}),
}))
vi.mock('./ElementActions', () => ({
  ElementActions: () => null,
}))

const nodeTypes = { element: ElementNode, compound: CompoundNode }
const ports = { in: ['in-1', 'in-2', 'in-3', 'in-4'], out: ['out-1', 'out-2', 'out-3'] }
const size = { width: 120, height: 48 }
const node = {
  id: 'subject',
  position: { x: 0, y: 0 },
  initialWidth: size.width,
  initialHeight: size.height,
  measured: size,
}
const data = {
  id: scalar.NodeId(node.id),
  fqn: scalar.Fqn(node.id),
  title: 'Subject',
  column: 'subjects',
  color: 'primary',
  shape: 'rectangle',
  style: {},
  icon: 'none',
  ports,
  existsInCurrentView: true,
} as const

const element: RelationshipsBrowserTypes.ElementNode = {
  ...node,
  type: 'element',
  data: { ...data, ...size, technology: null, description: null, tags: [], navigateTo: null },
}
const compound: RelationshipsBrowserTypes.CompoundNode = {
  ...node,
  type: 'compound',
  data: { ...data, depth: 1 },
}

function render(detail: NodeDetail, node: typeof element | typeof compound) {
  const html = renderToStaticMarkup(
    <MantineProvider>
      <NodeDetailContext.Provider value={detail}>
        <ReactFlow nodes={[node]} nodeTypes={nodeTypes} />
      </NodeDetailContext.Provider>
    </MantineProvider>,
  )
  return [...html.matchAll(/data-handleid="([^"]+)"[^>]*style="[^"]*top:([^;"]+)px/g)]
    .map(([, id, top]) => ({ id, top: Number(top) }))
}

const modes: NodeDetail[] = ['full', 'static', 'title']
describe.each(modes)('%s node detail', detail => {
  it.each([element, compound])('renders $type handles at their layout positions', node => {
    expect(render(detail, node)).toEqual(
      portHandles(node.type, size, ports).map(({ id, y }) => ({ id, top: y })),
    )
  })
})
