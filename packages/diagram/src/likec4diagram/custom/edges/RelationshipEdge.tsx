// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { EdgeId, EdgeRouting, XYPoint } from '@likec4/core/types'
import type { XYPosition } from '@xyflow/react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { Types } from '../../types'
import { BBox, roundPoint } from '@likec4/core/geometry'
import { css, cx } from '@likec4/styles/css'
import { edgeControlPoints } from '@likec4/styles/recipes'
import { useRafEffect } from '@react-hookz/web'
import { EdgeLabelRenderer } from '@xyflow/react'
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react'
import { isNumber } from 'remeda'
import {
  EdgeActionButton,
  EdgeContainer,
  EdgeLabel,
  EdgeLabelContainer,
  EdgePath,
  memoEdge,
} from '../../../base-primitives'
import { useEnabledFeatures } from '../../../context/DiagramFeatures'
import { useCallbackRef } from '../../../hooks/useCallbackRef'
import { useCurrentViewRouting } from '../../../hooks/useCurrentView'
import { useDiagram } from '../../../hooks/useDiagram'
import { selectLabelRoutes } from '../../../hooks/useEdgeTracks'
import { useSetState } from '../../../hooks/useSetState'
import { useUpdateEffect } from '../../../hooks/useUpdateEffect'
import { useXYFlow, useXYStoreApi } from '../../../hooks/useXYFlow'
import { dragCorner } from '../../../utils/edge-corners'
import { edgeEndsFromNodes } from '../../../utils/edge-endpoints'
import { edgeLabelPosition } from '../../../utils/edge-label'
import {
  isSamePoint,
  leafNodeRects,
} from '../../../utils/xyflow'
import { EdgeDrifts } from './EdgeDrifts'
import { useControlPoints } from './useControlPoints'
import { useRelationshipEdgePath } from './useRelationshipEdgePath'

const labelDraggable = css({
  cursor: 'grab!',
  _active: {
    cursor: 'grabbing!',
  },
})

