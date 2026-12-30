// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { OnMove, OnMoveEnd } from '@xyflow/system'
import type { MouseEvent as ReactMouseEvent, PropsWithChildren } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { Simplify } from 'type-fest'
import type { KeyboardZoomAction } from '../base/keyboardZoom'
import type { XYFlowInstance } from '../hooks/useXYFlow'
import type { LikeC4DiagramProperties, NodeRenderers } from '../LikeC4Diagram.props'
import type { Types } from './types'
import { type EdgeId, nonNullable } from '@likec4/core'
import { cx } from '@likec4/styles/css'
import { useCustomCompareMemo } from '@react-hookz/web'
import { Controls as XYFlowControls } from '@xyflow/react'
import { shallowEqual } from 'fast-equals'
import { useEffect, useRef, useState } from 'react'
import { isEmpty } from 'remeda'
import { BaseXYFlow } from '../base/BaseXYFlow'
import { IS_SERVER, TopPanelsHeight } from '../base/const'
import { useDiagramEventHandlers } from '../context'
import { useRootContainer } from '../context/RootContainerContext'
import {
  selectDiagramSnapshot,
  useCallbackRef,
  useDiagramSelector,
  useUpdateEffect,
  useXYFlow,
  useXYStoreApi,
} from '../hooks'
import { useDiagram } from '../hooks/useDiagram'
import { useEditorActorStateHasTag } from '../hooks/useEditorActor'
import { depsShallowEqual } from '../hooks/useUpdateEffect'
import { viewRouting } from '../utils/view-routing'
import { BuiltinEdges, BuiltinNodes } from './custom'
import { deriveToggledFeatures } from './state/machine.setup'
import { viewBounds } from './state/utils'
import { useNodeDragHandlers } from './useNodeDragHandlers'
import { selectGraphTopology } from './xyflow-graph/useGraphForceSimulation'
import { resolveControlledViewport, resolveInteractionEnabled, shouldCollapseSelectionOnClick } from './xyflow-props'

const edgeTypes = {
  relationship: BuiltinEdges.RelationshipEdge,
  'seq-step': BuiltinEdges.SequenceStepEdge,
}

const builtinNodes = {
  element: BuiltinNodes.ElementNode,
  deployment: BuiltinNodes.DeploymentNode,
  'compound-element': BuiltinNodes.CompoundElementNode,
  'compound-deployment': BuiltinNodes.CompoundDeploymentNode,
  'view-group': BuiltinNodes.ViewGroupNode,
  'seq-actor': BuiltinNodes.SequenceActorNode,
  'seq-subflow': BuiltinNodes.SequenceSubflowArea,
  'graph-element': BuiltinNodes.GraphElementNode,
}
function prepareNodeTypes(nodeTypes?: NodeRenderers): Types.NodeRenderers {
  if (!nodeTypes || isEmpty(nodeTypes)) {
    return builtinNodes
  }
  return {
    element: nodeTypes.element ?? builtinNodes.element,
    deployment: nodeTypes.deployment ?? builtinNodes.deployment,
    'compound-element': nodeTypes.compoundElement ?? builtinNodes['compound-element'],
    'compound-deployment': nodeTypes.compoundDeployment ?? builtinNodes['compound-deployment'],
    'view-group': nodeTypes.viewGroup ?? builtinNodes['view-group'],
    'seq-actor': nodeTypes.seqActor ?? builtinNodes['seq-actor'],
    'seq-subflow': nodeTypes.seqSubflow ?? builtinNodes['seq-subflow'],
    'graph-element': nodeTypes.graphElement ?? builtinNodes['graph-element'],
  }
}

