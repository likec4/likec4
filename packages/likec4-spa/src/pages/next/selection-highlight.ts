import type { EdgeId, NodeId } from '@likec4/core/types'
import { type DiagramApi, selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { useEffect } from 'react'

export type HighlightTarget = { node: NodeId } | { edge: EdgeId }

/** What is selected on the diagram, if it is one node or one relationship */
const selectSelected = selectDiagramContext(ctx => {
  const nodes = ctx.xynodes.filter(n => n.selected)
  const edges = ctx.xyedges.filter(e => e.selected)
  const isSingle = nodes.length + edges.length === 1
  return {
    node: isSingle ? nodes[0]?.data.id ?? null : null,
    edge: isSingle ? edges[0]?.data.id ?? null : null,
    // the nodes of another layout (or of an updated one) come without the highlight
    layout: ctx.view._layout,
    hash: ctx.view.hash,
  }
})

export function highlight(diagram: DiagramApi, target: HighlightTarget) {
  if ('node' in target) {
    diagram.highlightNode(target.node)
  } else {
    diagram.highlightEdge(target.edge)
  }
}

/**
 * Highlights what is selected on the diagram (the rest is dimmed), or nothing without a selection
 */
export function useHighlightSelection(): () => void {
  const diagram = useDiagram()
  const { node, edge } = useDiagramSelector(selectSelected)
  return () => {
    if (node) {
      highlight(diagram, { node })
    } else if (edge) {
      highlight(diagram, { edge })
    } else {
      diagram.unhighlightAll()
    }
  }
}

/**
 * While mounted, keeps the diagram dimmed around what is selected
 */
export function KeepSelectionHighlighted(): null {
  const diagram = useDiagram()
  const { node, edge, layout, hash } = useDiagramSelector(selectSelected)
  const highlightSelection = useHighlightSelection()

  // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  useEffect(highlightSelection, [diagram, node, edge, layout, hash])
  useEffect(() => () => diagram.unhighlightAll(), [diagram])

  return null
}
