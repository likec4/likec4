import type {
  EdgeReplaceChange,
  InternalNode as RFInternalNode,
  NodeChange,
  OnNodeDrag,
} from '@xyflow/react'
import type { DiagramApi } from '../hooks/useDiagram'
import type { Types } from './types'
import { type EdgeRouting, type NonEmptyArray, DefaultMap, nonNullable } from '@likec4/core'
import { type Dimensions, type XYPoint, BBox, placeLabelsAlongRoutes } from '@likec4/core/geometry'
import { invariant, isome } from '@likec4/core/utils'
import { type EdgeLookup, getNodeDimensions } from '@xyflow/system'
import { deepEqual } from 'fast-equals'
import { produce } from 'immer'
import { useMemo, useRef } from 'react'
import { clamp, difference, filter, hasAtLeast, map, pipe } from 'remeda'
import { type XYStoreApi, useXYStoreApi } from '../hooks'
import { selectLabelRoutes } from '../hooks/useEdgeTracks'
import { vector } from '../utils'
import { initialControlPoints } from '../utils/edge-corners'
import { bezierControlPoints, leafNodeRects, nodeToRect } from '../utils/xyflow'

type InternalNode = RFInternalNode<Types.AnyNode>

abstract class Rect {
  static readonly LeftPadding = 42
  static readonly RightPadding = 42
  static readonly TopPadding = 60
  static readonly BottomPadding = 42

  id!: string
  minX: number = Infinity
  minY: number = Infinity
  maxX: number = -Infinity
  maxY: number = -Infinity

  // Initial position absolute and dimensions
  readonly initial: BBox

  get positionAbsolute(): XYPoint {
    return {
      x: this.minX,
      y: this.minY,
    }
  }

  set positionAbsolute(pos: XYPoint) {
    const x = Math.trunc(pos.x)
    const y = Math.trunc(pos.y)
    this.maxX += x - this.minX
    this.maxY += y - this.minY

    this.minX = x
    this.minY = y
  }

  get dimensions(): Dimensions {
    return {
      width: Math.ceil(this.maxX - this.minX),
      height: Math.ceil(this.maxY - this.minY),
    }
  }

  get diff(): XYPoint {
    const { x, y } = this.positionAbsolute
    return {
      x: Math.trunc(x - this.initial.x),
      y: Math.trunc(y - this.initial.y),
    }
  }

  get isMoved(): boolean {
    const diff = this.diff
    return diff.x !== 0 || diff.y !== 0
  }

  get isResized(): boolean {
    const dim = this.dimensions
    const diffWidth = Math.abs(dim.width - this.initial.width)
    const diffHeight = Math.abs(dim.height - this.initial.height)
    return diffWidth > 1 || diffHeight > 1
  }

  // Position relative to parent
  get position(): XYPoint {
    const positionAbsolute = this.positionAbsolute
    if (!this.parent) {
      return positionAbsolute
    }
    const parentPosition = this.parent.positionAbsolute
    return {
      x: positionAbsolute.x - parentPosition.x,
      y: positionAbsolute.y - parentPosition.y,
    }
  }
  protected abstract parent: CompoundRect | null

  constructor(
    xynode: InternalNode,
    parent: CompoundRect | null = null,
  ) {
    this.id = xynode.id
    this.positionAbsolute = !parent ? xynode.position : {
      x: xynode.position.x + parent.minX,
      y: xynode.position.y + parent.minY,
    }

    const { width, height } = getNodeDimensions(xynode)

    this.maxX = this.minX + Math.ceil(width)
    this.maxY = this.minY + Math.ceil(height)

    this.initial = {
      x: this.minX,
      y: this.minY,
      ...this.dimensions,
    }

    if (parent) {
      parent.children.push(this)
    }
  }
}

class CompoundRect extends Rect {
  public readonly children = [] as Rect[]

  // Default padding values
  leftPadding = Rect.LeftPadding
  rightPadding = Rect.RightPadding
  topPadding = Rect.TopPadding
  bottomPadding = Rect.BottomPadding

