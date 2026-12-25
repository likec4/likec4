import type { DiagramEdge, DiagramNode, LayoutedView } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { diffChanges } from './diff-changes'

const node = (id: string, parent: string | null, props: Partial<DiagramNode> = {}) =>
  ({ id, title: id, parent, children: [], inEdges: [], outEdges: [], tags: [], ...props }) as unknown as DiagramNode

const edge = (id: string, source: string, target: string, props: Partial<DiagramEdge> = {}) =>
  ({ id, source, target, label: null, relations: [], ...props }) as unknown as DiagramEdge

const before = { title: 'Old API', description: null, technology: null, tags: [], color: 'primary', shape: 'rectangle' }

const view = {
  id: 'index',
  _type: 'element',
  nodes: [
    node('cloud', null),
    node('cloud.api', 'cloud', {
      title: 'API',
      technology: 'Go',
      color: 'primary',
      shape: 'rectangle',
      diffStatus: 'modified',
      diffBefore: before as unknown as NonNullable<DiagramNode['diffBefore']>,
    }),
    node('cloud.api.auth', 'cloud.api', { diffStatus: 'added' }),
    node('cloud.legacy', 'cloud', { diffStatus: 'removed' }),
    node('cloud.web', 'cloud', { diffStatus: 'modified' }),
  ],
  edges: [
    edge('e1', 'cloud.web', 'cloud.legacy', { diffStatus: 'removed' }),
    edge('e2', 'cloud.web', 'cloud.api', { diffStatus: 'modified' }),
    edge('e3', 'cloud.web', 'cloud.api.auth', { diffStatus: 'added' }),
    edge('e4', 'cloud.api', 'cloud.web'),
  ],
} as unknown as LayoutedView

const rows = (...args: Parameters<typeof diffChanges>) =>
  diffChanges(...args).nodes.map(n =>
    `${'  '.repeat(n.depth)}${n.title}${n.isShown ? '' : ' (not shown)'}: ${n.change.map(c => c.label).join(', ')}`
  )

describe('diffChanges', () => {
  it('has the changed elements under their containers, with what changed', () => {
    expect(rows(view, 'changes')).toEqual([
      'API: label, technology',
      '  cloud.api.auth: added',
      'cloud.legacy: removed',
      // the diagram does not show what changed
      'cloud.web: modified',
    ])
  })

  it('has the same rows in every mode, and tells which the diagram does not show', () => {
    expect(rows(view, 'as-is')).toEqual([
      // named as in the state shown
      'Old API: label, technology',
      '  cloud.api.auth (not shown): added',
      'cloud.legacy: removed',
      'cloud.web: modified',
    ])
    expect(rows(view, 'to-be')).toEqual([
      'API: label, technology',
      '  cloud.api.auth: added',
      'cloud.legacy (not shown): removed',
      'cloud.web: modified',
    ])
  })

  it('lights up the container of an element that is not shown', () => {
    expect(diffChanges(view, 'as-is').nodes.find(n => n.id === 'cloud.api.auth')?.lightUp).toBe('cloud.api')
    expect(diffChanges(view, 'to-be').nodes.find(n => n.id === 'cloud.legacy')?.lightUp).toBe('cloud')
  })

  it('has the changed relationships, with the titles of their ends', () => {
    const edges = diffChanges(view, 'to-be').edges
    expect(edges.map(e => [e.id, e.source, e.target, e.change[0].kind, e.isShown])).toEqual([
      ['e1', 'cloud.web', 'cloud.legacy', 'removed', false],
      ['e2', 'cloud.web', 'API', 'changed', true],
      ['e3', 'cloud.web', 'cloud.api.auth', 'added', true],
    ])
  })
})
