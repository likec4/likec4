import type {
  DiagramEdge,
  DiagramNode,
  DiffStatus,
  EdgeId,
  LayoutedView,
  NonEmptyReadonlyArray,
} from '@likec4/core/types'
import { type CompareViewMode, filterCompareView } from '@likec4/core/compute-view'
import { deepEqual } from 'fast-equals'
import { hasAtLeast } from 'remeda'
import { type ChangedNode, changedTree } from '../../context/drift-tree'

/** What a diff does to a node or an edge: a label for its row, and the color of the label */
export type DiffChange = { label: string; kind: 'added' | 'removed' | 'changed' }

type DiffChangesOf = NonEmptyReadonlyArray<DiffChange>

export type DiffChangedEdge = {
  id: EdgeId
  /** Titles of its ends */
  source: string
  target: string
  change: DiffChangesOf
  /** Whether the diagram has it in this mode */
  isShown: boolean
}

export type DiffChanges = {
  nodes: ChangedNode<DiffChangesOf>[]
  edges: DiffChangedEdge[]
}

const nodeProps = {
  title: 'label',
  technology: 'technology',
  description: 'description',
  tags: 'tags',
  icon: 'icon',
  shape: 'shape',
  color: 'color',
} as const satisfies Partial<Record<keyof DiagramNode, string>>

const edgeProps = {
  label: 'label',
  technology: 'technology',
  description: 'description',
  color: 'color',
  line: 'line',
} as const satisfies Partial<Record<keyof DiagramEdge, string>>

const keysOf = <T extends object>(props: T) => Object.keys(props) as Array<keyof T>

/**
 * @param changedProps labels of the properties that changed, asked for a modified one
 */
function changesOf(status: DiffStatus | undefined, changedProps: () => string[]): DiffChangesOf | null {
  switch (status) {
    case 'added':
    case 'removed':
      return [{ label: status, kind: status }]
    case 'modified': {
      const changes = changedProps().map((label): DiffChange => ({ label, kind: 'changed' }))
      // the diagram does not have the property: links, metadata, or the relationships behind an edge
      return hasAtLeast(changes, 1) ? changes : [{ label: 'modified', kind: 'changed' }]
    }
    default:
      return null
  }
}

const changesOfNode = (node: DiagramNode) =>
  changesOf(node.diffStatus, () => {
    const before = node.diffBefore
    return before
      ? keysOf(nodeProps).filter(p => !deepEqual(before[p] ?? null, node[p] ?? null)).map(p => nodeProps[p])
      : []
  })

const changesOfEdge = (edge: DiagramEdge) =>
  changesOf(edge.diffStatus, () => {
    const before = edge.diffBefore
    return before
      ? keysOf(edgeProps).filter(p => !deepEqual(before[p] ?? null, edge[p] ?? null)).map(p => edgeProps[p])
      : []
  })

/**
 * What a diff changes in a view, from its compare view (of the mode `changes`, with both states):
 * the elements as a tree, and the relationships. The rows are the same in every mode,
 * those that the diagram does not have in this mode are not `isShown`.
 */
export function diffChanges(compareView: LayoutedView, mode: CompareViewMode): DiffChanges {
  const shown = filterCompareView(compareView, mode)
  const shownEdges = new Set(shown.edges.map(e => e.id))
  const titles = new Map(compareView.nodes.map(n => [n.id, n.title]))
  return {
    nodes: changedTree(shown, compareView, changesOfNode),
    edges: compareView.edges.flatMap(edge => {
      const change = changesOfEdge(edge)
      return change
        ? [{
          id: edge.id,
          source: titles.get(edge.source) ?? edge.source,
          target: titles.get(edge.target) ?? edge.target,
          change,
          isShown: shownEdges.has(edge.id),
        }]
        : []
    }),
  }
}