export const RelationshipEdge = memoEdge<Types.EdgeProps<'relationship'>>((props) => {
  const [isControlPointDragging, setIsControlPointDragging] = useState(false)

  const isControlPointDraggingRef = useRef(isControlPointDragging)
  isControlPointDraggingRef.current = isControlPointDragging

  const [isLabelDragging, setIsLabelDragging] = useState(false)
  const isLabelDraggingRef = useRef(isLabelDragging)
  isLabelDraggingRef.current = isLabelDragging

  const xyflow = useXYFlow()
  const xyflowStore = useXYStoreApi()
  const diagram = useDiagram()
  const {
    enableNavigateTo,
    enableReadOnly,
    enableCompareWithLatest,
  } = useEnabledFeatures()
  const enabledEditing = !enableReadOnly
  const routing = useCurrentViewRouting()
  const {
    id,
    selected = false,
    data: {
      labelBBox,
      labelXY,
      ...data
    },
  } = props

  const navigateTo = enableNavigateTo && !isControlPointDragging ? data.navigateTo : undefined

  const {
    controlPoints,
    setControlPoints,
    insertControlPoint,
  } = useControlPoints(props, routing)

  let edgePath = useRelationshipEdgePath({
    props,
    controlPoints,
    isControlPointDragging,
    routing,
  })

  let labelX = labelBBox?.x ?? 0,
    labelY = labelBBox?.y ?? 0

  // Internal state for label position during drag
  const [labelPos, setLabelPos] = useSetState<XYPosition>({
    x: labelXY?.x ?? labelX,
    y: labelXY?.y ?? labelY,
  }, isSamePoint)

  useUpdateEffect(() => {
    if (isControlPointDraggingRef.current || isLabelDraggingRef.current) {
      return
    }
    setLabelPos({
      x: labelX,
      y: labelY,
    })
  }, [labelX, labelY])

  const svgPathRef = useRef<SVGPathElement>(null)

  const labelTopLeftAt = (path: SVGPathElement): XYPosition => {
    const state = xyflowStore.getState()
    const placeAutomatically = routing === 'ortho' && !data.isLabelCustomized
    const others = placeAutomatically
      ? selectLabelRoutes(state).filter(route => route.id !== id)
      : []
    // Other edges can change tracks when these locally edited corners are committed.
    const committedRoutes = placeAutomatically
      ? selectLabelRoutes({
        ...state,
        edges: state.edges.map(edge =>
          edge.id === id && edge.type === 'relationship'
            ? { ...edge, data: { ...edge.data, controlPoints } }
            : edge
        ),
      })
      : []
    return edgeLabelPosition({
      path,
      segments: edgePath.segments,
      routing,
      size: { width: labelBBox?.width ?? 0, height: labelBBox?.height ?? 0 },
      obstacles: [
        ...leafNodeRects(state.nodeLookup.values()),
        ...others.flatMap(route => route.labelBBox ? [route.labelBBox] : []),
      ],
      routes: [
        ...edgePath.segments,
        ...others.flatMap(route => route.segments),
        ...committedRoutes.flatMap(route => route.segments),
      ],
      customized: data.isLabelCustomized ?? false,
    })
  }

  // Capture manual label offsets when editing starts. Automatic labels use zero offset
  // so they follow the placement algorithm; manually positioned labels retain their offset.
  const labelOffsetRef = useRef<XYPosition>({ x: 0, y: 0 })
  const captureLabelOffset = useCallbackRef(() => {
    const path = svgPathRef.current
    if (data.isLabelCustomized && path && labelBBox) {
      const topLeft = labelTopLeftAt(path)
      labelOffsetRef.current = { x: labelBBox.x - topLeft.x, y: labelBBox.y - topLeft.y }
    } else {
      labelOffsetRef.current = { x: 0, y: 0 }
    }
  })

  useRafEffect(() => {
    const path = svgPathRef.current
    if (!path || !isControlPointDragging) return
    // Move the label with the edge and preserve its offset from the automatic position.
    const topLeft = labelTopLeftAt(path)
    const offset = labelOffsetRef.current
    setLabelPos(
      roundPoint({
        x: topLeft.x + offset.x,
        y: topLeft.y + offset.y,
      }),
    )
  }, [edgePath.d, isControlPointDragging, routing])

  const updateEdgeData = useCallbackRef((controlPoints: XYPosition[]) => {
    // Save the automatic label position plus the captured offset.
    const topLeft = labelBBox && svgPathRef.current
      ? labelTopLeftAt(svgPathRef.current)
      : null
    if (topLeft && labelBBox) {
      const offset = labelOffsetRef.current
      diagram.updateEdgeData(id as EdgeId, {
        controlPoints,
        labelBBox: BBox.round({
          ...labelBBox,
          x: topLeft.x + offset.x,
          y: topLeft.y + offset.y,
        }),
      })
    } else {
      diagram.updateEdgeData(id as EdgeId, { controlPoints })
    }
    diagram.stopEditing(true)
    setIsControlPointDragging(false)
  })

  const onControlPointerStartMove = useCallbackRef(() => {
    captureLabelOffset()
    diagram.startEditing('edge')
    setIsControlPointDragging(true)
  })
  const onControlPointerCancelMove = useCallbackRef(() => {
    diagram.stopEditing()
    setIsControlPointDragging(false)
  })

  const onControlPointerFinishMove = useCallbackRef((points: XYPosition[]) => {
    setControlPoints(points)
    requestAnimationFrame(() => {
      updateEdgeData(points)
    })
  })
  const onControlPointerDelete = useCallbackRef((points: XYPosition[]) => {
    captureLabelOffset()
    diagram.startEditing('edge')
    setIsControlPointDragging(true)
    setControlPoints(points)
    requestAnimationFrame(() => {
      updateEdgeData(points)
    })
  })

  /**
   * Handle pointer down event on the edge to add new control points
   */
  const onEdgePointerDown = useCallbackRef((e: ReactPointerEvent<SVGElement>) => {
    if (e.pointerType !== 'mouse') {
      return
    }
    // Only respond to right-click or when edge is selected
    if (e.button !== 2 && !selected) {
      return
    }
    e.stopPropagation()
    e.preventDefault()

    diagram.startEditing('edge')
    const newControlPoints = insertControlPoint(
      roundPoint(
        xyflow.screenToFlowPosition(
          {
            x: e.clientX,
            y: e.clientY,
          },
          { snapToGrid: false },
        ),
      ),
    )
    diagram.updateEdgeData(id as EdgeId, { controlPoints: newControlPoints })
    diagram.stopEditing(true)
  })

  const updateLabelPosition = useCallbackRef((pos: XYPosition) => {
    if (labelBBox) {
      diagram.updateEdgeData(id as EdgeId, {
        labelBBox: BBox.round({ ...labelBBox, x: pos.x, y: pos.y }),
        isLabelCustomized: true,
      })
    }
    diagram.stopEditing(true)
    setIsLabelDragging(false)
  })

  /**
   * Handle pointer down on the edge label to drag it to a custom position.
   * Mirrors the control-point LMB drag.
   */
  const onLabelPointerDown = useCallbackRef((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !labelBBox || isControlPointDraggingRef.current) {
      return
    }
    const { domNode, edges, addSelectedEdges, unselectNodesAndEdges } = xyflowStore.getState()
    if (!domNode) {
      return
    }
    e.stopPropagation()

    // Grabbing the label selects its edge, so no prior click is needed
    if (!selected) {
      unselectNodesAndEdges({ edges: edges.filter(ed => ed.selected && ed.id !== id) })
      addSelectedEdges([id])
    }

    let hasMoved = false
    const initialPoint = { x: e.clientX, y: e.clientY }
    const clientPoint = { ...initialPoint }
    // Offset between the pointer and the label's top-left, so the label doesn't jump to the cursor
    const flowStart = xyflow.screenToFlowPosition(initialPoint, { snapToGrid: false })
    const grab = { x: flowStart.x - labelBBox.x, y: flowStart.y - labelBBox.y }
    let pos = { x: labelBBox.x, y: labelBBox.y }
    let animationFrameId: number | null = null

    const nextPos = (): XYPoint => {
      const { x, y } = xyflow.screenToFlowPosition(clientPoint, { snapToGrid: false })
      return { x: Math.round(x - grab.x), y: Math.round(y - grab.y) }
    }

    const onPointerMove = (ev: PointerEvent) => {
      clientPoint.x = ev.clientX
      clientPoint.y = ev.clientY
      if (!hasMoved && !isSamePoint(initialPoint, clientPoint)) {
        hasMoved = true
        diagram.startEditing('edge')
        setIsLabelDragging(true)
      }
      if (hasMoved) {
        animationFrameId ??= requestAnimationFrame(() => {
          animationFrameId = null
          const next = nextPos()
          if (next.x !== pos.x || next.y !== pos.y) {
            setLabelPos(pos = next)
          }
        })
      }
      ev.stopPropagation()
    }

    const onPointerUp = (ev: PointerEvent) => {
      ev.stopPropagation()
      domNode.removeEventListener('pointermove', onPointerMove, { capture: true })
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId)
        pos = nextPos()
      }
      if (hasMoved) {
        // Swallow the trailing click so dragging the label doesn't trigger navigation
        domNode.addEventListener('click', stopAndPrevent, { capture: true, once: true })
        updateLabelPosition(pos)
      }
    }

    domNode.addEventListener('pointermove', onPointerMove, { capture: true })
    domNode.addEventListener('pointerup', onPointerUp, { once: true, capture: true })
  })

  // Force hovered state when dragging control point
  if (isControlPointDragging && !props.data.hovered) {
    props = {
      ...props,
      data: {
        ...props.data,
        hovered: true,
      },
    }
  }

  const sequenceStepData = isNumber(props.data.stepnum) ?
    {
      isSequenceStep: true,
      stepNum: props.data.stepnum,
    } :
    undefined

  return (
    <>
      <EdgeContainer
        {...props}
        className={css({
          '& .react-flow__edge-interaction': {
            cursor: enabledEditing && selected ? '[copy]' : 'inherit',
          },
        })}>
        <EdgePath
          edgeProps={props}
          svgPath={edgePath.d}
          ref={svgPathRef}
          isDragging={isControlPointDragging}
          {...enabledEditing && {
            onEdgePointerDown,
          }} />
        {enableCompareWithLatest && (
          <EdgeDrifts
            edgeProps={props}
            svgPath={edgePath.d}
          />
        )}
        {labelBBox && (
          <EdgeLabelContainer
            edgeProps={props}
            labelPosition={isControlPointDragging || isLabelDragging ? labelPos : { x: labelX, y: labelY }}
            {...enabledEditing && {
              onPointerDown: onLabelPointerDown,
            }}
          >
            <EdgeLabel
              pointerEvents="all"
              className={enabledEditing ? labelDraggable : undefined}
              {...sequenceStepData}
              edgeProps={props}>
              {navigateTo && (
                <EdgeActionButton
                  ariaLabel="Navigate to view"
                  onClick={e => {
                    e.stopPropagation()
                    diagram.navigateTo(navigateTo)
                  }} />
              )}
            </EdgeLabel>
          </EdgeLabelContainer>
        )}
      </EdgeContainer>
      {/* Render control points above edge label  */}
      {enabledEditing && controlPoints.length > 0 && (
        <ControlPoints
          isControlPointDragging={isControlPointDragging}
          edgeProps={props}
          controlPoints={controlPoints}
          onMove={setControlPoints}
          routing={routing}
          onStartMove={onControlPointerStartMove}
          onCancelMove={onControlPointerCancelMove}
          onFinishMove={onControlPointerFinishMove}
          onDelete={onControlPointerDelete}
        />
      )}
    </>
  )
})
RelationshipEdge.displayName = 'RelationshipEdge'

