import type { Writable } from 'type-fest'
import type { DiagramContext } from '../state/types'
import type { Types } from '../types'
import {
  type BBox,
  type DiagramEdge,
  type DiagramNode,
  type LayoutedDynamicView,
  type StepPath,
  type ViewId,
  type XYPoint,
  DynamicViewFlow,
  dynamicViewFlow,
  NodeId,
} from '@likec4/core/types'
import { calcSequenceLayout } from '@likec4/layouts/sequence'
import {
  entries,
  filter,
  first,
  identity,
  isEmptyish,
  isTruthy,
  map,
  pipe,
  piped,
} from 'remeda'

const SeqZIndex = {
  compound: 1,
  subflows: 10,
  actor: 50,
  step: 100,
}

type Ctx = {
  view: Omit<LayoutedDynamicView, 'sequenceLayout' | 'flow'>
  flow: DynamicViewFlow
  layout: LayoutedDynamicView.Sequence.Layout
  collapsedFlows: DiagramContext['collapsedSequenceFlows']
  subflowArea: (id: StepPath) => LayoutedDynamicView.Sequence.SubflowArea | undefined
}

const calcCollapsedFlows = piped(
  identity()<DiagramContext['collapsedSequenceFlows']>,
  entries(),
  filter(([_, collapsed]) => collapsed),
  map(([flowId]) => flowId),
)

/**
 * Converts a sequence layout to XY flow nodes and edges.
 * @param view The next dynamic view which contains the sequence layout.
 * @param collapsedFlows Collapsed subflows
 */
export function sequenceLayoutToXY(
  { view, collapsedFlows }: {
    view: LayoutedDynamicView
    collapsedFlows: DiagramContext['collapsedSequenceFlows']
  },
): {
  xynodes: Array<Types.SequenceActorNode | Types.SequenceSubflowArea | Types.ViewGroupNode>
  xyedges: Array<Types.SequenceStepEdge>
  layout: LayoutedDynamicView.Sequence.Layout
} {
  const flow = dynamicViewFlow(view)

  // We recalculate layout here if any flow is collapsed or layout is manual.
  // Also in development: the dev server does not restart on changes of the layouter, its layout may be outdated
  const layout = !isEmptyish(collapsedFlows) || view._layout === 'manual' || import.meta.hot
    ? calcSequenceLayout(view, calcCollapsedFlows(collapsedFlows))
    : view.sequenceLayout

  const ctx: Ctx = {
    view,
    flow,
    layout,
    collapsedFlows,
    subflowArea: (id: StepPath) => layout.subflows.find((area) => area.id === id),
  }
  const { actors, steps, compounds, bounds } = ctx.layout

  const xynodes = [] as Array<
    Types.SequenceActorNode | Types.SequenceSubflowArea | Types.ViewGroupNode
  >
  const xyedges = [] as Array<Types.SequenceStepEdge>

  const findNode = (id: NodeId): DiagramNode | undefined => view.nodes.find((n) => n.id === id)

  for (const compound of compounds) {
    const node = findNode(compound.origin)
    if (!node) {
      continue
    }
    xynodes.push(toCompoundArea(compound, node, view))
  }

  xynodes.push(...createSubflowNodes(ctx))

  for (const actor of actors) {
    const node = findNode(actor.id)
    if (!node) {
      continue
    }
    xynodes.push(toSeqActorNode(actor, node, bounds, view))
  }

  let stepnum = 1
  for (const step of steps) {
    const edge = view.edges.find((e) => e.id === step.id)
    if (!edge) {
      console.error(`Step Edge "${step.id}" not found`)
      continue
    }
    xyedges.push(toSeqStepEdge(step, edge, view.id, stepnum++, ctx))
  }

  return {
    xynodes,
    xyedges,
    layout,
  }
}

/**
 * Shows a compound as a view group node
 */
function toCompoundArea(
  { id, x, y, width, height, depth }: LayoutedDynamicView.Sequence.Compound,
  node: DiagramNode,
  view: LayoutedDynamicView,
): Types.ViewGroupNode {
  return {
    id,
    type: 'view-group',
    data: {
      id: node.id,
      title: node.title,
      color: node.color ?? 'gray',
      shape: node.shape,
      style: node.style,
      tags: node.tags,
      x,
      y,
      viewId: view.id,
      depth,
      isViewGroup: true,
      drifts: node.drifts ?? null,
      viewLayoutDir: 'LR',
      // Ignore notes for Compound nodes
      notes: undefined,
    },
    zIndex: SeqZIndex.compound,
    position: {
      x,
      y,
    },
    draggable: false,
    selectable: false,
    deletable: false,
    focusable: false,
    style: {
      pointerEvents: 'none',
    },
    width,
    initialWidth: width,
    height,
    initialHeight: height,
  }
}

