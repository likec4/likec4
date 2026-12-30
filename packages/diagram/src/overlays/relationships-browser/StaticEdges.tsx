// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { XYPoint } from '@likec4/core/types'
import type { RelationshipsBrowserTypes } from './_types'
import type { RelationshipsBrowserSnapshot } from './actor'
import { css, cx } from '@likec4/styles/css'
import { useReactFlow, useStore, ViewportPortal } from '@xyflow/react'
import { Position } from '@xyflow/system'
import { type MouseEvent, type ReactNode, memo, useEffect, useMemo } from 'react'
import { EdgeLabelContainer } from '../../base-primitives'
import { isInArea, useAreaAroundViewport } from '../../base/areaAroundViewport'
import { ZIndexes } from '../../base/const'
import { absoluteBoxes } from '../../base/useNodesInArea'
import { useCallbackRef } from '../../hooks/useCallbackRef'
import { useShownInBatches } from '../../hooks/useShownInBatches'
import { isZoomTooSmall, useCurrentZoomAtLeast, useIsZoomTooSmall } from '../../hooks/useXYFlow'
import { edgePathThroughLabel } from '../../utils/edge-path-through-label'
import { type DashedPart, type StaticLine, type StaticLines, staticLines } from '../../utils/static-lines'
import { edgeColor, RelationshipEdgeLabel, useColoredEdge } from './custom/RelationshipEdgeLabel'
import { useRelationshipsBrowser, useRelationshipsBrowserState } from './hooks'

type Edge = RelationshipsBrowserTypes.Edge

/**
 * How many labels may appear per frame
 */
const LABELS_BATCH = 20

/**
 * Below this zoom dashes are too small to see, but there are too many of them to paint fast
 */
const MIN_DASHES_ZOOM = 0.25

const isEmphasized = (edge: Edge) => edge.selected === true || edge.data.hovered === true

/**
 * Edges of a large graph that need all features of React Flow: hovered and selected.
 * All others are drawn by {@link StaticEdges}
 */
export const emphasizedEdges = (edges: Edge[]): Edge[] => edges.filter(isEmphasized)

const selectEdges = ({ context }: RelationshipsBrowserSnapshot) => ({
  edges: context.xyedges,
  nodes: context.xynodes,
  layouted: context.layouted,
  isGlobalScope: context.scope === 'global',
  dimmed: context.xyedges.find(edge => !isEmphasized(edge))?.data.dimmed ?? false,
})

/**
 * Edges of a large graph.
 *
 * React Flow keeps several DOM elements and store subscriptions per edge, that run on every frame of pan and zoom.
 * Here all lines are a few shared paths, and labels are rendered only near the viewport.
 */
export const StaticEdges = memo(() => {
  const { edges, nodes, layouted, isGlobalScope, dimmed } = useRelationshipsBrowserState(selectEdges)
  // Selection and hover change nodes and edges, but not the lines
  const lines = useMemo(() => staticLines(edgeLines(nodes, edges, isGlobalScope)), [layouted, isGlobalScope])
  useLineHover(lines)

  return (
    <>
      <ViewportPortal>
        <Lines lines={lines} dimmed={dimmed !== false} />
      </ViewportPortal>
      <Labels edges={edges} />
    </>
  )
})
StaticEdges.displayName = 'StaticEdges'

function edgeLines(
  nodes: RelationshipsBrowserTypes.AnyNode[],
  edges: Edge[],
  isGlobalScope: boolean,
): StaticLine[] {
  const boxes = absoluteBoxes(nodes)
  const ports = new Map<string, XYPoint>()
  for (const node of nodes) {
    const box = boxes.get(node.id)
    for (const handle of node.handles ?? []) {
      if (box && handle.id) {
        ports.set(handle.id, { x: box.x + handle.x, y: box.y + handle.y })
      }
    }
  }
  return edges.flatMap((edge): StaticLine | [] => {
    const source = ports.get(edge.sourceHandle ?? ''),
      target = ports.get(edge.targetHandle ?? '')
    if (!source || !target) {
      return []
    }
    const [path] = edgePathThroughLabel({
      sourceX: source.x,
      sourceY: source.y,
      sourcePosition: Position.Right,
      targetX: target.x,
      targetY: target.y,
      targetPosition: Position.Left,
    }, edge.data.labelBBox)
    return {
      id: edge.id,
      path,
      style: `${edgeColor(edge.data, isGlobalScope)} ${edge.data.line}`,
      isDashed: edge.data.line !== 'solid',
    }
  })
}

const DASHES: Record<string, string> = {
  dotted: '1,8',
  dashed: '8,10',
}

const svg = css({
  position: 'absolute',
  top: '0',
  left: '0',
  width: '[1px]',
  height: '[1px]',
  overflow: 'visible',
  pointerEvents: 'none',
  // Own layer, otherwise the browser compares the lines with every node on every frame of pan and zoom
  willChange: 'transform',
  _print: {
    willChange: 'auto',
  },
  transition: '[opacity 200ms ease-out]',
  '&[data-likec4-dimmed]': {
    opacity: '[0.25]',
  },
})

const linePath = css({
  fill: 'none',
  stroke: 'var(--xy-edge-stroke)',
  strokeWidth: 'var(--xy-edge-stroke-width)',
  strokeLinecap: 'round',
})

// Replaced by dashed parts
const wholeDashedLine = css({
  '[data-with-dashes] &': {
    display: 'none',
  },
})

