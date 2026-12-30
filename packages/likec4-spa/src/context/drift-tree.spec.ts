import type { DiagramNode, DiagramNodeDriftReason, NodeId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { driftTree } from './drift-tree'

const node = (id: string, parent: string | null, ...drifts: DiagramNodeDriftReason[]) =>
  ({
    id: id as NodeId,
    title: id,
    parent: parent as NodeId | null,
    drifts: drifts.length > 0 ? drifts : null,
  }) as unknown as DiagramNode

const manual = {
  nodes: [
    node('cloud', null, 'children-changed'),
    node('cloud.ui', 'cloud', 'children-changed'),
    node('cloud.ui.panel', 'cloud.ui', 'shape-changed'),
    node('cloud.next', 'cloud', 'became-compound'),
    node('cloud.legacy', 'cloud', 'removed'),
    node('amazon', null),
    node('amazon.rds', 'amazon', 'label-changed'),
  ],
}
const latest = {
  nodes: [
    node('cloud', null, 'children-changed'),
    node('cloud.next', 'cloud', 'became-compound'),
    node('cloud.next.graphql', 'cloud.next', 'added'),
    node('cloud.ui', 'cloud', 'children-changed'),
    node('cloud.ui.panel', 'cloud.ui', 'shape-changed'),
    node('amazon', null),
    node('amazon.rds', 'amazon', 'label-changed'),
  ],
}

const rows = (...args: Parameters<typeof driftTree>) => driftTree(...args).map(n => `${'  '.repeat(n.depth)}${n.id}`)

describe('driftTree', () => {
  it('has the drifted nodes of both layouts under their containers', () => {
    expect(rows(manual, latest)).toEqual([
      'cloud',
      '  cloud.legacy',
      '  cloud.next',
      '    cloud.next.graphql',
      '  cloud.ui',
      '    cloud.ui.panel',
      // its container did not drift
      'amazon.rds',
    ])
  })

  it('has the same rows whichever layout is shown', () => {
    expect(rows(latest, manual)).toEqual(rows(manual, latest))
  })

  it('lights up the closest container on the diagram for a node only the other layout has', () => {
    const find = (tree: ReturnType<typeof driftTree>, id: string) => tree.find(n => n.id === id)
    expect(find(driftTree(manual, latest), 'cloud.next.graphql')).toMatchObject({
      isShown: false,
      lightUp: 'cloud.next',
    })
    expect(find(driftTree(latest, manual), 'cloud.next.graphql')).toMatchObject({
      isShown: true,
      lightUp: 'cloud.next.graphql',
    })
    expect(find(driftTree(latest, manual), 'cloud.legacy')).toMatchObject({ isShown: false, lightUp: 'cloud' })
  })

  it('draws a node as the layout shown does', () => {
    const drifted = node('a', null, 'shape-changed')
    const tree = driftTree(
      { nodes: [{ ...drifted, shape: 'cylinder', color: 'green' }] },
      { nodes: [{ ...drifted, shape: 'rectangle', color: 'primary' }] },
    )
    expect(tree).toMatchObject([{ shape: 'cylinder', color: 'green' }])
  })

  it('lists every node once, when the layouts nest two of them the other way round', () => {
    const shown = { nodes: [node('a', null, 'parent-changed'), node('b', 'a', 'parent-changed')] }
    const other = { nodes: [node('b', null, 'parent-changed'), node('a', 'b', 'parent-changed')] }
    expect(rows(shown, other)).toEqual(['a', '  b'])
  })
})
