import type { DiagramEdge, DiagramNode, LayoutedView, ViewChange } from '@likec4/core/types'
import type { DiagramContext } from './types'
import { calcViewLayoutHash } from '@likec4/core/compute-view'
import { getNodeDimensions } from '@xyflow/system'
import { hasAtLeast, map } from 'remeda'
import { calcViewBounds } from '../../utils/view-bounds'
import { viewRouting } from '../../utils/view-routing'
import { getXYStore } from './utils'

function omitFields<T extends { drifts?: any; diffBefore?: any; diffStatus?: any }>({
  drifts: _drifts,
  diffBefore: _diffBefore,
  diffStatus: _diffStatus,
  ...rest
}: T) {
  return rest
}

export function createViewChange(
  parentContext: Pick<DiagramContext, 'view' | 'xynodes' | 'xyedges' | 'xystore'>,
): ViewChange.SaveViewSnapshot {
  const {
    view: {
      drifts: _1, // Ignore drifts from view
      _layout: _2, // Ignore layout type from view
      hasLayoutDrift: _3, // Ignore layout drift flag from view
      ...view
    },
    xynodes,
  } = parentContext

  const { nodeLookup, edgeLookup } = getXYStore(parentContext).getState()

  const nodes = map(view.nodes, (node): DiagramNode => {
    const internal = nodeLookup.get(node.id)
    if (!internal) {
      console.error(`Internal node not found for ${node.id}`)
      return node
    }
    const xynodedata = xynodes.find(n => n.data.id === node.id)?.data ?? internal.data
    const position = internal.internals.positionAbsolute
    const { width, height } = getNodeDimensions(internal)

    return {
      ...omitFields(node),
      shape: xynodedata.shape,
      color: xynodedata.color,
      style: {
        ...xynodedata.style,
      },
      x: Math.floor(position.x),
      y: Math.floor(position.y),
      width: Math.ceil(width),
      height: Math.ceil(height),
    } satisfies DiagramNode
  })

  const edges = map(view.edges, (edge): DiagramEdge => {
    const xyedge = edgeLookup.get(edge.id)
    if (!xyedge) {
      console.error(`Internal edge not found for ${edge.id}`)
      return edge
    }
    const data = xyedge.data
    const controlPoints = data.controlPoints ?? []
    const _updated: DiagramEdge = {
      ...omitFields(edge),
      points: data.points,
    }
    if (data.labelBBox) {
      _updated.labelBBox = {
        x: Math.round(data.labelBBox.x),
        y: Math.round(data.labelBBox.y),
        width: Math.round(data.labelBBox.width),
        height: Math.round(data.labelBBox.height),
      }
    } else {
      _updated.labelBBox = null
    }
    // Persist the manual label position flag only when set, to keep snapshots clean
    if (data.isLabelCustomized !== undefined) {
      _updated.isLabelCustomized = data.isLabelCustomized
    }
    if (hasAtLeast(controlPoints, 1)) {
      _updated.controlPoints = map(controlPoints, v => ({
        x: Math.round(v.x),
        y: Math.round(v.y),
      }))
    } else {
      _updated.controlPoints = null
    }
    return _updated
  })

  const snapshot = calcViewLayoutHash<LayoutedView>({
    ...view,
    // a layout saved without the record under spline routing must still be converted under ortho later
    ...(viewRouting(view) === 'ortho' && { edgeEnds: 'corner' }),
    _stage: 'layouted',
    _layout: 'manual',
    bounds: calcViewBounds({ nodes, edges }),
    nodes,
    edges,
  })

  return {
    op: 'save-view-snapshot',
    layout: snapshot,
  }
}
