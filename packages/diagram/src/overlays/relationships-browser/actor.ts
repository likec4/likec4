import type { BBox, Fqn, RelationId, ViewId } from '@likec4/core'
import type { RelationshipsBrowserTypes } from './_types'
import type { LayoutRelationshipsViewResult } from './layout-result'
import { delay, invariant, nonNullable } from '@likec4/core/utils'
import {
  type EdgeChange,
  type NodeChange,
  type ReactFlowInstance,
  type ReactFlowState,
  applyEdgeChanges,
  applyNodeChanges,
} from '@xyflow/react'
import { type InternalNodeUpdate, getNodeDimensions, getViewportForBounds } from '@xyflow/system'
import { hasAtLeast, isNullish } from 'remeda'
import {
  type ActorRef,
  type BaseActorRef,
  type SnapshotFrom,
  type StateMachine,
  assertEvent,
  assign,
  cancel,
  enqueueActions,
  fromPromise,
  raise,
  sendParent,
  setup,
} from 'xstate'
import { Base } from '../../base'
import { MinZoom } from '../../base/const'
import { updateEdges } from '../../base/updateEdges'
import { updateNodes } from '../../base/updateNodes'
import { prefersReducedMotion } from '../../likec4diagram/state/navigation-dive'
import { ViewPadding } from './const'
import { copyNode, enter, finishRunning, glide, hasLeft, leave, moveBetweenViewports } from './subject-transition'
import { viewToNodesEdge } from './useViewToNodesEdges'

type XYFLowInstance = ReactFlowInstance<RelationshipsBrowserTypes.AnyNode, RelationshipsBrowserTypes.Edge>

/**
 * Root node in 'subjects' column
 */
const findRootSubject = (nodes: RelationshipsBrowserTypes.AnyNode[]) =>
  nodes.find((n): n is RelationshipsBrowserTypes.ElementNode | RelationshipsBrowserTypes.CompoundNode =>
    n.data.column === 'subjects' && isNullish(n.parentId)
  )

type XYStoreState = ReactFlowState<RelationshipsBrowserTypes.AnyNode, RelationshipsBrowserTypes.Edge>
type XYStoreApi = {
  getState: () => XYStoreState
  setState: (state: XYStoreState) => void
}

