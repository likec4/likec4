import type { ComputedProjectsView, LayoutedProjectsView } from '@likec4/core/compute-view'
import type { Writable } from 'type-fest'
import type { BoundingBox, GraphvizJson, GVPos } from './types-dot'
import {
  type BBox as LabelBBox,
  type ComputedEdge,
  type ComputedView,
  type DiagramEdge,
  type DiagramNode,
  type EdgeId,
  type LayoutedDynamicView,
  type LayoutedView,
  type Point,
  _layout,
  _stage,
} from '@likec4/core'
import { BBox } from '@likec4/core/geometry'
import { invariant } from '@likec4/core/utils'
import { logger } from '@likec4/log'
import { hasAtLeast, isTruthy } from 'remeda'
import { EDGE_LABEL_MAX_CHARS, EDGE_LABEL_MAX_LINES, wrap } from './dot-labels'
import { placeEdgeLabels } from './place-edge-label'
import { edgeLabelBox } from './text-metrics'
import { inchToPx, pointToPx } from './utils'

function parseBB(bb: string | undefined): BoundingBox {
  const [llx, lly, urx, ury] = bb
    ? (bb.split(',').map(p => pointToPx(+p)) as [number, number, number, number])
    : [0, 0, 0, 0]
  const width = Math.round(urx - llx)
  const height = Math.round(lly - ury)
  return {
    // x: llx - width / 2,
    // y: lly - height / 2,
    x: Math.round(llx),
    y: Math.round(ury),
    width,
    height,
  }
}

function parsePos(pos: string): GVPos {
  try {
    const [x, y] = pos.split(',') as [string, string]
    return {
      x: pointToPx(parseFloat(x)),
      y: pointToPx(parseFloat(y)),
    }
  } catch (e) {
    throw new Error(`Failed on parsing pos: ${pos}`, { cause: e })
  }
}

function parseNode(nodeObj: GraphvizJson.GvNodeObject): BoundingBox {
  // const cpos = prsePos(posStr, page)
  const { x, y } = parsePos(nodeObj.pos)
  const w = inchToPx(parseFloat(nodeObj.width))
  const h = inchToPx(parseFloat(nodeObj.height))
  return {
    x: x - Math.round(w / 2),
    y: y - Math.round(h / 2),
    width: w,
    height: h,
  }
}

function parseLabelBbox(
  labelDrawOps: GraphvizJson.LabelDrawOps[] | undefined,
  [containerX, containerY]: Point = [0, 0],
): LabelBBox | null {
  if (!labelDrawOps || labelDrawOps.length === 0) {
    return null
  }
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity

  let fontSize = 13

  try {
    for (const draw of labelDrawOps) {
      if (draw.op === 'F') {
        fontSize = pointToPx(draw.size)
        continue
      }
      if (draw.op === 'T') {
        let x = pointToPx(draw.pt[0]) - containerX
        let width = pointToPx(draw.width)
        switch (draw.align) {
          case 'r':
            x -= width
            break
          case 'c':
            x -= Math.round(width / 2)
            break
        }

        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x + width)

        let y = pointToPx(draw.pt[1]) - containerY
        minY = Math.min(minY, Math.round(y - fontSize))
        maxY = Math.max(maxY, y)
      }
    }
  } catch (e) {
    logger.warn(`Failed on parsing label draw ops: \n{labelDrawOps}`, { e, labelDrawOps })
    return null
  }

  // If no draw.op === 'T' found, return null
  if (minX === Infinity) {
    return null
  }
  const padding = 2
  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + 2 * padding,
    height: maxY - minY + 2 * padding,
  }
}

