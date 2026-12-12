import type { LayoutedView, ViewId } from '@likec4/core/types'
import type { DiagramContext } from './state/types'
import type { Types } from './types'
import { dynamicViewFlow, isDynamicViewWithFlow } from '@likec4/core/types'
import { diagramToXY } from './xyflow-diagram/diagram-view'
import { graphViewToXY } from './xyflow-graph/graph-view-to-xy'
import { sequenceLayoutToXY } from './xyflow-sequence/sequence-view-to-xy'

type ConvertToXYFlowInput =
  & Pick<
    DiagramContext,
    'view' | 'where' | 'dynamicViewVariant' | 'collapsedSequenceFlows' | 'elementViewVariant'
  >
  & {
    currentViewId: ViewId | undefined
  }

export function convertToXYFlow({ dynamicViewVariant, elementViewVariant, ...params }: ConvertToXYFlowInput): {
  view: LayoutedView
  xynodes: Types.Node[]
  xyedges: Types.Edge[]
} {
  const view = params.view
  const isDynamic = view._type === 'dynamic'
  const isElement = view._type === 'element'

  // Dynamic views have a flow since v1.59, only manual layouts saved before may miss it
  if (isDynamic && !isDynamicViewWithFlow(view)) {
    throw new Error(
      `Manual layout of dynamic view "${view.id}" was saved by an older version of LikeC4. ` +
        `Reset the manual layout, or sync it with the latest.`,
    )
  }

  if (isDynamic && dynamicViewVariant !== 'sequence') {
    const { xynodes, xyedges } = diagramToXY(params)
    return {
      view: view.variant !== 'diagram' ?
        {
          ...view,
          variant: 'diagram',
        } :
        view,
      xynodes,
      xyedges,
    }
  }

  if (isDynamicViewWithFlow(view) && dynamicViewVariant === 'sequence') {
    const { xynodes, xyedges, layout } = sequenceLayoutToXY({
      view,
      flow: dynamicViewFlow(view),
      collapsedFlows: params.collapsedSequenceFlows,
    })
    // If layout changed from predefined, return new view with updated variant and layout
    if (layout !== view.sequenceLayout || view.variant !== dynamicViewVariant) {
      return {
        view: {
          ...view,
          sequenceLayout: layout,
          variant: dynamicViewVariant,
        },
        xynodes,
        xyedges,
      }
    }
    return {
      view,
      xynodes,
      xyedges,
    }
  }

  if (isElement && elementViewVariant === 'graph') {
    const { xynodes, xyedges } = graphViewToXY(params)
    return {
      view,
      xynodes,
      xyedges,
    }
  }

  const { xynodes, xyedges } = diagramToXY(params)

  return {
    view,
    xynodes,
    xyedges,
  }
}