export const layouter = fromPromise<{
  xyedges: RelationshipsBrowserTypes.Edge[]
  xynodes: RelationshipsBrowserTypes.Node[]
}, {
  subjectId: Fqn
  navigateFromNode: string | null
  xyflow: XYFLowInstance
  xystore: XYStoreApi
  update: LayoutRelationshipsViewResult
}>(async ({ input, self, signal }) => {
  const {
    subjectId,
    navigateFromNode,
    xyflow,
    xystore,
    update,
  } = input
  const { nodes: currentNodes, nodeLookup, width, height, domNode, transform } = xystore.getState()
  const next = viewToNodesEdge(update)
  const parent = nonNullable(self._parent) as BaseActorRef<Events>

  const zoom = xyflow.getZoom()
  const viewport = { x: transform[0], y: transform[1], zoom }
  const nextviewport = getViewportForBounds(update.bounds, width, height, MinZoom, Math.max(zoom, 1), ViewPadding)

  // Both at once, so the nodes are drawn once in their new places
  const swap = () => {
    const { nodes, edges } = xystore.getState()
    const data = {
      xynodes: updateNodes(nodes, next.xynodes),
      xyedges: updateEdges(edges, next.xyedges),
    }
    void xyflow.setViewport(nextviewport)
    parent.send({ type: 'update.xydata', ...data })
    return data
  }

  // Only nodes of a large graph have handles, others are measured
  if (update.isLarge || currentNodes.some(n => n.handles)) {
    // Too much to animate, and React Flow has only a part of the graph
    await xyflow.setViewport(nextviewport)
    if (domNode) {
      // The transition it interrupts has left the canvas faded out
      finishRunning(domNode)
    }
    return next
  }

  const nextSubjectNode =
    next.xynodes.find(n => n.type !== 'empty' && n.data.column === 'subjects' && n.data.fqn === subjectId) ??
      findRootSubject(next.xynodes)
  const currentSubjectNode = findRootSubject(currentNodes)

  if (!domNode || !nextSubjectNode || nextSubjectNode.type === 'empty' || !currentSubjectNode) {
    return swap()
  }

  if (nextSubjectNode.data.fqn === currentSubjectNode.data.fqn && !hasLeft(domNode)) {
    const before = new Map([...nodeLookup.values()].map(n => [n.id, n.internals.positionAbsolute]))
    const data = swap()
    await nextFrame()
    if (!signal.aborted && !prefersReducedMotion()) {
      glide(
        domNode,
        new Map(update.nodes.flatMap(n => {
          const was = before.get(n.id)
          return was
            ? [[n.id, {
              x: (was.x * zoom + viewport.x - nextviewport.x) / nextviewport.zoom - n.x,
              y: (was.y * zoom + viewport.y - nextviewport.y) / nextviewport.zoom - n.y,
            }]]
            : []
        })),
      )
    }
    return data
  }

  // The element picked, or the subject among the neighbours of the current one (back and forward)
  const pickedNode = navigateFromNode
    ? currentNodes.find(n => n.id === navigateFromNode)
    : currentNodes.find(n => n.type !== 'empty' && n.data.column !== 'subjects' && n.data.fqn === subjectId)
  const picked = pickedNode && nodeLookup.get(pickedNode.id)
  const nextSubject = update.nodes.find(n => n.id === nextSubjectNode.id)

  let keep: Parameters<typeof leave>[1] = null
  if (picked && nextSubject && !prefersReducedMotion()) {
    const from = { ...picked.internals.positionAbsolute, ...getNodeDimensions(picked) }
    keep = {
      nodeId: picked.id,
      from,
      move: moveBetweenViewports({ rect: from, viewport }, { rect: nextSubject, viewport: nextviewport }),
    }
  }

  // The element goes as it is at rest: not hovered (it is larger then), nor selected
  parent.send({
    type: 'update.xydata',
    xynodes: currentNodes.map(n =>
      n.selected || n.data.hovered
        ? { ...n, selected: false, data: { ...n.data, hovered: false } } as RelationshipsBrowserTypes.Node
        : n
    ),
    xyedges: xystore.getState().edges,
  })
  await delay(leave(domNode, keep))
  if (signal.aborted) {
    return next
  }

  const isRedrawn = picked?.type !== nextSubjectNode.type
  const copy = keep && nextSubject && isRedrawn ? copyNode(domNode, keep.nodeId, nextSubject) : null
  const data = swap()
  await nextFrame()
  if (!signal.aborted) {
    enter(domNode, data.xynodes, { kept: keep && !isRedrawn ? nextSubjectNode.id : null, copy })
  }
  return data
})

/**
 * The next frame before it is painted; not later than 100ms (a hidden page has no frames)
 */
async function nextFrame(): Promise<void> {
  await Promise.race([
    new Promise<void>(resolve => requestAnimationFrame(() => resolve())),
    delay(100),
  ])
}

export type Input = {
  subject: Fqn
  viewId: ViewId | null
  scope: 'global' | 'view'
  closeable?: boolean
  enableSelectSubject?: boolean
  enableChangeScope?: boolean
  // parentRef?: AnyActorRef| null
}

export interface Context {
  subject: Fqn
  viewId: ViewId | null
  scope: 'global' | 'view'
  closeable: boolean
  enableSelectSubject: boolean
  enableChangeScope: boolean
  // parentRef: AnyActorRef | null
  xyflow: XYFLowInstance | null
  xystore: XYStoreApi | null
  layouted: LayoutRelationshipsViewResult | null
  navigateFromNode: string | null
  xynodes: RelationshipsBrowserTypes.Node[]
  xyedges: RelationshipsBrowserTypes.Edge[]
}