const selectXYProps = selectDiagramSnapshot((snapshot) => {
  const { context: ctx, children } = snapshot
  const { enableReadOnly } = deriveToggledFeatures(snapshot)
  const controlledViewport = resolveControlledViewport(
    ctx.features.enableFitView,
    ctx.initialZoom,
    viewBounds(ctx),
  )

  const editorSnapshot = enableReadOnly ? null : children.editor?.getSnapshot()

  const isNotEditingEdge = enableReadOnly || editorSnapshot?.context.editing?.subject !== 'edge'

  const isGraphVariant = ctx.elementViewVariant === 'graph' && ctx.view._type === 'element'

  let nodesDraggable = !enableReadOnly && ctx.nodesDraggable
  // if dynamic view display mode is sequence, disable nodes draggable
  if ((ctx.dynamicViewVariant === 'sequence' && ctx.view._type === 'dynamic')) {
    nodesDraggable = false
  }
  // in "graph" display variant, dragging is a physics-driven, non-persisting interaction -
  // it doesn't mutate the model, so it stays available even in read-only mode
  if (isGraphVariant) {
    nodesDraggable = ctx.nodesDraggable
  }

  return ({
    enableReadOnly,
    isGraphVariant,
    graphTopology: isGraphVariant ? selectGraphTopology(ctx.xynodes, ctx.xyedges) : null,
    viewRouting: viewRouting(ctx.view),
    // During SSR, consider initialized as true to avoid flashing
    initialized: IS_SERVER || (ctx.initialized.xydata && ctx.initialized.xyflow),
    nodes: ctx.xynodes,
    edges: ctx.xyedges,
    pannable: ctx.pannable,
    zoomable: ctx.zoomable,
    minZoom: ctx.minZoom,
    maxZoom: ctx.maxZoom,
    nodesDraggable,
    nodesSelectable: ctx.nodesSelectable && isNotEditingEdge,
    fitViewPadding: ctx.fitViewPadding,
    enableFitView: ctx.features.enableFitView,
    enableControls: ctx.features.enableControls,
    enableStickyCompoundHeaders: ctx.features.enableStickyCompoundHeaders,
    ...(controlledViewport && {
      viewport: controlledViewport,
    }),
  })
}, (
  // Exclude graphTopology from comparison as it's derived from nodes and edges
  { nodes: aNodes, edges: aEdges, graphTopology: _aTopology, ...a },
  { nodes: bNodes, edges: bEdges, graphTopology: _bTopology, ...b },
) => {
  return shallowEqual(a, b) && shallowEqual(aNodes, bNodes) && shallowEqual(aEdges, bEdges)
})

export type LikeC4DiagramXYFlowProps = PropsWithChildren<
  Simplify<
    Pick<
      LikeC4DiagramProperties<any>,
      | 'background'
      | 'reactFlowProps'
      | 'renderNodes'
    >
  > & {
    /**
     * Space at the top, in pixels, that the headers of compounds keep free when they stick:
     * for a host with its own panels over the canvas
     * @default the height of the top panels, if the diagram shows its controls
     */
    stickyHeadersTop?: number | undefined
  }