function toSeqActorNode(
  { id, x, y, width, height, ports }: LayoutedDynamicView.Sequence.Actor,
  actor: DiagramNode,
  bounds: BBox,
  view: LayoutedDynamicView,
): Types.SequenceActorNode {
  return {
    id: id,
    type: 'seq-actor',
    ...(actor.diffStatus && { className: `likec4-diff likec4-diff-${actor.diffStatus}` }),
    data: {
      id: actor.id,
      x,
      y,
      level: 0,
      icon: actor.icon ?? null,
      isMultiple: actor.style.multiple ?? false,
      title: actor.title,
      width,
      height,
      color: actor.color,
      navigateTo: actor.navigateTo ?? null,
      shape: actor.shape,
      style: actor.style,
      tags: actor.tags,
      modelFqn: actor.modelRef ?? null,
      technology: actor.technology ?? null,
      description: actor.description ?? null,
      viewHeight: bounds.height,
      viewId: view.id,
      notes: actor.notes,
      ports: ports as Writable<typeof ports>,
      drifts: actor.drifts ?? null,
      viewLayoutDir: 'LR',
    },
    deletable: false,
    zIndex: SeqZIndex.actor,
    position: { x, y },
    width,
    initialWidth: width,
    height,
    initialHeight: height,
  }
}
function toSeqStepEdge(
  { id, labelBBox, sourceHandle, targetHandle, hidden }: LayoutedDynamicView.Sequence.Step,
  edge: DiagramEdge,
  currentViewId: ViewId,
  stepnum: number,
  { flow }: Ctx,
): Types.SequenceStepEdge {
  let parent = flow.parent(id)
  return {
    id,
    type: 'seq-step',
    ...(edge.diffStatus && { className: `likec4-diff likec4-diff-${edge.diffStatus}` }),
    data: {
      id,
      label: edge.label,
      technology: edge.technology,
      notes: edge.notes ?? null,
      navigateTo: edge.navigateTo !== currentViewId ? edge.navigateTo : null,
      controlPoints: null,
      labelBBox: {
        x: 0,
        y: 0,
        width: labelBBox?.width ?? edge.labelBBox?.width ?? 32,
        height: labelBBox?.height ?? edge.labelBBox?.height ?? 32,
      },
      stepnum,
      labelXY: null,
      points: edge.points,
      color: edge.color,
      line: edge.line,
      dir: 'forward',
      head: edge.head ?? 'normal',
      tail: edge.tail ?? 'none',
      astPath: edge.astPath,
      drifts: edge.drifts ?? null,
      parentFlow: parent ?
        {
          id: parent.id,
          type: parent._type,
        } :
        null,
    },
    deletable: false,
    focusable: false,
    hidden: hidden ?? false,
    zIndex: SeqZIndex.step,
    interactionWidth: 50,
    source: edge.source,
    sourceHandle,
    target: edge.target,
    targetHandle,
  }
}

function createSubflowNodes(
  ctx: Ctx,
): Types.SequenceSubflowArea[] {
  const nodes = [] as Types.SequenceSubflowArea[]

  let lastLeftNode = undefined as Types.SequenceSubflowArea | undefined
  ctx.flow.walk({
    subflow: ({ subflow, previous, parent: _parent }) => {
      const area = ctx.subflowArea(subflow.id)
      if (!area) {
        return false
      }

      const node = createSubflowNode(area, subflow, ctx)
      if (!previous) {
        node.data.isFirst = true
      }

      nodes.push(node)

      return ({
        next: ctx.flow.subflows(subflow),
        onLeave: ({ lastVisited }) => {
          const nd = ctx.flow.guards.isSubFlow(lastVisited) && nodes.find(n => n.data.flowId === lastVisited.id)
          if (nd) {
            nd.data.isLast = true
          }
          lastLeftNode = node
        },
      })
    },
  })

  if (lastLeftNode) {
    lastLeftNode.data.isLast = true
  }
  return nodes
}

function createSubflowNode(
  area: LayoutedDynamicView.Sequence.SubflowArea,
  subflow: DynamicViewFlow.SubFlow.Any,
  ctx: Ctx,
): Types.SequenceSubflowArea {
  const { x, y, width, height } = area
  const id = NodeId(subflow.id)
  const level = ctx.flow.level(subflow.id)

  const flowData =
    // dprint-ignore
    ctx.flow.guards.isAltOrTry(subflow)
      ? composeAltTryData(area, subflow, ctx)
      : { flowType: subflow._type }

  return {
    id,
    type: 'seq-subflow',
    data: {
      id,
      flowId: subflow.id,
      title: subflow.title ?? '',
      technology: null,
      // Not used: SequenceSubFlow picks the palette by flow type, but node data requires a color
      color: 'gray',
      shape: 'rectangle',
      style: {},
      tags: [],
      x,
      y,
      level,
      icon: null,
      width,
      height,
      description: null,
      viewId: ctx.view.id,
      drifts: null,
      notes: undefined,
      collapsed: ctx.collapsedFlows[subflow.id] ?? false,
      ...flowData,
    },
    zIndex: SeqZIndex.subflows + level,
    position: { x, y },
    draggable: false,
    deletable: false,
    // selectable: false,
    focusable: false,
    // style: {
    //   pointerEvents: 'none',
    // },
    width,
    initialWidth: width,
    height,
    initialHeight: height,
  }
}

function composeAltTryData(
  parent: XYPoint,
  subflow: DynamicViewFlow.SubFlow.Try | DynamicViewFlow.SubFlow.Alt,
  { flow, subflowArea }: Ctx,
): Types.SequenceSubflowData.AltOrTry {
  const firstBranch = pipe(
    flow.subflows(subflow),
    map(({ id }) => subflowArea(id)),
    filter(isTruthy),
    first(),
  )
  return {
    flowType: subflow._type,
    headerHeight: firstBranch ? firstBranch.y - parent.y : 20,
  }
}