export type Events =
  | { type: 'xyflow.init'; instance: XYFLowInstance; store: XYStoreApi }
  | { type: 'xyflow.nodeClick'; node: RelationshipsBrowserTypes.Node }
  | { type: 'xyflow.edgeClick'; edge: RelationshipsBrowserTypes.Edge }
  | { type: 'xyflow.applyNodeChanges'; changes: NodeChange<RelationshipsBrowserTypes.Node>[] }
  | { type: 'xyflow.applyEdgeChanges'; changes: EdgeChange<RelationshipsBrowserTypes.Edge>[] }
  | { type: 'xyflow.paneClick' }
  | { type: 'xyflow.paneDblClick' }
  | { type: 'xyflow.resized' }
  | { type: 'xyflow.edgeMouseEnter'; edge: RelationshipsBrowserTypes.Edge }
  | { type: 'xyflow.edgeMouseLeave'; edge: RelationshipsBrowserTypes.Edge }
  | { type: 'xyflow.selectionChange'; nodes: RelationshipsBrowserTypes.Node[]; edges: RelationshipsBrowserTypes.Edge[] }
  | { type: 'dim.nonhovered.edges' }
  | { type: 'undim.edges' }
  | { type: 'xyflow.updateNodeInternals' }
  | { type: 'xyflow.unmount' }
  | { type: 'fitDiagram'; duration?: number; bounds?: BBox }
  | { type: 'navigate.to'; subject: Fqn; fromNode?: string | undefined; viewId?: ViewId | undefined }
  | {
    type: 'update.xydata'
    xynodes: RelationshipsBrowserTypes.Node[]
    xyedges: RelationshipsBrowserTypes.Edge[]
  }
  | { type: 'change.scope'; scope: 'global' | 'view' }
  | { type: 'update.view'; layouted: LayoutRelationshipsViewResult }
  | { type: 'close' }

/**
 * What the browser asks of the actor that spawned it (its parent): it does not reach the diagram itself,
 * so any owner may host it (the overlays of a diagram, or an app showing it on its own)
 */
export type RelationshipsBrowserRequest =
  /**
   * Show the details of the relationships between two elements
   */
  | { type: 'relationshipsBrowser.openRelationshipDetails'; viewId: ViewId; source: Fqn; target: Fqn }
  /**
   * Open the source of a relationship
   */
  | { type: 'relationshipsBrowser.openSource'; relation: RelationId }

type Tags = 'active'

const machine = setup({
  types: {
    context: {} as Context,
    tags: '' as Tags,
    children: {} as {
      layouter: 'layouter'
    },
    input: {} as Input,
    events: {} as Events,
    // emitted: {} as EmittedEvents,
  },
  actors: {
    layouter,
  },
  guards: {
    hasViewId: ({ context }) => context.viewId !== null,
    isReady: ({ context }) => context.xyflow !== null && context.xystore !== null && context.layouted !== null,
    anotherSubject: ({ context, event }) => {
      if (event.type === 'update.view') {
        const subject = context.layouted?.subject
        return subject !== event.layouted.subject
      }
      return false
    },
  },
})

// Extracted actions
const xyflowInit = () =>
  machine.assign(({ event }) => {
    assertEvent(event, 'xyflow.init')
    return {
      xyflow: event.instance,
      xystore: event.store,
    }
  })

const updateView = () =>
  machine.assign(({ event }) => {
    assertEvent(event, 'update.view')
    return {
      layouted: event.layouted,
      ...viewToNodesEdge(event.layouted),
    }
  })

/**
 * The layouter replaces the nodes, on its way to the new layout.
 * To and from a large graph there is no transition, and `StaticEdges` needs the nodes together with their layout
 */
const updateLayouted = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'update.view')
    return {
      layouted: event.layouted,
      ...(event.layouted.isLarge || context.layouted?.isLarge) && viewToNodesEdge(event.layouted),
    }
  })

