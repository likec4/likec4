import type {
  Color,
  DiagramNode,
  DiagramNodeDriftReason,
  ElementShape,
  LayoutedView,
  NodeId,
  NonEmptyReadonlyArray,
} from '@likec4/core/types'
import { sortNaturalByFqn } from '@likec4/core/utils'
import { hasAtLeast } from 'remeda'

/** A row of the tree: a node that changed */
export type ChangedNode<C> = {
  id: NodeId
  title: string
  /** As the state shown draws it, or the other one if only that has it */
  shape: ElementShape
  color: Color
  change: C
  /** How deep it is under the other changed nodes */
  depth: number
  /** Whether the state shown has it, only the other one does otherwise */
  isShown: boolean
  /** The node to light up for it: itself, or the closest container on the diagram if it is not shown */
  lightUp: NodeId | null
}

export type DriftedNode = Omit<ChangedNode<never>, 'change'> & {
  drifts: NonEmptyReadonlyArray<DiagramNodeDriftReason>
}

type Nodes = Pick<LayoutedView, 'nodes'>

const byId = (view: Nodes) => new Map<NodeId, DiagramNode>(view.nodes.map(n => [n.id, n]))

/**
 * The changed nodes of two states of a view as one tree, in the order of its rows:
 * a node goes under its closest container that changed too, with those that only one of the states has.
 * So the rows are the same whichever state is shown, unless a node is in another container there.
 *
 * @param changeOf what changed in the node, `null` if nothing; asked of the node shown first, then of the other one
 */
export function changedTree<C>(
  shown: Nodes,
  other: Nodes,
  changeOf: (node: DiagramNode) => C | null,
): ChangedNode<C>[] {
  const inShown = byId(shown)
  const inOther = byId(other)
  const find = (id: NodeId) => inShown.get(id) ?? inOther.get(id)
  const changes = new Map<NodeId, C>()
  for (const node of [...inOther.values(), ...inShown.values()]) {
    const change = changeOf(node)
    if (change !== null) {
      changes.set(node.id, change)
    }
  }

  const containersOf = (node: DiagramNode): NodeId[] => {
    const containers: NodeId[] = []
    let parent = node.parent
    // the two states may nest the nodes the other way round
    while (parent && parent !== node.id && !containers.includes(parent)) {
      containers.push(parent)
      parent = find(parent)?.parent ?? null
    }
    return containers
  }

  const roots: NodeId[] = []
  const nested = new Map<NodeId, NodeId[]>()
  const changed = new Map<NodeId, Omit<ChangedNode<C>, 'depth'>>()
  const nodes = [...inShown.values(), ...[...inOther.values()].filter(n => !inShown.has(n.id))]

  for (const node of sortNaturalByFqn(nodes)) {
    const change = changes.get(node.id)
    if (change === undefined) {
      continue
    }
    const containers = containersOf(node)
    const isShown = inShown.has(node.id)
    changed.set(node.id, {
      id: node.id,
      title: node.title,
      shape: node.shape,
      color: node.color,
      change,
      isShown,
      lightUp: isShown ? node.id : containers.find(id => inShown.has(id)) ?? null,
    })
    const under = containers.find(id => changes.has(id))
    if (under) {
      nested.set(under, [...nested.get(under) ?? [], node.id])
    } else {
      roots.push(node.id)
    }
  }

  const rows: ChangedNode<C>[] = []
  const add = (id: NodeId, depth: number) => {
    const node = changed.get(id)
    if (!node) {
      return
    }
    rows.push({ ...node, depth })
    nested.get(id)?.forEach(child => add(child, depth + 1))
  }
  roots.forEach(id => add(id, 0))
  return rows
}

/**
 * The drifted nodes of both layouts as one tree (see {@link changedTree})
 */
export function driftTree(shown: Nodes, other: Nodes): DriftedNode[] {
  return changedTree(shown, other, ({ drifts }) => drifts && hasAtLeast(drifts, 1) ? drifts : null)
    .map(({ change, ...node }) => ({ ...node, drifts: change }))
}
