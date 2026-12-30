import type { EdgeChange, NodeChange, OnMove, OnMoveEnd } from '@xyflow/react'
import type { MouseEvent } from 'react'
import type { OverviewBundle, OverviewHighlight } from './derive'
import type { ProjectsMapTypes, ProjectsMapXYFlowInstance } from './types'
import { useCallbackRef } from '@likec4/diagram'
import { BaseXYFlow, useRootContainer } from '@likec4/diagram/custom'
import { cx } from '@likec4/styles/css'
import { BundleBadges } from './BundleBadges'
import { useMapDispatch } from './MapContext'
import { RelationshipEdge } from './MapEdges'
import { GroupNode, ProjectNode } from './MapNodes'

const nodeTypes: ProjectsMapTypes.NodeRenderers = {
  project: ProjectNode,
  'project-group': GroupNode,
}

const edgeTypes = {
  relationship: RelationshipEdge,
}

export interface ProjectsMapCanvasProps {
  nodes: ProjectsMapTypes.Node[]
  edges: ProjectsMapTypes.Edge[]
  bundles: ReadonlyArray<OverviewBundle>
  highlight: OverviewHighlight
  initialized: boolean
  onInit: (instance: ProjectsMapXYFlowInstance) => void
}

/**
 * Canvas of the projects map. Forwards xyflow events to the map state.
 */
export function ProjectsMapCanvas({
  nodes,
  edges,
  bundles,
  highlight,
  initialized,
  onInit,
}: ProjectsMapCanvasProps) {
  const dispatch = useMapDispatch()
  const { startPanning, stopPanning, resetPanning } = useRootContainer()

  // Reduced-graphics styles apply only while the viewport moves. A null event means a programmatic move.
  const onMove: OnMove = useCallbackRef((event) => {
    if (event) {
      startPanning()
    } else {
      resetPanning()
    }
  })
  const onMoveEnd: OnMoveEnd = useCallbackRef((event) => {
    if (event) {
      stopPanning()
    } else {
      resetPanning()
    }
  })

  const onNodeClick = useCallbackRef((event: MouseEvent, node: ProjectsMapTypes.Node) => {
    event.stopPropagation()
    dispatch({ type: 'node.click', node })
  })
  const onEdgeClick = useCallbackRef((event: MouseEvent) => {
    event.stopPropagation()
  })
  const onPaneClick = useCallbackRef((event: MouseEvent) => {
    event.stopPropagation()
    dispatch({ type: 'pane.click' })
  })
  const onDoubleClick = useCallbackRef((event: MouseEvent) => {
    event.stopPropagation()
    dispatch({ type: 'fit' })
  })
  const onNodesChange = useCallbackRef((changes: NodeChange<ProjectsMapTypes.Node>[]) => {
    dispatch({ type: 'nodes.change', changes })
  })
  const onEdgesChange = useCallbackRef((changes: EdgeChange<ProjectsMapTypes.Edge>[]) => {
    dispatch({ type: 'edges.change', changes })
  })
  const onNodeMouseEnter = useCallbackRef((_event: MouseEvent, node: ProjectsMapTypes.Node) => {
    dispatch({ type: 'node.hover', nodeId: node.id, hovered: true })
  })
  const onNodeMouseLeave = useCallbackRef((_event: MouseEvent, node: ProjectsMapTypes.Node) => {
    dispatch({ type: 'node.hover', nodeId: node.id, hovered: false })
  })
  const onEdgeMouseEnter = useCallbackRef((_event: MouseEvent, edge: ProjectsMapTypes.Edge) => {
    dispatch({ type: 'edge.hover', edgeId: edge.id, hovered: true })
  })
  const onEdgeMouseLeave = useCallbackRef((_event: MouseEvent, edge: ProjectsMapTypes.Edge) => {
    dispatch({ type: 'edge.hover', edgeId: edge.id, hovered: false })
  })

  return (
    <BaseXYFlow<ProjectsMapTypes.Node, ProjectsMapTypes.Edge>
      nodes={nodes}
      edges={edges}
      className={cx(initialized ? 'initialized' : 'not-initialized', 'projects-map')}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      fitView={false}
      onNodeClick={onNodeClick}
      onEdgeClick={onEdgeClick}
      onPaneClick={onPaneClick}
      onDoubleClick={onDoubleClick}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeMouseEnter={onNodeMouseEnter}
      onNodeMouseLeave={onNodeMouseLeave}
      onEdgeMouseEnter={onEdgeMouseEnter}
      onEdgeMouseLeave={onEdgeMouseLeave}
      onInit={onInit}
      onMove={onMove}
      onMoveEnd={onMoveEnd}
      nodesDraggable={false}
      nodesSelectable
      pannable
      zoomable
      background="dots"
    >
      <BundleBadges bundles={bundles} highlight={highlight} />
    </BaseXYFlow>
  )
}