const xyflowUpdateNodeInternals = () =>
  machine.createAction(({ context }) => {
    invariant(context.xystore, 'xystore is not initialized')
    if (context.layouted?.isLarge) {
      // Use layout handles on hover and selection, since scale animations can skew measurements.
      return
    }
    const { domNode, updateNodeInternals } = context.xystore.getState()
    const nodeIds = new Set(context.xyedges.flatMap((e) => [e.source, e.target]))

    if (nodeIds.size === 0 || !domNode) {
      return
    }

    const updates = new Map<string, InternalNodeUpdate>()

    const domNodes = domNode.querySelectorAll('.react-flow__node') as NodeListOf<HTMLDivElement>
    for (const nodeElement of domNodes) {
      const nodeId = nodeElement.getAttribute('data-id')
      if (nodeId && nodeIds.has(nodeId)) {
        updates.set(nodeId, { id: nodeId, nodeElement, force: true })
      }
    }

    updateNodeInternals(updates, { triggerFitView: false })
  })

const refreshLayoutHandles = (context: Context, edges: RelationshipsBrowserTypes.Edge[]) => {
  if (!context.layouted?.isLarge || edges.length === 0) {
    return context.xynodes
  }
  const endpoints = new Set(edges.flatMap(edge => [edge.source, edge.target]))
  // React Flow rebuilds handle bounds from node.handles when the node object changes.
  return context.xynodes.map(node => endpoints.has(node.id) ? { ...node } : node)
}

const xyflowFitDiagram = (params?: { duration?: number; bounds?: BBox }) =>
  machine.createAction(({ context, event }) => {
    params ??= event.type === 'fitDiagram' ? event : {}
    let { duration, bounds } = params ?? {}
    duration ??= 450
    const { xyflow, xystore } = context
    invariant(xyflow, 'xyflow is not initialized')
    invariant(xystore, 'xystore is not initialized')
    bounds ??= context.layouted?.bounds
    const maxZoom = Math.max(xyflow.getZoom(), 1)
    if (bounds) {
      const { width, height } = xystore.getState()
      const viewport = getViewportForBounds(bounds, width, height, MinZoom, maxZoom, ViewPadding)
      xyflow.setViewport(viewport, duration > 0 ? { duration, interpolate: 'smooth' } : undefined).catch(
        console.error,
      )
    } else {
      xyflow.fitView({
        minZoom: MinZoom,
        maxZoom,
        padding: ViewPadding,
        ...(duration > 0 && { duration, interpolate: 'smooth' }),
      }).catch(console.error)
    }
  })

const xyflowApplyNodeChanges = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.applyNodeChanges')
    return {
      xynodes: applyNodeChanges(event.changes, context.xynodes),
    }
  })

const xyflowApplyEdgeChanges = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.applyEdgeChanges')
    return {
      xyedges: applyEdgeChanges(event.changes, context.xyedges),
    }
  })

const openRelationshipSource = () =>
  machine.enqueueActions(({ event, enqueue }) => {
    if (event.type !== 'xyflow.edgeClick') {
      return
    }
    const relations = event.edge.data.relations
    if (hasAtLeast(relations, 1)) {
      enqueue(sendParent(
        {
          type: 'relationshipsBrowser.openSource',
          relation: relations[0],
        } satisfies RelationshipsBrowserRequest,
      ))
    }
  })

const dispose = () =>
  machine.assign({
    xyflow: null,
    layouted: null,
    xystore: null,
    xyedges: [],
    xynodes: [],
  })