// Discussion:
//   https://forum.graphviz.org/t/how-to-interpret-graphviz-edge-coordinates-from-xdot-or-json/879/11
// Example:
//   https://github.com/hpcc-systems/Visualization/blob/trunk/packages/graph/workers/src/graphviz.ts#L38-L93
function parseEdgePoints(
  { _draw_, likec4_id = '???' as EdgeId }: GraphvizJson.Edge,
  viewId: string = '<unknown view>',
): DiagramEdge['points'] {
  try {
    const bezierOps = _draw_.filter((v): v is GraphvizJson.DrawOps.BSpline => v.op.toLowerCase() === 'b')
    invariant(hasAtLeast(bezierOps, 1), `view ${viewId} edge ${likec4_id} should have at least one bezier draw op`)
    if (bezierOps.length > 1) {
      logger.warn(`view ${viewId} edge ${likec4_id} has more than one bezier draw op, using the first one only`)
    }
    const points = bezierOps[0].points.map(p => pointToPx(p))
    invariant(hasAtLeast(points, 2), `view ${viewId} edge ${likec4_id} should have at least two points`)
    return points
  } catch (e) {
    throw new Error(`failed on parsing view ${viewId} edge ${likec4_id} _draw_:\n${JSON.stringify(_draw_, null, 2)}`, {
      cause: e,
    })
  }
}

function boxCenter({ x, y, width, height }: BoundingBox): Point {
  return [x + width / 2, y + height / 2]
}

// Point where the ray from the center of `box` towards `to` crosses its border
function clipToBorder(box: BoundingBox, to: Point): Point {
  const [cx, cy] = boxCenter(box)
  const dx = to[0] - cx
  const dy = to[1] - cy
  if (dx === 0 && dy === 0) {
    return [cx, cy]
  }
  const scale = Math.min(
    dx === 0 ? Infinity : (box.width / 2) / Math.abs(dx),
    dy === 0 ? Infinity : (box.height / 2) / Math.abs(dy),
    1,
  )
  return [Math.round(cx + dx * scale), Math.round(cy + dy * scale)]
}

// Graphviz leaves an edge without `_draw_` when spline routing fails ("triangulation failed"):
// draw it straight as a degenerate cubic bezier rather than failing the whole view.
export function straightEdgePoints(source: BoundingBox, target: BoundingBox): DiagramEdge['points'] {
  const start = clipToBorder(source, boxCenter(target))
  const end = clipToBorder(target, boxCenter(source))
  const at = (ratio: number): Point => [
    Math.round(start[0] + (end[0] - start[0]) * ratio),
    Math.round(start[1] + (end[1] - start[1]) * ratio),
  ]
  return [start, at(1 / 3), at(2 / 3), end]
}

function middleOf(points: DiagramEdge['points']): GVPos {
  const [x0, y0] = points[0]
  const [x1, y1] = points[points.length - 1]!
  return { x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2) }
}

function parseGraphvizEdge(
  graphvizEdge: GraphvizJson.Edge,
  { id, source, target, dir, label, description, ...computedEdge }: ComputedEdge,
  viewId: string,
  measuredLabels: boolean,
  nodeBoxes: ReadonlyMap<string, BoundingBox>,
): DiagramEdge {
  const isBack = graphvizEdge.dir === 'back' || dir === 'back'

  let points: DiagramEdge['points']
  const sourceBox = nodeBoxes.get(source)
  const targetBox = nodeBoxes.get(target)
  const unrouted = !graphvizEdge._draw_ && sourceBox !== undefined && targetBox !== undefined
  if (unrouted) {
    logger.warn(`view ${viewId} edge ${id} was not routed by graphviz, drawing it straight`)
    // The printers emit a back edge target -> source, so its Graphviz points (and markers) run that way
    points = dir === 'back' ? straightEdgePoints(targetBox, sourceBox) : straightEdgePoints(sourceBox, targetBox)
  } else {
    points = parseEdgePoints(graphvizEdge, viewId)
  }

  // An unrouted edge has no label position from Graphviz either: measure its label anyway
  const box = measuredLabels || unrouted ? edgeLabelBox({ label, technology: computedEdge.technology }) : null
  const labelPos = graphvizEdge.lp ?? graphvizEdge.xlp
  let labelBBox: LabelBBox | null
  if (box && (labelPos || unrouted)) {
    // Label was measured, Graphviz reserved exact size, position it by the center
    // (the middle of the line when Graphviz did not route the edge)
    const { x, y } = labelPos ? parsePos(labelPos) : middleOf(points)
    labelBBox = {
      x: Math.round(x - box.width / 2),
      y: Math.round(y - box.height / 2),
      width: box.width,
      height: box.height,
    }
    label = box.label
  } else {
    labelBBox = parseLabelBbox(graphvizEdge._ldraw_ ?? graphvizEdge._tldraw_ ?? graphvizEdge._hldraw_)
    label = (label && labelBBox)
      ? wrap(label, { maxchars: EDGE_LABEL_MAX_CHARS, maxLines: EDGE_LABEL_MAX_LINES }).join('\n')
      : null
  }

  return {
    id,
    source,
    target,
    label,
    ...isTruthy(description) && { description },
    points,
    labelBBox,
    ...(isBack ? { dir: 'back' } : {}),
    ...computedEdge,
  }
}