>
export function LikeC4DiagramXYFlow({
  background = 'dots',
  reactFlowProps = {},
  children,
  renderNodes,
  stickyHeadersTop,
}: LikeC4DiagramXYFlowProps): JSX.Element {
  const {
    nodesDraggable: nodesDraggableOverride,
    elementsSelectable: nodesSelectableOverride,
    ...safeReactFlowProps
  } = reactFlowProps
  const diagram = useDiagram()
  // A canvas mounted again for a diagram that had one (a tab shown again) starts at the viewport the diagram kept,
  // not at xyflow's default: else its first frame shows the diagram at (0, 0, zoom 1) before `canvas.attach` puts it back
  const [defaultViewport] = useState(() => {
    const { initialized, viewport } = diagram.getContext()
    return initialized.xyflow ? { ...viewport } : undefined
  })
  let {
    enableReadOnly,
    isGraphVariant,
    graphTopology,
    initialized,
    nodes,
    edges,
    enableFitView,
    nodesDraggable,
    nodesSelectable,
    viewRouting,
    enableControls,
    enableStickyCompoundHeaders,
    ...props
  } = useDiagramSelector(selectXYProps)
  const isEditorLocked = useEditorActorStateHasTag('locked')
  nodesDraggable = resolveInteractionEnabled(nodesDraggable, nodesDraggableOverride, isEditorLocked)
  nodesSelectable = resolveInteractionEnabled(nodesSelectable, nodesSelectableOverride, isEditorLocked)

  const {
    onNodeContextMenu,
    onCanvasContextMenu,
    onEdgeContextMenu,
    onNodeClick,
    onEdgeClick,
    onCanvasClick,
    onCanvasDblClick,
  } = useDiagramEventHandlers()

  const $panning = useRootContainer()
  const xystore = useXYStoreApi()
  const xyflow = useXYFlow()

  // The actor outlives the canvas: tell it when the canvas goes away and comes back.
  // xyflow calls onInit once per store, so a canvas shown again (Activity, StrictMode)
  // attaches from here with the instance it got before.
  const instanceRef = useRef<XYFlowInstance | null>(null)
  useEffect(() => {
    if (instanceRef.current) {
      diagram.send({ type: 'canvas.attach', instance: instanceRef.current, xystore })
    }
    return () => diagram.send({ type: 'canvas.detach' })
  }, [diagram, xystore])
  const wasDragged = useRef(false)

  const nodeDragHandlers = useNodeDragHandlers({
      nodesDraggable,
      viewRouting,
      isGraphVariant,
      graphTopology,
      diagram,
    }),
    onMove: OnMove = useCallbackRef((event) => {
      const manually = !!event
      if (manually) {
        $panning.startPanning()
      } else {
        $panning.resetPanning()
      }
    }),
    onMoveEnd: OnMoveEnd = useCallbackRef((event, viewport) => {
      const manually = !!event
      if (manually) {
        $panning.stopPanning()
      } else {
        $panning.resetPanning()
      }
      diagram.send({
        type: 'xyflow.viewportMoved',
        viewport,
        manually,
      })
    }),
    onViewportResize = useCallbackRef(() => {
      diagram.send({ type: 'xyflow.resized' })
    }),
    onKeyboardZoom = useCallbackRef(async (action: KeyboardZoomAction, zoom: () => Promise<boolean>) => {
      // the diagram knows how to fit itself (a sequence may fit by its width)
      if (action === 'reset' && enableFitView) {
        diagram.fitDiagram()
        return
      }
      await zoom()
      if (action !== 'reset') {
        // React Flow reports it as a move by code, and the diagram would fit itself again on the next resize
        diagram.send({ type: 'xyflow.viewportMoved', viewport: xyflow.getViewport(), manually: true })
      }
    }),
    nodeTypes = useCustomCompareMemo(
      () => prepareNodeTypes(renderNodes),
      [renderNodes],
      depsShallowEqual,
    )

  useUpdateEffect(() => {
    console.warn('renderNodes changed - this might degrade performance')
  }, [nodeTypes])

  return (
    <BaseXYFlow<Types.AnyNode, Types.AnyEdge>
      nodes={nodes}
      edges={edges}
      className={cx(initialized ? 'initialized' : 'not-initialized')}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      stickyHeaders={enableStickyCompoundHeaders}
      stickyHeadersTop={stickyHeadersTop ?? (enableControls ? TopPanelsHeight : 0)}
      onNodesChange={useCallbackRef((changes) => {
        diagram.send({ type: 'xyflow.applyChanges', nodes: changes })
      })}
      onEdgesChange={useCallbackRef((changes) => {
        diagram.send({ type: 'xyflow.applyChanges', edges: changes })
      })}
      background={initialized ? background : 'transparent'}
      // Fitview is handled in onInit
      fitView={false}
      {...defaultViewport && { defaultViewport }}
      onNodeClick={useCallbackRef((e, node) => {
        if (e.isPropagationStopped()) {
          return
        }
        e.stopPropagation()
        const { nodes, edges, multiSelectionActive, addSelectedNodes } = xystore.getState()
        const collapseSelection = shouldCollapseSelectionOnClick({
          nodesSelectable,
          isNodeSelected: node.selected === true,
          selectedNodesCount: nodes.filter(n => n.selected).length,
          selectedEdgesCount: edges.filter(e => e.selected).length,
          hasModifierKey: e.ctrlKey || e.metaKey || e.shiftKey,
          multiSelectionActive,
          wasDragged: wasDragged.current,
        })
        if (collapseSelection) {
          addSelectedNodes([node.id])
        }
        diagram.send({ type: 'xyflow.nodeClick', node })
        onNodeClick?.(diagram.findDiagramNode(node.data.id)!, e)
      })}
      onEdgeClick={useCallbackRef((e, edge) => {
        if (e.isPropagationStopped()) {
          return
        }
        e.stopPropagation()
        diagram.send({ type: 'xyflow.edgeClick', edge })
        onEdgeClick?.(diagram.findDiagramEdge(edge.data.id)!, e)
      })}
      onEdgeDoubleClick={useCallbackRef((e, edge) => {
        if (e.isPropagationStopped()) {
          return
        }
        e.stopPropagation()
        diagram.send({ type: 'xyflow.edgeDoubleClick', edge })
      })}
      onDelete={useCallbackRef(({ nodes, edges }) => {
        if (enableReadOnly) {
          return
        }
        diagram.editorActor().send({
          type: 'delete.nodes-edges',
          nodeIds: nodes.map(node => node.data.id),
          edgeIds: edges.map(edge => edge.data.id),
        })
      })}
      {...enableReadOnly && {
        deleteKeyCode: null,
      }}
      onPaneClick={useCallbackRef((e) => {
        if (e.isPropagationStopped()) {
          return
        }
        e.stopPropagation()
        diagram.send({ type: 'xyflow.paneClick' })
        onCanvasClick?.(e as any)
      })}
      onDoubleClick={useCallbackRef(e => {
        if (e.isPropagationStopped()) {
          return
        }
        e.stopPropagation()
        e.preventDefault()
        diagram.send({ type: 'xyflow.paneDblClick' })
        onCanvasDblClick?.(e as any)
      })}
      onNodeMouseEnter={useCallbackRef((event, node) => {
        if (event.isPropagationStopped()) {
          return
        }
        event.stopPropagation()
        diagram.send({ type: 'xyflow.nodeMouseEnter', node })
      })}
      onNodeMouseLeave={useCallbackRef((event, node) => {
        if (event.isPropagationStopped()) {
          return
        }
        event.stopPropagation()
        diagram.send({ type: 'xyflow.nodeMouseLeave', node })
      })}
      onEdgeMouseEnter={useCallbackRef((event, edge) => {
        if (event.isPropagationStopped()) {
          return
        }
        event.stopPropagation()
        diagram.send({ type: 'xyflow.edgeMouseEnter', edge, event })
      })}
      onEdgeMouseLeave={useCallbackRef((event, edge) => {
        if (event.isPropagationStopped()) {
          return
        }
        event.stopPropagation()
        diagram.send({ type: 'xyflow.edgeMouseLeave', edge, event })
      })}
      onMove={onMove}
      onMoveEnd={onMoveEnd}
      onKeyboardZoom={onKeyboardZoom}
      onInit={useCallbackRef((instance) => {
        instanceRef.current = instance
        diagram.send({ type: 'canvas.attach', instance, xystore })
      })}
      onNodeContextMenu={useCallbackRef((event, node) => {
        const diagramNode = diagram.findDiagramNode(node.data.id)
        if (diagramNode) {
          onNodeContextMenu?.(diagramNode, event)
        }
      })}
      onEdgeContextMenu={useCallbackRef((event, edge) => {
        const diagramEdge = nonNullable(
          diagram.findDiagramEdge(edge.id as EdgeId),
          `diagramEdge ${edge.id} not found`,
        )
        onEdgeContextMenu?.(diagramEdge, event)
      })}
      {...onCanvasContextMenu && {
        onPaneContextMenu: onCanvasContextMenu as ((event: ReactMouseEvent | MouseEvent) => void),
      }}
      {...enableFitView && {
        onViewportResize,
      }}
      nodesFocusable
      edgesFocusable
      elevateEdgesOnSelect={!enableReadOnly}
      zIndexMode="manual"
      {...nodeDragHandlers}
      {...props}
      {...safeReactFlowProps}
      onPointerDownCapture={useCallbackRef(() => {
        // Keep the drag flag through drag-stop and the subsequent click, until the next gesture.
        wasDragged.current = false
      })}
      onNodeDragStart={useCallbackRef((event, node, nodes) => {
        wasDragged.current = true
        nodeDragHandlers?.onNodeDragStart(event, node, nodes)
      })}
      nodesDraggable={nodesDraggable}
      nodesSelectable={nodesSelectable}>
      {enableControls && (
        <Controls
          fitViewPadding={props.fitViewPadding}
          minZoom={props.minZoom}
          maxZoom={props.maxZoom}
        />
      )}
      {children}
    </BaseXYFlow>
  )
}

const Controls = (
  { fitViewPadding, minZoom, maxZoom }: Pick<typeof selectXYProps.Out, 'fitViewPadding' | 'minZoom' | 'maxZoom'>,
) => (
  <XYFlowControls
    showInteractive={false}
    fitViewOptions={{
      padding: fitViewPadding,
      minZoom,
      // Fit-to-view never scales up beyond 1, even if `maxZoom` allows it
      maxZoom: Math.min(maxZoom, 1),
      duration: 350,
    }}
    position="bottom-left"
  />
)
