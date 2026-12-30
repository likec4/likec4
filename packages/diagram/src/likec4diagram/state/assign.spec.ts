import type { LayoutedView } from '@likec4/core'
import type { Types } from '../types'
import type { DiagramContext } from './machine'
import { unsafePartial } from '@likec4/core/utils'
import { describe, expect, it } from 'vitest'
import { mergeXYNodesEdges } from './assign'

const view = (id: string, props: object = {}) => ({ id, _type: 'element', ...props }) as unknown as LayoutedView

const node = (id: string, props: object = {}) =>
  ({ id, type: 'element', position: { x: 0, y: 0 }, data: { title: id }, ...props }) as unknown as Types.Node

const edge = (id: string, props: object = {}) =>
  ({ id, type: 'relationship', source: 'a', target: 'b', data: {}, ...props }) as unknown as Types.Edge

const context = unsafePartial<DiagramContext>({
  view: view('index'),
  xynodes: [node('a', { selected: true }), node('b')],
  xyedges: [edge('ab', { selected: true })],
  dynamicViewVariant: 'diagram',
})

const update = (next: LayoutedView) =>
  mergeXYNodesEdges(context, {
    view: next,
    xynodes: [node('a', { position: { x: 10, y: 0 } }), node('b')],
    xyedges: [edge('ab', { data: { label: 'new' } })],
  })

describe('mergeXYNodesEdges', () => {
  it('keeps the selection when the same view is updated', () => {
    const next = view('index')
    const merged = update(next)

    expect(merged.view).toBe(next)
    expect(merged.xynodes[0]).toMatchObject({ selected: true, position: { x: 10, y: 0 } })
    expect(merged.xyedges[0]).toMatchObject({ selected: true, data: { label: 'new' } })
  })

  it('starts afresh on another view', () => {
    const merged = update(view('other'))

    expect(merged.xynodes[0]).not.toHaveProperty('selected')
    expect(merged.xyedges[0]).not.toHaveProperty('selected')
  })

  it('replaces the nodes and edges of a sequence layout', () => {
    const merged = update(view('index', { _type: 'dynamic', variant: 'sequence' }))

    expect(merged.xynodes[0]).not.toHaveProperty('selected')
    expect(merged.xyedges[0]).not.toHaveProperty('selected')
  })
})
