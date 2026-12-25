import type {
  DiagramNode,
  DiagramNodeDriftReason,
  LayoutedView,
  NodeId,
  NonEmptyReadonlyArray,
} from '@likec4/core/types'
import { sortNaturalByFqn } from '@likec4/core/utils'
import { hasAtLeast } from 'remeda'

export type DriftedNode = {
  id: NodeId
  title: string
  drifts: NonEmptyReadonlyArray<DiagramNodeDriftReason>
  /** How deep it is under the other drifted nodes */
  depth: number
  /** Whether the layout shown has it, only the other one does otherwise */
  isShown: boolean
  /** The node to light up for it: itself, or the closest container on the diagram if it is not shown */
  lightUp: NodeId | null
}

type Nodes = Pick<LayoutedView, 'nodes'>

const byId = (view: Nodes) => new Map<NodeId, DiagramNode>(view.nodes.map(n => [n.id, n]))

/**
 * The drifted nodes of both layouts as one tree, in the order of its rows:
 * a node goes under its closest container that drifted too, with those that only one of the layouts has.
 * So the rows are the same whichever layout is shown, unless a node is in another container there.
 */
export function driftTree(shown: Nodes, other: Nodes): DriftedNode[] {
  const inShown = byId(shown)
  const inOther = byId(other)
  const find = (id: NodeId) => inShown.get(id) ?? inOther.get(id)
  const driftsOf = (id: NodeId) => {
    const drifts = inShown.get(id)?.drifts ?? inOther.get(id)?.drifts ?? []
    return hasAtLeast(drifts, 1) ? drifts : null
  }

  const containersOf = (node: DiagramNode): NodeId[] => {
    const containers: NodeId[] = []
    let parent = node.parent
    // the two layouts may nest the nodes the other way round
    while (parent && parent !== node.id && !containers.includes(parent)) {
      containers.push(parent)
      parent = find(parent)?.parent ?? null
    }
    return containers
  }

  const roots: NodeId[] = []
  const nested = new Map<NodeId, NodeId[]>()
  const drifted = new Map<NodeId, Omit<DriftedNode, 'depth'>>()
  const nodes = [...inShown.values(), ...[...inOther.values()].filter(n => !inShown.has(n.id))]

  for (const node of sortNaturalByFqn(nodes)) {
    const drifts = driftsOf(node.id)
    if (!drifts) {
      continue
    }
    const containers = containersOf(node)
    const isShown = inShown.has(node.id)
    drifted.set(node.id, {
      id: node.id,
      title: node.title,
      drifts,
      isShown,
      lightUp: isShown ? node.id : containers.find(id => inShown.has(id)) ?? null,
    })
    const under = containers.find(id => driftsOf(id) !== null)
    if (under) {
      nested.set(under, [...nested.get(under) ?? [], node.id])
    } else {
      roots.push(node.id)
    }
  }

  const rows: DriftedNode[] = []
  const add = (id: NodeId, depth: number) => {
    const node = drifted.get(id)
    if (!node) {
      return
    }
    rows.push({ ...node, depth })
    nested.get(id)?.forEach(child => add(child, depth + 1))
  }
  roots.forEach(id => add(id, 0))
  return rows
}