const controlPointsClasses = edgeControlPoints()
function ControlPoints({
  isControlPointDragging,
  edgeProps,
  routing,
  controlPoints,
  onMove,
  onStartMove,
  onCancelMove,
  onFinishMove,
  onDelete,
}: {
  isControlPointDragging: boolean
  edgeProps: Types.EdgeProps<'relationship'>
  controlPoints: XYPosition[]
  onMove: (points: XYPosition[]) => void
  routing: EdgeRouting
  onStartMove: () => void
  onCancelMove: () => void
  onFinishMove: (points: XYPosition[]) => void
  onDelete: (points: XYPosition[]) => void
}) {
  const xyflowStore = useXYStoreApi()
  const xyflow = useXYFlow()
  const edgeId = edgeProps.data.id

  const controlPointsRef = useRef(controlPoints)
  controlPointsRef.current = controlPoints

  const onLmbControlPointerDown = (index: number, e: ReactPointerEvent<SVGCircleElement>, domNode: HTMLDivElement) => {
    let hasMoved = false
    let initialPoint = { x: e.clientX, y: e.clientY }
    let clientPoint = { ...initialPoint }

    let animationFrameId: number | null = null

    // Every frame starts from the corners at the press, so a corner the drag passes does not start to follow.
    const pressedControlPoints = [...controlPointsRef.current]
    let cp = pressedControlPoints
    let alone = false

    const onPointerMove = (e: PointerEvent) => {
      clientPoint.x = e.clientX
      clientPoint.y = e.clientY
      alone = e.altKey

      const isDragging = !isSamePoint(initialPoint, clientPoint)

      // Moved
      if (isDragging) {
        if (!hasMoved) {
          hasMoved = true
          onStartMove()
        }

        animationFrameId ??= requestAnimationFrame(() => {
          animationFrameId = null
          const { x, y } = xyflow.screenToFlowPosition(clientPoint, { snapToGrid: false })
          cp = dragCorner({
            index,
            point: { x: Math.trunc(x), y: Math.trunc(y) },
            controlPoints: pressedControlPoints,
            ...edgeEndsFromNodes(xyflowStore.getState().nodeLookup, edgeProps),
            dir: edgeProps.data.dir,
            routing,
            alone,
          })
          onMove(cp)
        })
      }

      e.stopPropagation()
    }

    const onPointerUp = (e: PointerEvent) => {
      e.stopPropagation()
      domNode.removeEventListener('pointermove', onPointerMove, {
        capture: true,
      })
      domNode.removeEventListener('click', stopAndPrevent, {
        capture: true,
      })
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId)
      }
      if (hasMoved) {
        onFinishMove(cp)
      } else {
        onCancelMove()
      }
    }

    domNode.addEventListener('pointermove', onPointerMove, {
      capture: true,
    })
    domNode.addEventListener('pointerup', onPointerUp, {
      once: true,
      capture: true,
    })
    // Handle click to prevent it from being handled by the edge #1945
    domNode.addEventListener('click', stopAndPrevent, {
      capture: true,
      once: true,
    })
  }

  const onRmbControlPointerDown = (index: number, e: ReactPointerEvent<SVGCircleElement>) => {
    const newControlPoints = [...controlPointsRef.current]
    if (newControlPoints.length <= 1 || index >= newControlPoints.length) {
      return
    }
    stopAndPrevent(e)

    newControlPoints.splice(index, 1)
    // Defer the update to avoid conflict with the pointerup event
    setTimeout(() => {
      onDelete(newControlPoints)
    }, 10)
  }

  const onControlPointerDown = useCallbackRef((e: ReactPointerEvent<SVGCircleElement>) => {
    const { domNode, addSelectedEdges, edges, unselectNodesAndEdges } = xyflowStore.getState()
    if (!domNode || e.pointerType !== 'mouse') {
      return
    }
    const index = parseFloat(e.currentTarget.getAttribute('data-control-point-index') || '')
    if (isNaN(index)) {
      throw new Error('data-control-point-index is not a number')
    }

    switch (e.button) {
      case 0: {
        e.stopPropagation()
        unselectNodesAndEdges({
          edges: edges.filter(ed => ed.selected && ed.id !== edgeId),
        })
        addSelectedEdges([edgeId])
        onLmbControlPointerDown(index, e, domNode)
        break
      }
      case 2:
        onRmbControlPointerDown(index, e)
        break
    }
  })

  const onControlPointerDblClick = useCallbackRef((e: ReactPointerEvent<SVGCircleElement>) => {
    if (e.pointerType !== 'mouse') {
      return
    }
    const index = parseFloat(e.currentTarget.getAttribute('data-control-point-index') || '')
    if (isNaN(index)) {
      console.error(e.currentTarget)
      throw new Error('data-control-point-index is not a number')
    }
    onRmbControlPointerDown(index, e)
  })

  return (
    <EdgeLabelRenderer>
      <EdgeContainer
        component="svg"
        className={controlPointsClasses.container}
        {...edgeProps}>
        <g
          data-active={isControlPointDragging ? true : undefined}
          className="group"
          onContextMenu={stopAndPrevent}>
          {controlPoints.map((p, i) => (
            <circle
              data-control-point-index={i}
              onPointerDownCapture={onControlPointerDown}
              onDoubleClick={onControlPointerDblClick}
              key={'controlPoints' + edgeId + '#' + i}
              className={cx('nodrag nopan', controlPointsClasses.point)}
              cx={p.x}
              cy={p.y}
            />
          ))}
        </g>
      </EdgeContainer>
    </EdgeLabelRenderer>
  )
}

const stopAndPrevent = (e: ReactMouseEvent | MouseEvent) => {
  e.stopPropagation()
  e.preventDefault()
}
