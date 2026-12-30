import type { DiagramEdge, DiagramNode, LayoutedView, ViewChange } from '@likec4/core/types'
import type { DiagramContext } from './types'
import { calcViewLayoutHash } from '@likec4/core/compute-view'
import { BBox, roundPoint } from '@likec4/core/geometry'
import { getNodeDimensions } from '@xyflow/system'
import { hasAtLeast, map } from 'remeda'
import { calcViewBounds } from '../../utils/view-bounds'
import { viewRouting } from '../../utils/view-routing'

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
    xyedges,
    xynodes,
  } = parentContext

  const { nodeLookup, edgeLookup } = parentContext.xystore.getState()

  const nodes = map(view.nodes, (node): DiagramNode => {
    const xynode = xynodes.find(n => n.data.id === node.id)
    const internal = xynode ? nodeLookup.get(xynode.id) : undefined
    if (!xynode || !internal) {
      console.error(`Internal node not found for ${node.id}`)
      return node
    }

    // from the context, not the internal node: that one gets a style just changed only after the next render
    const xynodedata = xynode.data
    const position = internal.internals.positionAbsolute
    const dimensions = getNodeDimensions(internal)

    return {
      ...omitFields(node),
      shape: xynodedata.shape,
      color: xynodedata.color,
      style: {
        ...xynodedata.style,
      },
      ...BBox.round({
        ...position,
        ...dimensions,
      }),
    } satisfies DiagramNode
  })

  const edges = map(view.edges, (edge): DiagramEdge => {
    const xyedgeId = xyedges.find(n => n.data.id === edge.id)?.id
    const xyedge = xyedgeId ? edgeLookup.get(xyedgeId) : undefined
    if (!xyedge) {
      console.error(`Internal edge not found for ${edge.id}`)
      return edge
    }
    const _updated: DiagramEdge = omitFields(edge)

    const data = xyedge.data

    _updated.points = map(data.points, p => roundPoint(p))

    if (data.labelBBox) {
      _updated.labelBBox = BBox.round(data.labelBBox)
    } else {
      delete _updated.labelBBox
    }
    // Persist the manual label position flag only when set, to keep snapshots clean
    if (data.isLabelCustomized !== undefined) {
      _updated.isLabelCustomized = data.isLabelCustomized
    } else {
      delete _updated.isLabelCustomized
    }

    const controlPoints = data.controlPoints ?? []
    if (hasAtLeast(controlPoints, 1)) {
      _updated.controlPoints = map(controlPoints, roundPoint)
    } else {
      delete _updated.controlPoints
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