  constructor(
    xynode: InternalNode,
    public readonly parent: CompoundRect | null = null,
  ) {
    super(xynode, parent)
  }

  public rememberPaddings() {
    const children = this.childrenArea()
    this.leftPadding = Math.max(Rect.LeftPadding, children.minX - this.minX)
    this.rightPadding = Math.max(Rect.RightPadding, this.maxX - children.maxX)
    this.topPadding = Math.max(Rect.TopPadding, children.minY - this.minY)
    this.bottomPadding = Math.max(Rect.BottomPadding, this.maxY - children.maxY)
  }

  childrenArea(): { minX: number; minY: number; maxX: number; maxY: number } {
    const childrenBB = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    }

    for (const child of this.children) {
      childrenBB.minX = Math.min(childrenBB.minX, child.minX)
      childrenBB.minY = Math.min(childrenBB.minY, child.minY)
      childrenBB.maxX = Math.max(childrenBB.maxX, child.maxX)
      childrenBB.maxY = Math.max(childrenBB.maxY, child.maxY)
    }
    return childrenBB
  }
}

class Leaf extends Rect {
  constructor(
    xynode: InternalNode,
    public readonly parent: CompoundRect | null = null,
  ) {
    super(xynode, parent)
  }
}

/** An edge replacement, or `null` when its geometry is unchanged. */
type EdgeModifier = (edgeLookup: EdgeLookup<Types.AnyEdge>) => EdgeReplaceChange<Types.AnyEdge> | null

/**
 * Creates an edge replacement change if the edge geometry has changed.
 */
const createChange = (current: Types.AnyEdge, next: Types.AnyEdge): EdgeReplaceChange<Types.AnyEdge> | null => {
  return deepEqual(current.data.points, next.data.points) &&
      deepEqual(current.data.controlPoints, next.data.controlPoints) &&
      deepEqual(current.data.labelBBox, next.data.labelBBox) ?
    null :
    { id: current.id, type: 'replace', item: next }
}

/**
 * Creates a modifier function that moves edge points according to the given rectangle's diff.
 */
function makeEdgeModifier(
  edge: Types.AnyEdge,
  anchor: Rect,
  isEndpointResized: () => boolean,
): EdgeModifier {
  return (edgeLookup) => {
    const current = nonNullable(edgeLookup.get(edge.id), `Edge ${edge.id} not found`)
    // Edges without control points follow fixed points, control points make them attach to the resized node border
    const canDeriveControlPoints = edge.data.points.length >= 4 && (edge.data.points.length - 1) % 3 === 0
    const controlPoints = edge.data.controlPoints
      ?? (isEndpointResized() && canDeriveControlPoints ? bezierControlPoints(edge.data.points) : null)
    const { x: dx, y: dy } = anchor.diff

    let next
    if (dx === 0 && dy === 0) {
      next = produce(current, draft => {
        draft.data.points = edge.data.points as NonEmptyArray<[number, number]>
        draft.data.controlPoints = controlPoints
        draft.data.labelBBox = edge.data.labelBBox
      })
    } else {
      next = produce(current, draft => {
        draft.data.points = map(edge.data.points, pt => [pt[0] + dx, pt[1] + dy] satisfies [number, number])
        draft.data.controlPoints = controlPoints?.map(pt => ({
          x: pt.x + dx,
          y: pt.y + dy,
        })) ?? null

        if (edge.data.labelBBox) {
          draft.data.labelBBox ??= { ...edge.data.labelBBox }
          draft.data.labelBBox.x = edge.data.labelBBox.x + dx
          draft.data.labelBBox.y = edge.data.labelBBox.y + dy
        }
      })
    }
    return createChange(current, next)
  }
}

/**
 * Creates a modifier function that moves edge points when one of its nodes is moved.
 */