const arrowPath = css({
  fill: 'var(--xy-edge-stroke)',
  _smallZoom: {
    display: 'none',
  },
})

const Colored = ({ color, children }: { color: string | undefined; children: ReactNode }) => (
  <g className="likec4-edge-container" data-likec4-color={color}>{children}</g>
)

const Lines = memo(({ lines: { lines, dashed, arrows }, dimmed }: { lines: StaticLines; dimmed: boolean }) => {
  const withDashes = useCurrentZoomAtLeast(MIN_DASHES_ZOOM)
  return (
    <svg
      className={svg}
      style={{ zIndex: ZIndexes.Edge - 1 }}
      {...dimmed && { 'data-likec4-dimmed': true }}
      {...withDashes && { 'data-with-dashes': true }}
    >
      {useMemo(() =>
        lines.map(({ style, path, isDashed }, i) => (
          <Colored key={i} color={style.split(' ')[0]}>
            <path className={cx(linePath, isDashed && wholeDashedLine)} d={path} />
          </Colored>
        )), [lines])}
      {withDashes && dashed.length > 0 && <DashedLines parts={dashed} />}
      {useMemo(() =>
        arrows.map(({ style, path }, i) => (
          <Colored key={i} color={style.split(' ')[0]}>
            <path className={arrowPath} d={path} />
          </Colored>
        )), [arrows])}
    </svg>
  )
})
Lines.displayName = 'Lines'

function DashedLines({ parts }: { parts: DashedPart[] }) {
  const area = useAreaAroundViewport({ enabled: true })
  return parts.map(part => area && isInArea(area, part.box) && <DashedLinesPart key={part.id} part={part} />)
}

const DashedLinesPart = memo(({ part: { style, path } }: { part: DashedPart }) => {
  const [color, line = ''] = style.split(' ')
  return (
    <Colored color={color}>
      <path className={linePath} d={path()} strokeDasharray={DASHES[line]} />
    </Colored>
  )
})
DashedLinesPart.displayName = 'DashedLinesPart'

/**
 * How close the pointer should be to hover the line, same as for other edges
 */
const HOVER_DISTANCE = 10

/**
 * Finds the line under the pointer. When it is hovered, React Flow renders the edge under the pointer,
 * and handles further events.
 */
function useLineHover(lines: StaticLines) {
  const browser = useRelationshipsBrowser()
  const { screenToFlowPosition, getZoom } = useReactFlow()
  const domNode = useStore(s => s.domNode)

  const onPointer = useCallbackRef((event: PointerEvent) => {
    const isOverPane = event.target instanceof Element && event.target.classList.contains('react-flow__pane')
    // Lines are too close to each other to choose one
    if (!isOverPane || isZoomTooSmall(getZoom())) {
      return
    }
    const id = lines.lineAt(screenToFlowPosition({ x: event.clientX, y: event.clientY }), HOVER_DISTANCE)
    const { xyedges } = browser.getState()
    const hovered = xyedges.find(edge => edge.data.hovered)
    if (hovered?.id === (id ?? undefined)) {
      return
    }
    const edge = id && xyedges.find(edge => edge.id === id)
    if (edge) {
      browser.send({ type: 'xyflow.edgeMouseEnter', edge })
    } else if (hovered) {
      // The pointer left before the edge was rendered
      browser.send({ type: 'xyflow.edgeMouseLeave', edge: hovered })
    }
  })

  useEffect(() => {
    if (!domNode) {
      return
    }
    const listeners = new AbortController()
    domNode.addEventListener('pointermove', onPointer, listeners)
    // Touch has no hover
    domNode.addEventListener('pointerdown', onPointer, listeners)
    return () => listeners.abort()
  }, [domNode, onPointer])
}

function Labels({ edges }: { edges: Edge[] }) {
  // Labels are not readable, and not displayed, when zoom is too small
  const area = useAreaAroundViewport({ enabled: !useIsZoomTooSmall() })
  const visible = useMemo(() =>
    new Set(
      area
        ? edges.flatMap(({ id, data: { labelBBox } }) => labelBBox && isInArea(area, labelBBox) ? id : [])
        : [],
    ), [edges, area])
  const shown = useShownInBatches(visible, LABELS_BATCH)
  if (shown.size === 0) {
    return null
  }
  return edges.map(edge => shown.has(edge.id) && <Label key={edge.id} edge={edge} />)
}

/**
 * The label stays when the edge is hovered and React Flow renders its own label above.
 * If it was removed, there would be no event when the pointer leaves it at the same moment.
 */
const Label = memo(({ edge }: { edge: Edge }) => {
  const browser = useRelationshipsBrowser()
  const edgeProps = useColoredEdge(edge)
  return (
    <EdgeLabelContainer
      edgeProps={edgeProps}
      onMouseEnter={useCallbackRef(() => {
        browser.send({ type: 'xyflow.edgeMouseEnter', edge })
      })}
      onMouseLeave={useCallbackRef((event: MouseEvent) => {
        const isSameEdge = event.relatedTarget instanceof Element
          && event.relatedTarget.closest('.likec4-edge-label-container')?.querySelector('[data-edge-id]')
            ?.getAttribute('data-edge-id') === edge.id
        if (!isSameEdge) {
          browser.send({ type: 'xyflow.edgeMouseLeave', edge })
        }
      })}
      {...isEmphasized(edge) && { style: { opacity: 0 } }}
    >
      <RelationshipEdgeLabel edgeProps={edgeProps} />
    </EdgeLabelContainer>
  )
})
Label.displayName = 'Label'