export function parseGraphvizJson(
  graphvizJson: GraphvizJson,
  computedView: ComputedView,
): LayoutedView {
  const bounds = parseBB(graphvizJson.bb)
  const {
    nodes: computedNodes,
    edges: computedEdges,
    hasManualLayout,
    ...view
  } = computedView

  const nodes = [] as Array<DiagramNode>
  const edges = [] as Array<DiagramEdge>

  let diagram: LayoutedView
  if (view._type === 'dynamic') {
    diagram = {
      ...view,
      sequenceLayout: {
        actors: [],
        compounds: [],
        parallelAreas: [],
        subflows: [],
        steps: [],
        bounds,
      },
      [_stage]: 'layouted',
      bounds,
      nodes,
      edges,
    } satisfies LayoutedDynamicView
  } else {
    diagram = {
      ...view,
      [_stage]: 'layouted' as const,
      bounds,
      nodes,
      edges,
    }
  }
  // If the view has manual layout, we must indicate that current one is auto-layouted
  if (hasManualLayout) {
    const writableDiagram = diagram as Writable<typeof diagram>
    writableDiagram[_layout] = 'auto'
  }

  const graphvizObjects = graphvizJson.objects ?? []
  for (const computed of computedNodes) {
    const obj = graphvizObjects.find(o => o.likec4_id === computed.id)
    invariant(obj, `View ${view.id} node ${computed.id} not found in graphviz output`)
    try {
      const { x, y, width, height } = 'bb' in obj ? parseBB(obj.bb) : parseNode(obj)

      const position = [x, y] as Point

      nodes.push({
        ...computed,
        x,
        y,
        width,
        height,
        labelBBox: parseLabelBbox(obj._ldraw_, position) ?? { x, y, width, height },
      })
    } catch (e) {
      throw new Error(`Failed on parsing node ${computed.id}:\n${JSON.stringify(obj, null, 2)}`, { cause: e })
    }
  }

  const graphvizEdges = graphvizJson.edges ?? []
  const nodeBoxes = new Map<string, BoundingBox>(nodes.map(node => [node.id, node]))
  for (const computedEdge of computedEdges) {
    const graphvizEdge = graphvizEdges.find(e => e.likec4_id === computedEdge.id)
    if (!graphvizEdge) {
      logger.warn`View ${view.id} edge ${computedEdge.id} not found in graphviz output, skipping`
      continue
    }
    edges.push(
      // Labels of dynamic views (steps) are not measured yet, see stepEdgeLabel
      parseGraphvizEdge(graphvizEdge, computedEdge, view.id, view._type !== 'dynamic', nodeBoxes),
    )
  }

  if (view.routing === 'ortho') {
    const placed = placeEdgeLabels(edges, nodes)
    diagram = {
      ...diagram,
      edges: placed,
      bounds: BBox.merge(bounds, ...placed.flatMap(edge => edge.labelBBox ? [edge.labelBBox] : [])),
    }
  }

  return diagram
}

export function parseGraphvizJsonOfProjectsView(
  graphvizJson: GraphvizJson,
  computed: ComputedProjectsView,
): LayoutedProjectsView {
  // just cast, because we know that projects view is the same as layouted view
  // the only difference is that nodes/edges have projectId field
  // we have tests to ensure that
  return parseGraphvizJson(graphvizJson, computed as unknown as ComputedView) as unknown as LayoutedProjectsView
}
