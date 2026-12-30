import type { ComputedView, DiagramEdge, DiagramNode, LayoutedView } from '@likec4/core/types'
import { _layout, _stage } from '@likec4/core/types'

/**
 * When restoring a LayoutedView from cache, the cached view may have stale
 * non-layout data (colors, links, tags, title, navigateTo, etc.)
 * because view-hash only covers layout-affecting properties.
 * This merges current ComputedView data onto the cached layout.
 */
export function applyCachedLayout(current: ComputedView, cached: LayoutedView): LayoutedView {
  const { nodes: currentNodes, edges: currentEdges, hasManualLayout, ...viewProps } = current

  const nodeMap = new Map(currentNodes.map(n => [n.id, n]))
  const edgeMap = new Map(currentEdges.map(e => [e.id, e]))

  const nodes = cached.nodes.map(cachedNode => {
    const computed = nodeMap.get(cachedNode.id)
    if (!computed) return cachedNode
    return {
      ...computed,
      x: cachedNode.x,
      y: cachedNode.y,
      width: cachedNode.width,
      height: cachedNode.height,
      labelBBox: cachedNode.labelBBox,
    } as DiagramNode
  })

  const edges = cached.edges.map(cachedEdge => {
    const computed = edgeMap.get(cachedEdge.id)
    if (!computed) return cachedEdge
    // `dir` is layout-affecting and is normalized during layout (Graphviz
    // parser drops `forward` and `both`), so keep the cached value instead
    // of restoring the computed one. Otherwise a cache hit disagrees with
    // a fresh layout and causes false direction-changed drifts.
    const { dir: _dir, ...computedProps } = computed
    return {
      ...computedProps,
      points: cachedEdge.points,
      label: cachedEdge.label,
      labelBBox: cachedEdge.labelBBox,
      ...(cachedEdge.dir !== undefined && { dir: cachedEdge.dir }),
      ...(cachedEdge.controlPoints != null && { controlPoints: cachedEdge.controlPoints }),
      ...(cachedEdge.isLabelCustomized != null && { isLabelCustomized: cachedEdge.isLabelCustomized }),
    } as DiagramEdge
  })

  const result = {
    ...cached,
    ...viewProps,
    [_stage]: 'layouted' as const,
    bounds: { ...cached.bounds },
    nodes,
    edges,
  } as LayoutedView

  if (hasManualLayout) {
    ;(result as any)[_layout] = 'auto'
  } else {
    delete (result as any)[_layout]
  }

  return result
}
