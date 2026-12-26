import type { EdgeId, NodeId } from '@likec4/core/types'
import { type DiagramApi, selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { useDebouncedCallback } from '@mantine/hooks'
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
    // the nodes of another layout, compare mode or an updated view come without the highlight
    nodes: ctx.view.nodes,
  }
})

function highlight(diagram: DiagramApi, target: HighlightTarget) {
  if ('node' in target) {
    diagram.highlightNode(target.node)
  } else {
    diagram.highlightEdge(target.edge)
  }
}

/**
 * Highlights what is selected on the diagram (the rest is dimmed), or nothing without a selection
 */
function useHighlightSelection(): () => void {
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
 * Keeps the diagram dimmed around what is selected.
 * It renders with every change of the diagram: see the component `KeepSelectionHighlighted`
 */
export function useKeepSelectionHighlighted(): void {
  const diagram = useDiagram()
  const { node, edge, nodes } = useDiagramSelector(selectSelected)
  const highlightSelection = useHighlightSelection()

  // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  useEffect(highlightSelection, [diagram, node, edge, nodes])
  useEffect(() => () => diagram.unhighlightAll(), [diagram])
}

/**
 * Props of a row that lights its node (edge) up on the diagram, by the pointer and by the keyboard alike.
 * After that the diagram goes back to what is selected ({@link useHighlightSelection}).
 */
export function useLightUp() {
  const diagram = useDiagram()
  const unhighlight = useDebouncedCallback(useHighlightSelection(), 250)
  return (target: HighlightTarget) => {
    const onEnter = () => {
      unhighlight.cancel()
      highlight(diagram, target)
    }
    return {
      onMouseEnter: onEnter,
      onFocus: onEnter,
      onMouseLeave: unhighlight,
      onBlur: unhighlight,
    }
  }
}
