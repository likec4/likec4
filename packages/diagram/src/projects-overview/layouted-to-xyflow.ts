import type {
  LayoutedProjectEdge,
  LayoutedProjectNode,
  LayoutedProjectsNode,
  LayoutedProjectsView,
} from '@likec4/core/compute-view'
import type { ProjectsOverviewTypes } from './_types'
import { map } from 'remeda'
import { ZIndexes } from '../base/const'

export function layoutedProjectsViewToXYFlow(
  view: LayoutedProjectsView,
): {
  xynodes: ProjectsOverviewTypes.Node[]
  xyedges: ProjectsOverviewTypes.Edge[]
} {
  return {
    xynodes: map(view.nodes.filter(isProjectNode), projectNodeToXY),
    xyedges: map(view.edges, projectEdgeToXY),
  }
}

function isProjectNode(node: LayoutedProjectsNode): node is LayoutedProjectNode {
  return node.kind === '@project'
}

function projectNodeToXY(
  { id, x, y, width, height, ...node }: LayoutedProjectNode,
): ProjectsOverviewTypes.Node {
  return {
    id,
    position: { x, y },
    type: 'project',
    initialWidth: width,
    initialHeight: height,
    draggable: false,
    deletable: false,
    zIndex: ZIndexes.Element,
    style: {
      width,
      height,
    },
    data: {
      id,
      width,
      height,
      ...node,
    },
  }
}

function projectEdgeToXY(
  { id, source, target, ...edge }: LayoutedProjectEdge,
): ProjectsOverviewTypes.Edge {
  return {
    id,
    source,
    target,
    type: 'relationship',
    zIndex: ZIndexes.Edge,
    deletable: false,
    data: {
      id,
      technology: null,
      labelBBox: null,
      ...edge,
    },
  }
}