function makeRelativeEdgeModifier(
  edge: Types.AnyEdge,
  movingRect: Rect,
  ends: { source: BBox; target: BBox; isSourceMoving: boolean },
  routing: EdgeRouting,
  isEndpointResized: () => boolean,
): EdgeModifier {
  const [anchorNode, staticNode] = ends.isSourceMoving ? [ends.source, ends.target] : [ends.target, ends.source]
  const controlPoints = edge.data.controlPoints ?? initialControlPoints(edge.data.points, routing)
  const anchorV = vector(BBox.center(anchorNode))
  const staticV = vector(BBox.center(staticNode))

  const staticToAnchor = anchorV.subtract(staticV)
  const staticToAnchorLength = staticToAnchor.length()

  return (edgeLookup) => {
    const current = nonNullable(edgeLookup.get(edge.id), `Edge ${edge.id} not found`)
    const { x: dx, y: dy } = movingRect.diff
    if (dx === 0 && dy === 0) {
      const item = produce(current, draft => {
        draft.data.points = edge.data.points as NonEmptyArray<[number, number]>
        draft.data.controlPoints = edge.data.controlPoints ?? (isEndpointResized() ? controlPoints : null)
        draft.data.labelBBox = edge.data.labelBBox
      })
      return createChange(current, item)
    }
    const d = vector(dx, dy)

    const relativePoint = (pt: { x: number; y: number }) => {
      if (staticToAnchorLength === 0) {
        return { x: pt.x, y: pt.y }
      }
      const point = vector(pt)
      const staticToP = point.subtract(staticV)
      const projLength = staticToP.dot(staticToAnchor)
      // relative coefficient of the point between static and anchor
      // clamp to (-1,1) to avoid invalid positions when control point goes beyond anchor
      const coeff = clamp(projLength / (staticToAnchorLength ** 2), {
        min: -1,
        max: 1,
      })

      const newPoint = point
        .add(d.multiply(coeff))
        .trunc()

      return {
        x: newPoint.x,
        y: newPoint.y,
      }
    }

    return createChange(
      current,
      produce(current, draft => {
        const draftData = draft.data
        draftData.controlPoints = controlPoints?.map(relativePoint) ?? null
        draftData.points = map(edge.data.points, ([x, y]) => {
          const point = relativePoint({ x, y })
          return [point.x, point.y] satisfies [number, number]
        })

        if (edge.data.labelBBox) {
          draftData.labelBBox ??= { ...edge.data.labelBBox }
          const { x, y } = relativePoint(edge.data.labelBBox)
          draftData.labelBBox.x = x
          draftData.labelBBox.y = y
        }
      }),
    )
  }
}

