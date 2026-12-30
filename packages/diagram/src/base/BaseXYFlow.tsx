// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { SetRequired, Simplify } from 'type-fest'
import type { ViewPadding } from '../LikeC4Diagram.props'
import type { BaseEdge, BaseNode } from './types'
import { cx } from '@likec4/styles/css'
import { useMantineColorScheme } from '@mantine/core'
import {
  type ReactFlowProps,
  type ReactFlowState,
  EdgeLabelRenderer,
  ReactFlow,
  useStore,
  ViewportPortal,
} from '@xyflow/react'
import { defaultAriaLabelConfig } from '@xyflow/system'
import { type KeyboardEvent, useMemo, useState } from 'react'
import { isEmptyish } from 'remeda'
import { useCallbackRef } from '../hooks/useCallbackRef'
import { useUpdateEffect } from '../hooks/useUpdateEffect'
import { useIsZoomTooSmall, useXYFlow, useXYStoreApi } from '../hooks/useXYFlow'
import { roundDpr } from '../utils/roundDpr'
import { stopPropagation } from '../utils/xyflow'
import { type XYBackground, Background } from './Background'
import { Base } from './Base'
import { LargeGraphSize, MaxZoom, MinZoom } from './const'
import { EdgeLabelLayerContext } from './EdgeLabelLayerContext'
import { type KeyboardZoomAction, getKeyboardZoomAction } from './keyboardZoom'
import { StickyHeadersContext } from './StickyHeadersContext'
import { createTopPanels, TopPanelsContext, useTopPanelsBottom } from './TopPanels'

// React Flow renders a single, shared description element that every node (and
// every edge) references via `aria-describedby`, so this wording must hold for
// any focusable element. Enter/Space always selects the focused element and
// reveals its contextual actions; per-element `aria-label`s describe what those
// actions do (e.g. "Opens view ...").
const likec4AriaLabelConfig = {
  ...defaultAriaLabelConfig,
  'node.a11yDescription.default': 'Press Enter or Space to select this node and reveal its actions.',
  'node.a11yDescription.keyboardDisabled': 'Keyboard activation is disabled.',
  'edge.a11yDescription.default': 'Press Enter or Space to select this relationship and reveal its actions.',
}

function activateFocusedElement(event: KeyboardEvent) {
  if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) {
    return
  }
  const target = event.target
  if (!(target instanceof Element)) {
    return
  }
  const interactive = target.closest(
    'a,button,input,textarea,select,[role="button"],[role="link"],[contenteditable="true"]',
  )
  if (
    interactive
    && !interactive.classList.contains('react-flow__node')
    && !interactive.classList.contains('react-flow__edge')
  ) {
    return
  }
  const flowElement = target.closest<HTMLElement | SVGElement>(
    '.react-flow__node[data-id], .react-flow__edge[data-id]',
  )
  const view = flowElement?.ownerDocument.defaultView
  if (!flowElement || !view) {
    return
  }
  event.preventDefault()
  // Keep propagation so React Flow still updates selection and aria-live state.
  const rect = flowElement.getBoundingClientRect()
  flowElement.dispatchEvent(
    new view.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      detail: 1,
      view,
    }),
  )
}

export type BaseXYFlowProps<NodeType extends BaseNode, EdgeType extends BaseEdge> = Simplify<
  & {
    pannable: boolean
    zoomable: boolean
    nodesSelectable: boolean
    nodesDraggable: boolean
    showControls?: boolean
    background?: 'transparent' | 'solid' | XYBackground
    fitViewPadding?: ViewPadding | undefined
    /**
     * Headers of compounds follow the viewport, if it can be panned
     * @default false
     */
    stickyHeaders?: boolean
    /**
     * Space at the top of the viewport taken by panels outside of this canvas, in pixels.
     * The ones inside are `TopPanel`
     */
    stickyHeadersTop?: number
    onViewportResize?: undefined | (() => void)
    /**
     * Takes over the zoom shortcuts (Ctrl/Cmd with `+`, `-` or `0`) of the focused canvas
     * @param zoom does what the shortcut does by default
     */
    onKeyboardZoom?: undefined | ((action: KeyboardZoomAction, zoom: () => Promise<boolean>) => void)
  }
  & SetRequired<
    Omit<
      ReactFlowProps<NodeType, EdgeType>,
      // Omited props
      | 'defaultNodes'
      | 'defaultEdges'
      | 'fitViewOptions'
      | 'nodesSelectable'
      | 'nodesDraggable'
    >,
    // Required props
    | 'nodes'
    | 'edges'
    | 'onNodesChange'
    | 'onEdgesChange'
  >