const _relationshipsBrowserLogic = machine.createMachine({
  id: 'relationships-browser',
  context: ({ input }) => ({
    subject: input.subject,
    viewId: input.viewId,
    scope: input.viewId ? input.scope : 'global',
    closeable: input.closeable ?? true,
    enableSelectSubject: input.enableSelectSubject ?? true,
    enableChangeScope: input.enableChangeScope ?? true,
    xyflow: null,
    xystore: null,
    layouted: null,
    navigateFromNode: null,
    xynodes: [],
    xyedges: [],
  }),
  initial: 'initializing',
  on: {
    'xyflow.applyNodeChanges': {
      actions: xyflowApplyNodeChanges(),
    },
    'xyflow.applyEdgeChanges': {
      actions: xyflowApplyEdgeChanges(),
    },
  },
  states: {
    initializing: {
      on: {
        'xyflow.init': {
          actions: xyflowInit(),
          target: 'isReady',
        },
        'update.view': {
          actions: updateView(),
          target: 'isReady',
        },
        'stop': 'closed',
        'close': 'closed',
      },
    },
    'isReady': {
      always: [{
        guard: 'isReady',
        actions: [
          xyflowFitDiagram({ duration: 0 }),
          raise({ type: 'xyflow.updateNodeInternals' }, { delay: 150 }),
        ],
        target: 'active',
      }, {
        target: 'initializing',
      }],
    },
    'active': {
      initial: 'idle',
      tags: ['active'],
      on: {
        'xyflow.nodeClick': {
          actions: enqueueActions(({ event, enqueue }) => {
            if ('fqn' in event.node.data) {
              const fqn = event.node.data.fqn
              enqueue.raise({
                type: 'navigate.to',
                subject: fqn,
                fromNode: event.node.id,
              })
            }
          }),
        },
        'xyflow.edgeClick': [
          {
            guard: 'hasViewId',
            actions: enqueueActions(({ event, context, enqueue }) => {
              if (
                event.edge.selected || event.edge.data.relations.length > 1
                // (context.xyedges.some(e => e.data.dimmed === true || e.data.dimmed === 'immediate') && !event.edge.data.dimmed)
              ) {
                enqueue(sendParent(
                  {
                    type: 'relationshipsBrowser.openRelationshipDetails',
                    viewId: nonNullable(context.viewId),
                    source: event.edge.data.sourceFqn,
                    target: event.edge.data.targetFqn,
                  } satisfies RelationshipsBrowserRequest,
                ))
              } else {
                enqueue(openRelationshipSource())
              }
            }),
          },
          {
            actions: openRelationshipSource(),
          },
        ],
        'navigate.to': {
          actions: [
            assign({
              subject: ({ event }) => event.subject,
              viewId: ({ event, context }) => event.viewId ?? context.viewId ?? null,
              navigateFromNode: ({ event }) => event.fromNode ?? null,
            }),
          ],
        },
        'xyflow.paneDblClick': {
          actions: xyflowFitDiagram(),
        },
        'update.view': {
          actions: updateLayouted(),
          target: '.layouting',
        },
        'change.scope': {
          actions: assign({
            scope: ({ event }) => event.scope,
          }),
        },
        'xyflow.updateNodeInternals': {
          actions: xyflowUpdateNodeInternals(),
        },
        'fitDiagram': {
          actions: xyflowFitDiagram(),
        },
        'xyflow.resized': {
          actions: [
            cancel('fitDiagram'),
            raise({ type: 'fitDiagram' }, { id: 'fitDiagram', delay: 300 }),
          ],
        },
        'xyflow.init': {
          actions: xyflowInit(),
        },
        'xyflow.unmount': {
          target: 'initializing',
        },
        'close': 'closed',
      },
      states: {
        'idle': {
          on: {
            'xyflow.edgeMouseEnter': {
              actions: [
                assign({
                  xynodes: ({ context, event }) => refreshLayoutHandles(context, [event.edge]),
                  xyedges: ({ context, event }) => {
                    const hasDimmed = context.xyedges.some(edge => edge.data.dimmed !== false || edge.selected)
                    return context.xyedges.map(edge => {
                      if (edge.id === event.edge.id) {
                        return Base.setData(edge, {
                          hovered: true,
                          dimmed: false,
                        })
                      }
                      const other = Base.setHovered(edge, false)
                      return hasDimmed && !edge.selected ? Base.setDimmed(other, 'immediate') : other
                    })
                  },
                }),
                cancel('undim.edges'),
                cancel('dim.nonhovered.edges'),
                raise({ type: 'dim.nonhovered.edges' }, { id: 'dim.nonhovered.edges', delay: 200 }),
              ],
            },
            'xyflow.edgeMouseLeave': {
              actions: [
                assign({
                  xyedges: ({ context, event }) => {
                    return context.xyedges.map(edge => {
                      if (edge.id === event.edge.id) {
                        return Base.setHovered(edge, false)
                      }
                      return edge
                    })
                  },
                }),
                cancel('dim.nonhovered.edges'),
                raise({ type: 'undim.edges' }, { id: 'undim.edges', delay: 400 }),
              ],
            },
            'dim.nonhovered.edges': {
              actions: assign({
                xyedges: ({ context }) =>
                  context.xyedges.map(edge =>
                    edge.data.hovered
                      ? edge
                      : Base.setDimmed(edge, edge.data.dimmed === 'immediate' ? 'immediate' : true)
                  ),
              }),
            },
            'undim.edges': {
              actions: assign({
                xyedges: ({ context }) => {
                  // const hasSelected = context.xyedges.some(edge => edge.selected === true)
                  // if (hasSelected) {
                  //   return context.xyedges.map(edge =>
                  //     Base.setDimmed(edge, edge.selected !== true ? 'immediate' : false)
                  //   )
                  // }
                  return context.xyedges.map(Base.setDimmed(false))
                },
              }),
            },
            'xyflow.selectionChange': {
              actions: enqueueActions(({ event, context, enqueue }) => {
                if (context.layouted?.isLarge && event.edges.length > 0) {
                  enqueue.assign({ xynodes: refreshLayoutHandles(context, event.edges) })
                }
                if (
                  event.edges.length === 0 && context.xyedges.some(e => e.data.dimmed) &&
                  !context.xyedges.some(e => e.data.hovered)
                ) {
                  enqueue.raise({ type: 'undim.edges' })
                }
              }),
            },
          },
        },
        'layouting': {
          invoke: {
            id: 'layouter',
            src: 'layouter',
            input: ({ context }) => {
              return {
                subjectId: context.subject,
                navigateFromNode: context.navigateFromNode,
                xyflow: nonNullable(context.xyflow),
                xystore: nonNullable(context.xystore),
                update: nonNullable(context.layouted),
              }
            },
            onDone: {
              target: 'idle',
              actions: enqueueActions(({ enqueue, event }) => {
                enqueue.assign({
                  xynodes: event.output.xynodes,
                  xyedges: event.output.xyedges,
                  navigateFromNode: null,
                })
                // the nodes that stay may have other ports
                enqueue.raise({ type: 'xyflow.updateNodeInternals' }, { delay: 50 })
              }),
            },
          },
          on: {
            'update.xydata': {
              actions: assign({
                xynodes: ({ event }) => event.xynodes,
                xyedges: ({ event }) => event.xyedges,
              }),
            },
            // the nodes on the screen are on their way out
            'xyflow.nodeClick': {},
            'xyflow.edgeClick': {},
            'xyflow.applyEdgeChanges': {
              // actions: log('layouting: ignore xyflow.applyEdgeChanges'),
            },
            'xyflow.applyNodeChanges': {
              // actions: log('layouting: ignore xyflow.applyNodeChanges'),
            },
          },
        },
      },
    },
    closed: {
      id: 'closed',
      type: 'final',
      entry: dispose(),
    },
  },
  exit: dispose(),
})

export interface RelationshipsBrowserLogic extends
  StateMachine<
    Context,
    Events,
    {},
    any,
    any,
    any,
    any,
    any,
    Tags,
    Input,
    any,
    any,
    any,
    any
  >
{
}

export const relationshipsBrowserLogic: RelationshipsBrowserLogic = _relationshipsBrowserLogic as any

export type RelationshipsBrowserSnapshot = SnapshotFrom<RelationshipsBrowserLogic>
export interface RelationshipsBrowserActorRef extends ActorRef<RelationshipsBrowserSnapshot, Events> {
}

export type {
  Input as RelationshipsBrowserInput,
}