export function createLayoutConstraints(
  xyflowApi: XYStoreApi,
  editingNodeIds: NonEmptyArray<string>,
  routing: EdgeRouting,
) {
  const { parentLookup, nodeLookup, edges } = xyflowApi.getState()

  /** Maps node id to all its ancestors */
  const ancestorsOf = new DefaultMap<string, string[]>((nodeId): string[] => {
    const xynode = nodeLookup.get(nodeId)
    let parent = xynode?.parentId
    if (!parent) {
      return []
    }
    return [parent, ...ancestorsOf.get(parent)]
  })

  /** Maps node id to all its nested descendants */
  const nestedOf = new DefaultMap<string, Set<string>>((nodeId) => {
    const children = parentLookup.get(nodeId)
    if (!children || children.size === 0) {
      return new Set()
    }
    const nested = new Set<string>()
    for (const child of children.values()) {
      nested.add(child.id)
      for (const desc of nestedOf.get(child.id)) {
        nested.add(desc)
      }
    }
    return nested
  })

  // If multiple nodes are being edited, ensure they are not nested within each other
  if (hasAtLeast(editingNodeIds, 2)) {
    const allNested = [
      ...new Set(
        editingNodeIds.flatMap(id => [...nestedOf.get(id)]),
      ),
    ]
    // Remove nested nodes from editing list
    const toplevels = difference(editingNodeIds, allNested)
    invariant(hasAtLeast(toplevels, 1), 'All editing nodes are nested within each other')
    editingNodeIds = toplevels
  }

  const ancestorsOfDraggingNodes = new Set(
    editingNodeIds.flatMap(i => ancestorsOf.get(i)),
  )

  // Build Rects tree, starting from root nodes
  const traverse: Array<{ xynode: InternalNode; parent: CompoundRect | null }> = []

  const initialNodeRects = new Map([...nodeLookup.values()].map(xynode => {
    // Add root nodes to traversal queue
    // Include both editing nodes and their ancestors to ensure proper layout
    if (!xynode.parentId) {
      if (editingNodeIds.includes(xynode.id) || ancestorsOfDraggingNodes.has(xynode.id)) {
        traverse.push({ xynode, parent: null })
      }
    }
    return [
      xynode.id,
      nodeToRect(xynode),
    ]
  }))
  invariant(hasAtLeast(traverse, 1), 'Must have at least one node to traverse')

  const rects = new Map<string, Leaf | CompoundRect>()
  while (traverse.length > 0) {
    const { xynode, parent } = traverse.shift()!
    const isEditing = editingNodeIds.includes(xynode.id)

    // Traverse children if the node is not being edited and is an ancestor of the dragging node
    const shouldTraverse = !isEditing && ancestorsOfDraggingNodes.has(xynode.id)

    if (shouldTraverse) {
      const children = parentLookup.get(xynode.id)
      if (!children || children.size === 0) {
        // This should not happen, but just in case - log and create a leaf
        console.error(`useLayoutConstraints(traverse): Node ${xynode.id} has no children`)
        rects.set(xynode.id, new Leaf(xynode, parent))
        continue
      }
      const rect = new CompoundRect(xynode, parent)
      rects.set(xynode.id, rect)
      children.forEach(child => {
        traverse.push({
          xynode: child,
          parent: rect,
        })
      })
      continue
    }
    rects.set(xynode.id, new Leaf(xynode, parent))
  }
  const rectsToUpdate = [...rects.values()]
  // Remember paddings of compound nodes
  for (const rect of rectsToUpdate) {
    if (rect instanceof CompoundRect) {
      rect.rememberPaddings()
    }
  }

  /**
   * Edges that need to be updated because both source and target are moved
   * - source and target are inside a compound node that is moved
   * - source and target are selected and moved
   */
  const edgeModifiers = new Map<Types.AnyEdge, EdgeModifier>()

  const findMovingAncestor = (nodeId: string): Rect | null => {
    const r = rects.get(nodeId)
    if (r) {
      return r
    }
    for (const parent of ancestorsOf.get(nodeId)) {
      const rect = rects.get(parent)
      if (rect) {
        return rect
      }
    }
    return null
  }

  // moving nodes may have nested nodes as well
  const movingNodes = new Set(
    editingNodeIds.flatMap(id => [
      id,
      ...nestedOf.get(id),
    ]),
  )

  for (const edge of edges) {
    const isSourceMoving = movingNodes.has(edge.source)
    const isTargetMoving = movingNodes.has(edge.target)

    if (!isSourceMoving && !isTargetMoving) {
      continue
    }

    const sourceRect = rects.get(edge.source)
    const targetRect = rects.get(edge.target)
    const isEndpointResized = () => !!sourceRect?.isResized || !!targetRect?.isResized

    // We update edges, where both source and target are moving nodes
    if (isSourceMoving && isTargetMoving) {
      // Find the anchor rectangle for the edge
      let r = rects.get(edge.source)
        ?? rects.get(edge.target)
        ?? findMovingAncestor(edge.source)
        ?? findMovingAncestor(edge.target)
      invariant(!!r, 'At least one of the edge nodes should have a moving ancestor')
      edgeModifiers.set(edge, makeEdgeModifier(edge, r, isEndpointResized))
      continue
    }

    // When source OR target is moved, move control points and label position relatively
    invariant(isSourceMoving !== isTargetMoving, 'Logic error')

    const movingRect = isSourceMoving ? findMovingAncestor(edge.source) : findMovingAncestor(edge.target)
    invariant(!!movingRect, 'Moving endpoint should be found')

    const [sourceNode, targetNode] = pipe(
      [edge.source, edge.target] as const,
      map(id => nonNullable(initialNodeRects.get(id), `Node ${id} not found`)),
    )

    edgeModifiers.set(
      edge,
      makeRelativeEdgeModifier(
        edge,
        movingRect,
        { source: sourceNode, target: targetNode, isSourceMoving },
        routing,
        isEndpointResized,
      ),
    )
  }

  function applyConstraints(targets: Rect[]) {
    for (const r of targets) {
      if (!(r instanceof CompoundRect)) {
        continue
      }
      applyConstraints(r.children)
      const childrenBB = r.childrenArea()
      r.minX = childrenBB.minX - r.leftPadding
      r.minY = childrenBB.minY - r.topPadding
      r.maxX = childrenBB.maxX + r.rightPadding
      r.maxY = childrenBB.maxY + r.bottomPadding
    }
  }

  /**
   * Read current node positions from XYFlow internal state into rects.
   * Only needed for drag operations where XYFlow already has the updated positions.
   */
  function syncFromXYFlow(): void {
    const { nodeLookup } = xyflowApi.getState()
    for (const id of editingNodeIds) {
      const rect = rects.get(id)
      if (!rect) {
        console.warn(`Rect not found for id ${id}`)
        continue
      }
      const node = nodeLookup.get(id)
      if (!node) {
        console.warn(`Node not found for id ${id}`)
        continue
      }
      rect.positionAbsolute = node.internals.positionAbsolute
    }
  }

  function updateXYFlow(): void {
    const {
      edgeLookup,
      nodeLookup,
      triggerNodeChanges,
      triggerEdgeChanges,
      edges: currentEdges,
      nodes: currentNodes,
    } = xyflowApi.getState()
    applyConstraints(rectsToUpdate)

    const nodeUpdates: NodeChange<Types.Node>[] = []

    let hasChanges = false

    for (const r of rectsToUpdate) {
      hasChanges = hasChanges || r.isResized || r.isMoved
      nodeUpdates.push({
        id: r.id,
        type: 'position',
        position: r.position,
        positionAbsolute: r.positionAbsolute,
      })
      if (r instanceof CompoundRect || r.isResized) {
        nodeUpdates.push({
          id: r.id,
          type: 'dimensions',
          setAttributes: true,
          resizing: false,
          dimensions: r.dimensions,
        })
      }
    }
    if (nodeUpdates.length > 0) {
      triggerNodeChanges(nodeUpdates)
    }

    let edgeUpdates: EdgeReplaceChange<Types.AnyEdge>[] = []
    for (const fm of edgeModifiers.values()) {
      const change = fm(edgeLookup)
      if (change) {
        edgeUpdates.push(change)
      }
    }
    if (edgeUpdates.length === 0) {
      return
    }
    if (routing === 'ortho' && hasChanges) {
      // Place labels only after every edge and node has its final geometry for this frame.
      // React might not have applied triggerNodeChanges yet; derive node boxes from the constraints.
      const finalNodeLookup = new Map([...nodeLookup].map(([id, node]) => {
        const rect = rects.get(id)
        const initial = initialNodeRects.get(id)!
        const shift = findMovingAncestor(id)?.diff ?? { x: 0, y: 0 }
        const positionAbsolute = rect?.positionAbsolute ?? { x: initial.x + shift.x, y: initial.y + shift.y }
        const dimensions = rect?.dimensions ?? initial
        return [id, {
          ...node,
          measured: {
            width: dimensions.width,
            height: dimensions.height,
          },
          internals: { ...node.internals, positionAbsolute },
        }]
      }))
      const updatedEdges = new Map(edgeUpdates.map(change => [change.id, change.item]))
      const routes = selectLabelRoutes({
        nodes: currentNodes, // used only for cache
        nodeLookup: finalNodeLookup,
        edges: currentEdges.map(edge => updatedEdges.get(edge.id) ?? edge),
      }).map(route => ({ ...route, fixed: route.fixed || !updatedEdges.has(route.id) }))
      const labels = placeLabelsAlongRoutes(routes, leafNodeRects(finalNodeLookup.values()))
      edgeUpdates = edgeUpdates.map(change => {
        const labelBBox = labels.get(change.id)
        return labelBBox ?
          {
            ...change,
            item: produce(change.item, draft => {
              draft.data.labelBBox = labelBBox
            }),
          } :
          change
      })
    }
    triggerEdgeChanges(edgeUpdates)
  }

  let animationFrameId: number | null = null

  function cancelPending(): void {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  function flushPending(): void {
    cancelPending()
    syncFromXYFlow()
    updateXYFlow()
  }

  function onMove(): void {
    animationFrameId ??= requestAnimationFrame(() => {
      animationFrameId = null
      syncFromXYFlow()
      updateXYFlow()
    })
  }

  function hasChanges(): boolean {
    return isome(rectsToUpdate, r => r.isMoved || r.isResized)
  }

  /**
   * Resizes a node, keeping its top-left corner.
   * Compound nodes are not shrunk below the size required to fit their children.
   */
  function resize(id: string, { width, height }: Partial<Dimensions>): void {
    const rect = nonNullable(rects.get(id), `Rect ${id} not found`)
    let minWidth = 0
    let minHeight = 0
    for (const child of parentLookup.get(id)?.values() ?? []) {
      const childDimensions = getNodeDimensions(child)
      minWidth = Math.max(minWidth, child.position.x + childDimensions.width + Rect.RightPadding)
      minHeight = Math.max(minHeight, child.position.y + childDimensions.height + Rect.BottomPadding)
    }
    if (width !== undefined) {
      rect.maxX = rect.minX + Math.ceil(Math.max(width, minWidth))
    }
    if (height !== undefined) {
      rect.maxY = rect.minY + Math.ceil(Math.max(height, minHeight))
    }
  }

  return {
    rects: rects as ReadonlyMap<string, Leaf | CompoundRect>,
    resize,
    onMove,
    updateXYFlow,
    hasChanges,
    cancelPending,
    flushPending,
  }
}

type LayoutConstraints = {
  onNodeDragStart: OnNodeDrag<Types.Node>
  onNodeDrag: OnNodeDrag<Types.Node>
  onNodeDragStop: OnNodeDrag<Types.Node>
}
/**
 * Keeps the layout constraints (parent nodes and children) when dragging a node
 */
export function useLayoutConstraints({
  routing,
  diagram,
}: {
  routing: EdgeRouting
  diagram: DiagramApi
}): LayoutConstraints {
  const xystore = useXYStoreApi()
  const solverRef = useRef<ReturnType<typeof createLayoutConstraints>>(undefined)
  return useMemo((): LayoutConstraints => {
    return ({
      onNodeDragStart: (_event, xynode) => {
        const { nodeLookup } = xystore.getState()
        const isTargetSelected = xynode.selected === true
        let draggingNodes = pipe(
          Array.from(nodeLookup.values()),
          filter(n => {
            const isDragging = n.dragging === true
            const isTarget = n.id === xynode.id

            // Include selected nodes if only the target was selected too (dragging multiple nodes)
            const isSelected = n.selected === true && isTargetSelected

            return isDragging || isTarget || isSelected
          }),
          map(n => n.id),
        )
        if (hasAtLeast(draggingNodes, 1)) {
          diagram.startEditing('node')
          solverRef.current = createLayoutConstraints(xystore, draggingNodes, routing)
        }
      },
      onNodeDrag: (_event) => {
        solverRef.current?.onMove()
      },
      onNodeDragStop: (_event) => {
        if (!solverRef.current) {
          return
        }
        const hasChanges = solverRef.current.hasChanges()
        if (hasChanges) {
          solverRef.current.flushPending()
        } else {
          solverRef.current.cancelPending()
        }
        diagram.stopEditing(hasChanges)
        solverRef.current = undefined
      },
    })
  }, [xystore, diagram, routing])
}