>

export function BaseXYFlow<
  NodeType extends BaseNode,
  EdgeType extends BaseEdge,
>(
  {
    nodes,
    edges,
    onEdgesChange,
    onNodesChange,
    className,
    pannable,
    zoomable,
    nodesSelectable,
    nodesDraggable,
    background = 'dots',
    children,
    colorMode,
    fitViewPadding = 0,
    stickyHeaders: enableStickyHeaders = false,
    stickyHeadersTop = 0,
    zoomOnDoubleClick = false,
    nodeClickDistance = 2,
    onViewportResize,
    onKeyboardZoom,
    onMoveEnd,
    onNodeMouseEnter,
    onNodeMouseLeave,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
    onKeyDownCapture,
    ariaLabelConfig,
    nodesFocusable = nodesDraggable || nodesSelectable,
    edgesFocusable = false,
    showControls = false,
    minZoom = MinZoom,
    maxZoom = MaxZoom,
    ...props
  }: BaseXYFlowProps<NodeType, EdgeType>,
) {
  const fitViewOptions = useMemo(() => ({
    minZoom,
    // Fit-to-view never scales up beyond 1, even if `maxZoom` allows it
    maxZoom: Math.min(maxZoom, 1),
    padding: fitViewPadding,
    includeHiddenNodes: false,
  }), [fitViewPadding, minZoom, maxZoom])

  const isBgWithPattern = background !== 'transparent' && background !== 'solid'
  const isZoomTooSmall = useIsZoomTooSmall()
  const isLargeGraph = nodes.length + edges.length >= LargeGraphSize
  const [edgeLabelLayer, setEdgeLabelLayer] = useState<HTMLElement | null>(null)
  const [stickyHeadersLayer, setStickyHeadersLayer] = useState<HTMLElement | null>(null)
  const [topPanels] = useState(createTopPanels)
  const top = Math.max(stickyHeadersTop, useTopPanelsBottom(topPanels))
  const stickyHeaders = useMemo(
    () => stickyHeadersLayer && { layer: stickyHeadersLayer, top, nodeClickDistance },
    [stickyHeadersLayer, top, nodeClickDistance],
  )
  const xyflow = useXYFlow()
  const xystore = useXYStoreApi()
  const { colorScheme } = useMantineColorScheme()
  if (!colorMode) {
    colorMode = colorScheme === 'auto' ? 'system' : colorScheme
  }

  const tabIndex = props.tabIndex ?? (zoomable ? 0 : undefined)
  const hasAccessibleName = props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined
  const ariaLabel = hasAccessibleName || tabIndex === undefined ? props['aria-label'] : 'Interactive diagram'

  const onKeyDown = useCallbackRef((event: KeyboardEvent<HTMLDivElement>) => {
    props.onKeyDown?.(event)
    if (event.defaultPrevented || !zoomable) {
      return
    }
    const action = getKeyboardZoomAction(event.nativeEvent)
    if (!action) {
      return
    }
    event.preventDefault()
    const zoom = () => {
      switch (action) {
        case 'zoom-in':
          return xyflow.zoomIn()
        case 'zoom-out':
          return xyflow.zoomOut()
        case 'reset':
          return xyflow.fitView(fitViewOptions)
      }
    }
    if (onKeyboardZoom) {
      onKeyboardZoom(action, zoom)
      return
    }
    void zoom()
  })

  const diagram = (
    <ReactFlow<NodeType, EdgeType>
      colorMode={colorMode}
      nodes={nodes}
      edges={edges}
      className={cx(
        background === 'transparent' && 'bg-transparent',
        className,
      )}
      {...isZoomTooSmall && {
        ['data-likec4-zoom-small']: true,
      }}
      {...isLargeGraph && {
        ['data-likec4-large-graph']: true,
      }}
      zoomOnPinch={zoomable}
      zoomOnScroll={!pannable && zoomable}
      {...(!zoomable && {
        zoomActivationKeyCode: null,
      })}
      zoomOnDoubleClick={zoomOnDoubleClick}
      maxZoom={zoomable ? maxZoom : 1}
      minZoom={zoomable ? minZoom : 1}
      fitViewOptions={fitViewOptions}
      preventScrolling={zoomable || pannable}
      defaultMarkerColor={null}
      noDragClassName="nodrag"
      noPanClassName="nopan"
      noWheelClassName="nowheel"
      panOnScroll={pannable}
      panOnDrag={pannable}
      {...(!pannable && {
        panActivationKeyCode: null,
        selectionKeyCode: null,
      })}
      elementsSelectable={nodesSelectable}
      nodesFocusable={nodesFocusable}
      edgesFocusable={edgesFocusable}
      nodesDraggable={nodesDraggable}
      ariaLabelConfig={isEmptyish(ariaLabelConfig) ? likec4AriaLabelConfig : {
        ...likec4AriaLabelConfig,
        ...ariaLabelConfig,
      }}
      nodeDragThreshold={4}
      nodeClickDistance={nodeClickDistance}
      paneClickDistance={2}
      elevateNodesOnSelect={false} // or edges are not visible after select\
      selectNodesOnDrag={false}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onMoveEnd={useCallbackRef((event, { x, y, zoom }) => {
        /**
         * WORKAROUND
         * Viewport transform is not rounded to integers which results in blurry nodes on some resolution
         * https://github.com/xyflow/xyflow/issues/3282
         * https://github.com/likec4/likec4/issues/734
         */
        const roundedX = roundDpr(x), roundedY = roundDpr(y)
        if (x !== roundedX || y !== roundedY) {
          xystore.setState({ transform: [roundedX, roundedY, zoom] })
        }
        onMoveEnd?.(event, { x: roundedX, y: roundedY, zoom })
      })}
      onNodeMouseEnter={useCallbackRef((event, node) => {
        if (onNodeMouseEnter) {
          onNodeMouseEnter(event, node)
          return
        }
        onNodesChange([{
          id: node.id,
          type: 'replace',
          item: Base.setHovered(node, true),
        }])
      })}
      onNodeMouseLeave={useCallbackRef((event, node) => {
        if (onNodeMouseLeave) {
          onNodeMouseLeave(event, node)
          return
        }
        onNodesChange([{
          id: node.id,
          type: 'replace',
          item: Base.setHovered(node, false),
        }])
      })}
      onEdgeMouseEnter={useCallbackRef((event, edge) => {
        if (onEdgeMouseEnter) {
          onEdgeMouseEnter(event, edge)
          return
        }
        onEdgesChange([{
          id: edge.id,
          type: 'replace',
          item: Base.setHovered(edge, true),
        }])
      })}
      onEdgeMouseLeave={useCallbackRef((event, edge) => {
        if (onEdgeMouseLeave) {
          onEdgeMouseLeave(event, edge)
          return
        }
        onEdgesChange([{
          id: edge.id,
          type: 'replace',
          item: Base.setHovered(edge, false),
        }])
      })}
      onNodeDoubleClick={stopPropagation}
      onEdgeDoubleClick={stopPropagation}
      onKeyDownCapture={useCallbackRef((event) => {
        onKeyDownCapture?.(event)
        if (!event.defaultPrevented) {
          activateFocusedElement(event)
        }
      })}
      {...props}
      aria-label={ariaLabel}
      tabIndex={tabIndex}
      onKeyDown={onKeyDown}
    >
      {isBgWithPattern && <Background background={background} />}
      {onViewportResize && <ViewportResizeHanlder onViewportResize={onViewportResize} />}
      <EdgeLabelRenderer>
        <div ref={setEdgeLabelLayer} className="likec4-edge-label-layer" />
      </EdgeLabelRenderer>
      {enableStickyHeaders && pannable && (
        <ViewportPortal>
          <div ref={setStickyHeadersLayer} className="likec4-sticky-headers-layer" />
        </ViewportPortal>
      )}
      {children}
    </ReactFlow>
  )

  return (
    <EdgeLabelLayerContext.Provider value={edgeLabelLayer}>
      <StickyHeadersContext.Provider value={stickyHeaders}>
        <TopPanelsContext.Provider value={topPanels}>
          {diagram}
        </TopPanelsContext.Provider>
      </StickyHeadersContext.Provider>
    </EdgeLabelLayerContext.Provider>
  )
}

const selectDimensions = ({ width, height }: ReactFlowState) => (width || 1) * (height || 1)

const ViewportResizeHanlder = ({
  onViewportResize,
}: {
  onViewportResize: () => void
}) => {
  const square = useStore(selectDimensions)
  useUpdateEffect(onViewportResize, [square])

  return null
}
