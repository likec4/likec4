// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type {
  DiagramNode,
  DiagramView,
  LayoutType,
  NodeId,
  StepPath,
  ViewChange,
  ViewId,
} from '@likec4/core/types'
import type { Writable } from 'type-fest'
import type { XYStoreApi } from '../../hooks/useXYFlow'
import type { OpenSourceParams } from '../../LikeC4Diagram.props'
import type { Types } from '../types'
// oxlint-disable triple-slash-reference
// oxlint-disable no-floating-promises
import {
  dynamicViewFlow,
  exact,
  invariant,
  isDynamicView,
  nonexhaustive,
  nonNullable,
} from '@likec4/core'
import { BBox, distanceBetween } from '@likec4/core/geometry'
import { getViewFolderPath } from '@likec4/core/model'
import { isString } from '@likec4/core/utils'
import { type NodeChange, type Rect, getNodeDimensions, nodeToRect } from '@xyflow/system'
import { produce } from 'immer'
import { hasAtLeast, isDeepEqual, mapToObj, omit } from 'remeda'
import {
  type ActorSystem,
  assertEvent,
} from 'xstate'
import { Base } from '../../base'
import { type DetailsSubject, detailsSubject } from '../../overlays/element-details/subject'
import { viewRouting } from '../../utils/view-routing'
import { convertToXYFlow } from '../convert-to-xyflow'
import { createLayoutConstraints } from '../useLayoutConstraints'
import { type AlignmentMode, getAligner, toNodeRect } from './aligners'
import {
  focusNodesEdges,
  mergeXYNodesEdges,
  resetEdgeControlPoints,
} from './assign'
import { type DistributionMode, getDistributer } from './distributors'
import {
  cancelFitDiagram,
  raiseFitDiagram,
  setViewport,
  setViewportCenter,
  viewportToFitBounds,
} from './machine.actions.layout'
import { type Context, type Events, type ResizeMode, machine } from './machine.setup'
import {
  findDiagramEdge,
  findDiagramNode,
  typedSystem,
  viewBounds,
} from './utils'

export * from './machine.actions.layout'

export const resetSelection = () =>
  machine.raise({
    type: 'xyflow.resetSelection',
  })

/**
 * Resolves the layout type requested by `emit.onLayoutTypeChange`,
 * or toggles the current one, if the action is triggered by another event.
 */
const resolveNextLayoutType = (context: Context, event: Events): LayoutType => {
  if (event.type === 'emit.onLayoutTypeChange') {
    return event.layoutType
  }
  return context.view._layout === 'auto' ? 'manual' : 'auto'
}

/**
 * Comparing layouts: before switching the layout type,
 * remembers the viewport of the current layout (to restore it when switching back)
 * and cancels pending editor changes when switching from manual to auto.
 */
export const beforeLayoutTypeChangeWhileComparing = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    const currentLayoutType = context.view._layout
    const nextLayoutType = resolveNextLayoutType(context, event)
    if (!currentLayoutType || currentLayoutType === nextLayoutType) {
      return
    }
    if (currentLayoutType === 'manual') {
      enqueue.sendTo(typedSystem.editorActor, { type: 'cancel' })
      enqueue.assign({
        viewportOnManualLayout: context.viewport,
      })
      return
    }
    enqueue.assign({
      viewportOnAutoLayout: context.viewport,
    })
  })

/**
 * Comparing layouts: on exit, switches back to manual layout (if auto is active)
 * and forgets the remembered viewports.
 */
export const exitComparingLayouts = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    if (context.view._layout === 'auto') {
      enqueue.emit({
        type: 'onLayoutTypeChange',
        layoutType: 'manual',
      })
    }
    enqueue.assign({
      viewportOnAutoLayout: null,
      viewportOnManualLayout: null,
    })
  })

export const onEdgeDoubleClickResetControlPoints = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.edgeDoubleClick')
    if (!event.edge.data.controlPoints) {
      return {}
    }
    const { nodeLookup } = context.xystore.getState()
    return {
      xyedges: context.xyedges.map((e) => {
        if (e.id !== event.edge.id) {
          return e
        }
        const controlPoints = resetEdgeControlPoints(nodeLookup, e)
        const pt = controlPoints[0]
        return {
          ...e,
          data: {
            ...e.data,
            controlPoints,
            labelBBox: e.data.labelBBox ? { ...e.data.labelBBox, ...pt } : null,
            labelXY: null,
          },
        } as Types.Edge
      }),
    }
  })

// Simple assign actions that don't depend on others
export const assignLastClickedNode = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.nodeClick')
    const { lastClickedNode } = context
    if (!lastClickedNode || lastClickedNode.id !== event.node.id) {
      return {
        lastClickedNode: {
          id: event.node.id as NodeId,
          clicks: 1,
          timestamp: Date.now(),
        },
      }
    }
    return {
      lastClickedNode: {
        id: lastClickedNode.id,
        clicks: lastClickedNode.clicks + 1,
        timestamp: Date.now(),
      },
    }
  })

export const assignFocusedNode = () =>
  machine.assign(({ event }) => {
    let focusedNode
    let autoUnfocusTimer = false
    switch (event.type) {
      case 'xyflow.nodeClick':
        focusedNode = event.node.data.id
        break
      case 'focus.node': {
        focusedNode = event.nodeId
        autoUnfocusTimer = event.autoUnfocus === true
        break
      }
      default:
        throw new Error(`Unexpected event type: ${event.type} in action 'assign: focusedNode'`)
    }
    return {
      focusedNode,
      autoUnfocusTimer,
    }
  })

export const resetLastClickedNode = () =>
  machine.assign(() => ({
    lastClickedNode: null,
  }))

export const updateFeatures = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'update.features')
    return {
      features: {
        ...context.features,
        ...event.features,
      },
    }
  })

export const updateInputs = () =>
  machine.assign(({ event }) => {
    assertEvent(event, 'update.inputs')
    return exact({ ...event.inputs })
  })

export const updateProjectId = () =>
  machine.assign(({ event, context }) => {
    assertEvent(event, 'update.view')
    return { projectId: event.projectId ?? context.projectId }
  })

export const assignXYDataFromView = (view?: DiagramView) =>
  machine.assign(({ context, event }) => {
    let xydata
    if (view) {
      xydata = convertToXYFlow({
        currentViewId: context.view.id,
        dynamicViewVariant: context.dynamicViewVariant,
        elementViewVariant: context.elementViewVariant,
        view,
        where: context.where,
        collapsedSequenceFlows: context.collapsedSequenceFlows,
      })
    } else {
      assertEvent(event, 'update.view')
      xydata = 'xynodes' in event ? event : convertToXYFlow({
        currentViewId: context.view.id,
        dynamicViewVariant: context.dynamicViewVariant,
        elementViewVariant: context.elementViewVariant,
        view: event.view,
        where: context.where,
        collapsedSequenceFlows: context.collapsedSequenceFlows,
      })
    }

    const update = mergeXYNodesEdges(context, xydata)
    const nodeIds = new Set(update.xynodes.map(n => n.id))
    const selectedNodeIds = new Set(update.xynodes.filter(n => n.selected).map(n => n.id))
    const nodeSelectionOrder = context.nodeSelectionOrder.filter(id => selectedNodeIds.has(id))

    let { lastClickedNode, focusedNode, activeWalkthrough } = context
    if (lastClickedNode || focusedNode || activeWalkthrough) {
      if (lastClickedNode && !nodeIds.has(lastClickedNode.id)) {
        lastClickedNode = null
      }
      if (focusedNode && !nodeIds.has(focusedNode)) {
        focusedNode = null
      }

      const stepId = activeWalkthrough?.stepId
      if (stepId && !update.xyedges.some(e => e.id === stepId)) {
        activeWalkthrough = null
      }
      return {
        ...update,
        nodeSelectionOrder,
        lastClickedNode,
        focusedNode,
        activeWalkthrough,
      }
    }

    return { ...update, nodeSelectionOrder }
  })

export const focusOnNodesAndEdges = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const next = focusNodesEdges(context)
    if (next) {
      enqueue.assign(next)
    } else {
      // No focused node, cancel focus
      enqueue.raise({ type: 'key.esc' })
    }
  })

export const undimEverything = () =>
  machine.assign(({ context }) => ({
    xynodes: context.xynodes.map(Base.setDimmed(false)),
    xyedges: context.xyedges.map(Base.setData({
      dimmed: false,
      active: false,
    })),
  }))

export const assignDynamicViewVariant = () =>
  machine.assign(({ event }) => {
    assertEvent(event, 'switch.dynamicViewVariant')
    return {
      dynamicViewVariant: event.variant,
    }
  })

export const assignElementViewVariant = () =>
  machine.assign(({ event }) => {
    assertEvent(event, 'switch.elementViewVariant')
    return {
      elementViewVariant: event.variant,
    }
  })

// Mouse event handlers with parameters
export const onNodeMouseEnter = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.nodeMouseEnter')
    const hoveredNodeId = isString(event.node) ? event.node : event.node.id
    return {
      xynodes: context.xynodes.map(n => {
        if (n.id === hoveredNodeId) {
          return Base.setHovered(n, true)
        }
        return n
      }),
    }
  })

export const onNodeMouseLeave = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.nodeMouseLeave')
    const leftNodeId = isString(event.node) ? event.node : event.node.id
    return {
      xynodes: context.xynodes.map(n => {
        if (n.id === leftNodeId) {
          return Base.setHovered(n, false)
        }
        return n
      }),
    }
  })

export const emitPaneClick = () =>
  machine.emit(() => ({
    type: 'paneClick',
  }))

export const emitPaneDblClick = () =>
  machine.emit(() => ({
    type: 'paneDblClick',
  }))

export const emitOpenSource = (params?: OpenSourceParams) =>
  machine.emit(({ event }) => {
    if (params) {
      return ({
        type: 'openSource',
        params,
      })
    }
    assertEvent(event, 'open.source')
    return {
      type: 'openSource',
      params: omit(event, ['type']),
    }
  })

export const emitOpenSourceOfView = () =>
  machine.emit(({ context }) => ({
    type: 'openSource',
    params: {
      view: context.view.id,
    },
  }))

export const emitInitialized = () =>
  machine.emit(({ context }) => {
    invariant(context.xyflow, 'XYFlow instance not found')
    return {
      type: 'initialized',
      instance: context.xyflow,
    }
  })

export const emitNodeClick = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'xyflow.nodeClick')
    const node = findDiagramNode(context, event.node.data.id)
    if (!node) {
      return
    }
    enqueue.emit({
      type: 'nodeClick',
      node,
      xynode: event.node,
    })
  })

export const emitNavigateTo = (params?: { viewId: ViewId }) =>
  machine.emit(({ context }) => ({
    type: 'navigateTo',
    viewId: params?.viewId ?? nonNullable(context.lastOnNavigate, 'Invalid state, lastOnNavigate is null').toView,
    projectId: context.projectId,
  }))

export const emitEdgeClick = () =>
  machine.emit(({ context, event }) => {
    assertEvent(event, 'xyflow.edgeClick')
    const edge = nonNullable(findDiagramEdge(context, event.edge.data.id), `Edge ${event.edge.id} not found in diagram`)
    return {
      type: 'edgeClick',
      edge,
      xyedge: event.edge,
    }
  })

export const triggerChange = (viewChange?: ViewChange) =>
  machine.enqueueActions(({ event, enqueue }) => {
    let change: ViewChange
    if (viewChange) {
      change = { ...viewChange }
    } else {
      assertEvent(event, 'trigger.change')
      change = event.change
    }

    enqueue.assign({
      viewportChangedManually: true,
    })
    enqueue.sendTo(
      typedSystem.editorActor,
      {
        type: 'change.view',
        change,
      },
    )
  })

export const emitOnLayoutTypeChange = () =>
  machine.enqueueActions(({ event, context, enqueue }) => {
    if (!context.features.enableCompareWithLatest) {
      console.warn('Layout type cannot be changed while CompareWithLatest feature is disabled')
      return
    }
    const currentLayoutType = context.view._layout
    const nextLayoutType = resolveNextLayoutType(context, event)

    if (currentLayoutType === nextLayoutType) {
      console.warn('Ignoring layout type change event, layout type is already', currentLayoutType)
      return
    }

    enqueue.emit({
      type: 'onLayoutTypeChange',
      layoutType: nextLayoutType,
    })
  })

/**
 * Returns selected nodes, excluding those that are descendants of other selected nodes.
 * Selected compound nodes are moved as a whole, keeping children positions relative to them.
 */
export function selectedNodesWithoutDescendants(xystore: XYStoreApi): string[] {
  const { nodeLookup } = xystore.getState()
  const selected = new Set(nodeLookup.values().filter(n => n.selected).map(n => n.id))
  const hasSelectedAncestor = (id: string): boolean => {
    let parentId = nodeLookup.get(id)?.parentId
    while (parentId) {
      if (selected.has(parentId)) {
        return true
      }
      parentId = nodeLookup.get(parentId)?.parentId
    }
    return false
  }
  return [...selected].filter(id => !hasSelectedAncestor(id))
}

/**
 * Updates the order in which nodes were selected, based on xyflow select and remove changes
 */
export function updateNodeSelectionOrder(
  order: ReadonlyArray<string>,
  changes: ReadonlyArray<NodeChange>,
): ReadonlyArray<string> {
  let next = order
  for (const change of changes) {
    if (change.type === 'remove') {
      next = next.filter(id => id !== change.id)
      continue
    }
    if (change.type !== 'select') {
      continue
    }
    const isInOrder = next.includes(change.id)
    if (change.selected && !isInOrder) {
      next = [...next, change.id]
    }
    if (!change.selected && isInOrder) {
      next = next.filter(id => id !== change.id)
    }
  }
  return next
}

/**
 * Sorts node ids by selection order, nodes with unknown order go last
 */
export function sortBySelectionOrder(ids: ReadonlyArray<string>, order: ReadonlyArray<string>): string[] {
  const indexOf = (id: string) => {
    const index = order.indexOf(id)
    return index === -1 ? Infinity : index
  }
  return [...ids].sort((a, b) => indexOf(a) - indexOf(b))
}

export const selectNodesAndEdges = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'xyflow.select')
    const selectedNodes = new Set(event.nodes ?? [])
    const selectedEdges = new Set(event.edges ?? [])
    return {
      xynodes: context.xynodes.map(node => {
        const selected = selectedNodes.has(node.data.id)
        return selected === (node.selected ?? false) ? node : { ...node, selected }
      }),
      xyedges: context.xyedges.map(edge => {
        const selected = selectedEdges.has(edge.data.id)
        return selected === (edge.selected ?? false) ? edge : { ...edge, selected }
      }),
      nodeSelectionOrder: (event.nodes ?? []).filter(id => context.xynodes.some(node => node.data.id === id)),
    }
  })

export const layoutResize = (params?: { mode: ResizeMode }) =>
  machine.createAction(({ context, event }) => {
    let mode
    if (params) {
      mode = params.mode
    } else {
      assertEvent(event, 'layout.resize')
      mode = event.mode
    }
    const xystore = context.xystore
    const { nodeLookup } = xystore.getState()
    const nodesToResize = sortBySelectionOrder(selectedNodesWithoutDescendants(xystore), context.nodeSelectionOrder)

    if (!hasAtLeast(nodesToResize, 2)) {
      console.warn('At least 2 nodes must be selected to resize')
      return
    }
    const [referenceId, ...others] = nodesToResize
    const reference = getNodeDimensions(nonNullable(nodeLookup.get(referenceId), `Node ${referenceId} not found`))
    const constraints = createLayoutConstraints(xystore, nodesToResize, viewRouting(context.view))
    for (const id of others) {
      constraints.resize(id, mode === 'Width' ? { width: reference.width } : { height: reference.height })
    }
    constraints.updateXYFlow()
  })

export const layoutAlign = (params?: { mode: AlignmentMode }) =>
  machine.createAction(({ context, event }) => {
    let mode
    if (params) {
      mode = params.mode
    } else {
      assertEvent(event, 'layout.align')
      mode = event.mode
    }
    const xystore = context.xystore
    const { nodeLookup } = xystore.getState()
    const nodesToAlign = selectedNodesWithoutDescendants(xystore)

    if (!hasAtLeast(nodesToAlign, 2)) {
      console.warn('At least 2 nodes must be selected to align')
      return
    }
    const constraints = createLayoutConstraints(xystore, nodesToAlign, viewRouting(context.view))
    const aligner = getAligner(mode)

    const nodes = nodesToAlign.map(id => ({
      node: nonNullable(nodeLookup.get(id)),
      rect: nonNullable(constraints.rects.get(id)),
    }))
    aligner.computeLayout(nodes.map(({ node }) => toNodeRect(node)))

    for (const { rect, node } of nodes) {
      rect.positionAbsolute = {
        ...rect.positionAbsolute,
        ...aligner.applyPosition(toNodeRect(node)),
      }
    }
    constraints.updateXYFlow()
  })

export const layoutDistribute = (params?: { mode: DistributionMode }) =>
  machine.createAction(({ context, event }) => {
    let mode
    if (params) {
      mode = params.mode
    } else {
      assertEvent(event, 'layout.distribute')
      mode = event.mode
    }
    const xystore = context.xystore
    const { nodeLookup } = xystore.getState()
    const nodesToDistribute = selectedNodesWithoutDescendants(xystore)

    if (!hasAtLeast(nodesToDistribute, 3)) {
      console.warn('At least 3 nodes must be selected to distribute')
      return
    }
    const constraints = createLayoutConstraints(xystore, nodesToDistribute, viewRouting(context.view))
    const distributor = getDistributer(mode)

    const nodes = nodesToDistribute.map(id => ({
      node: nonNullable(nodeLookup.get(id)),
      rect: nonNullable(constraints.rects.get(id)),
    }))
    distributor.computeLayout(nodes.map(({ node }) => toNodeRect(node)))

    for (const { rect, node } of nodes) {
      rect.positionAbsolute = {
        ...rect.positionAbsolute,
        ...distributor.applyPosition(toNodeRect(node)),
      }
    }
    constraints.updateXYFlow()
  })

export const resetEdgesControlPoints = () =>
  machine.assign(({ context }) => {
    const { nodeLookup } = context.xystore.getState()
    return {
      xyedges: context.xyedges.map(edge => {
        if (!edge.data.controlPoints) {
          return edge
        }
        const controlPoints = resetEdgeControlPoints(nodeLookup, edge)
        const pt = controlPoints[0]
        return {
          ...edge,
          data: {
            ...edge.data,
            controlPoints,
            labelBBox: edge.data.labelBBox ? { ...edge.data.labelBBox, x: pt.x, y: pt.y } : null,
            labelXY: edge.data.labelXY ? pt : null,
          },
        } as Types.Edge
      }),
    }
  })

export const notationsHighlight = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'notations.highlight')

    const { notation, kind } = event
    const targetKinds = kind ? [kind] : notation.kinds

    const shouldHighlight = (node: DiagramNode) =>
      node.notation === notation.title &&
      node.shape === notation.shape &&
      node.color === notation.color &&
      targetKinds.includes(node.kind)

    const xynodes = context.xynodes.map((n) => {
      const node = findDiagramNode(context, n.data.id)
      const highlighted = node && shouldHighlight(node)
      return Base.setDimmed(n, highlighted ? false : 'immediate')
    })

    const xyedges = context.xyedges.map((edge) => {
      return Base.setDimmed(edge, true)
    })

    return { xynodes, xyedges }
  })

export const tagHighlight = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'tag.highlight')
    const tag = event.tag.startsWith('#') ? event.tag.slice(1) : event.tag
    return {
      xynodes: context.xynodes.map((n) => {
        if (n.data.tags && n.data.tags.includes(tag)) {
          return Base.setDimmed(n, false)
        }
        return Base.setDimmed(n, true)
      }),
    }
  })

export const highlightNodeOrEdge = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, ['highlight.edge', 'highlight.node'])
    switch (event.type) {
      case 'highlight.node': {
        const nodeId = event.nodeId
        const node = context.xynodes.find(n => n.id === nodeId)
        if (!node) {
          console.warn(`Node with id ${nodeId} not found for highlighting`)
          return {}
        }
        // With everything inside of it, if it is a compound
        const highlighted = new Set<string>([nodeId])
        let size = 0
        while (size !== highlighted.size) {
          size = highlighted.size
          for (const n of context.xynodes) {
            if (n.parentId && highlighted.has(n.parentId)) {
              highlighted.add(n.id)
            }
          }
        }
        return {
          xynodes: context.xynodes.map(n => Base.setDimmed(n, !highlighted.has(n.id))),
          xyedges: context.xyedges.map(e =>
            Base.setData(e, {
              dimmed: !highlighted.has(e.source) || !highlighted.has(e.target),
              active: false,
            })
          ),
        }
      }
      case 'highlight.edge': {
        const edgeId = event.edgeId
        let edge = context.xyedges.find(e => e.id === edgeId)
        if (!edge) {
          console.warn(`Edge with id ${edgeId} not found for highlighting`)
          return {}
        }
        return {
          xynodes: context.xynodes.map(n => {
            return Base.setDimmed(n, edge.source !== n.id && edge.target !== n.id)
          }),
          xyedges: context.xyedges.map(e => {
            return Base.setData(e, {
              dimmed: e.id !== edgeId,
              active: e.id === edgeId,
            })
          }),
        }
      }
      default:
        nonexhaustive(event)
    }
  })

export const assignToggledFeatures = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'toggle.feature')
    const feature = `enable${event.feature}` as const
    const currentValue = context.toggledFeatures[feature] ??
      context.features[feature]
    const nextValue = event.forceValue ?? !currentValue

    return {
      toggledFeatures: {
        ...context.toggledFeatures,
        [feature]: nextValue,
      },
    }
  })

export const persistToggledFeatures = () =>
  machine.enqueueActions(({ enqueue }) => {
    // Call action from machine to trigger persist effect
    enqueue({ type: 'persistToggledFeatures' })
  })

// SendTo actions that don't depend on others
export const closeSearch = () =>
  machine.enqueueActions(({ enqueue, system }) => {
    const searchActor = typedSystem(system).searchActorRef
    if (searchActor) {
      enqueue.sendTo(searchActor, { type: 'close' })
    }
  })

export const closeAllOverlays = () =>
  machine.sendTo(
    typedSystem.overlaysActor,
    {
      type: 'close.all',
    },
  )

export const stopEditorActor = () =>
  machine.enqueueActions(({ enqueue, system }) => {
    const actor = typedSystem(system).editorActorRef
    if (!actor) return
    enqueue.stopChild(actor)
  })

/**
 * Ensure that the sync layout actor is running or stopped based on the read-only state
 */
export const ensureEditorActor = () =>
  machine.enqueueActions(({ enqueue, context, system, check }) => {
    const hasEditor = check('enabled: Editor')
    const editor = typedSystem(system).editorActorRef
    // Check if the context is read-only
    if (!hasEditor && editor) {
      enqueue.stopChild(editor)
      return
    }
    if (hasEditor && !editor) {
      enqueue.spawnChild('editor', {
        id: 'editor',
        systemId: 'editor',
        input: {
          viewId: context.view.id,
        },
        syncSnapshot: true,
      })
    }
  })

export const startEditing = (subject: 'node' | 'edge' = 'node') =>
  machine.sendTo(
    typedSystem.editorActor,
    {
      type: 'edit.move.start',
      subject,
    },
  )

export const sendSynced = () => {
  if (import.meta.env.DEV) {
    console.log('sendSynced')
  }
  return machine.sendTo(
    typedSystem.editorActor,
    {
      type: 'view.synched',
    },
  )
}

export const stopEditing = (wasChanged = false) =>
  machine.sendTo(
    typedSystem.editorActor,
    {
      type: wasChanged ? 'edit.move.end' : 'edit.move.cancel',
    },
  )

export const cancelEditing = () =>
  machine.sendTo(
    typedSystem.editorActor,
    {
      type: 'cancel',
    },
  )

export const openNodeDetails = () =>
  machine.enqueueActions(({ context, event, enqueue, check }) => {
    let initiatedFrom = null as null | {
      node: NodeId
      clientRect: Rect
    }
    let fromNodeId: NodeId | undefined, subject: DetailsSubject
    switch (true) {
      case event.type === 'xyflow.nodeClick': {
        const clickedSubject = detailsSubject(event.node.data)
        if (!clickedSubject) {
          console.warn('No model or deployment reference in clicked node data')
          return
        }
        subject = clickedSubject
        fromNodeId = event.node.data.id
        break
      }
      case event.type === 'open.nodeDetails': {
        if (isString(event.target)) {
          const node = context.xynodes.find(n => n.id === event.target)
          const nodeSubject = node ? detailsSubject(node.data) : null
          if (!nodeSubject) {
            console.warn('No model or deployment reference for node', event.target)
            return
          }
          subject = nodeSubject
          fromNodeId = event.fromNode ?? event.target
        } else {
          subject = event.target
          fromNodeId = event.fromNode ?? (subject.type === 'deployment'
            ? context.view.nodes.find(n => n.deploymentRef === subject.deployment)?.id
            : undefined)
        }
        break
      }
      default: {
        if (!context.lastClickedNode) {
          console.warn('No last clicked node')
          return
        }
        fromNodeId = context.lastClickedNode.id
        const node = context.xynodes.find(n => n.id === fromNodeId)
        const clickedSubject = node ? detailsSubject(node.data) : null
        if (!clickedSubject) {
          console.warn('No model or deployment reference in last clicked node')
          return
        }
        subject = clickedSubject
        break
      }
    }

    enqueue.emit({
      type: 'openElementDetails',
      subject,
      viewId: context.view.id,
    })
    // a host that shows the details itself overrides the guard
    if (!check({ type: 'elementDetails: in overlay', params: { subject } })) {
      return
    }

    const internalNode = fromNodeId ? context.xystore.getState().nodeLookup.get(fromNodeId) : null
    if (fromNodeId && internalNode) {
      const nodeRect = nodeToRect(internalNode)
      const zoom = context.xyflow!.getZoom()

      const clientRect = {
        ...context.xyflow!.flowToScreenPosition(nodeRect),
        width: nodeRect.width * zoom,
        height: nodeRect.height * zoom,
      }
      initiatedFrom = {
        node: fromNodeId,
        clientRect,
      }
    }

    enqueue.sendTo(
      typedSystem.overlaysActor,
      {
        type: 'open.elementDetails' as const,
        subject: subject,
        currentView: context.view,
        ...(initiatedFrom && { initiatedFrom }),
      },
    )
  })

/**
 * Asks for the search: the host hears it, and the diagram opens its own if enabled
 */
export const openSearch = () =>
  machine.enqueueActions(({ context, event, enqueue, check }) => {
    assertEvent(event, 'open.search')
    enqueue.emit({
      type: 'openSearch',
      search: event.search ?? '',
      viewId: context.view.id,
    })
    if (check('enabled: Search')) {
      enqueue.sendTo(typedSystem.searchActor, { type: 'open', search: event.search })
    }
  })

export const openOverlay = () =>
  machine.enqueueActions(({ context, event, enqueue, check }) => {
    assertEvent(event, [
      'open.relationshipsBrowser',
      'open.relationshipDetails',
      'open.nodeDetails',
    ])

    if (!check('enabled: Overlays')) {
      console.warn('Overlays feature is disabled')
      return
    }

    switch (event.type) {
      case 'open.nodeDetails': {
        check('enabled: ElementDetails')
          ? enqueue(openNodeDetails())
          : console.warn('ElementDetails feature is disabled')
        break
      }

      case 'open.relationshipsBrowser': {
        if (!context.features.enableRelationshipBrowser) {
          console.warn('RelationshipBrowser feature is disabled')
          return
        }
        const scope = event.scope ?? context.relationshipBrowserScope
        enqueue.emit({
          type: 'openRelationshipsBrowser',
          fqn: event.fqn,
          scope,
          viewId: context.view.id,
        })
        // a host that shows the browser itself overrides the guard
        if (!check('relationshipsBrowser: in overlay')) {
          return
        }
        enqueue.sendTo(
          typedSystem.overlaysActor,
          {
            type: 'open.relationshipsBrowser',
            subject: event.fqn,
            viewId: context.view.id,
            scope,
            closeable: true,
            enableChangeScope: true,
            enableSelectSubject: true,
          },
        )
        break
      }
      case 'open.relationshipDetails': {
        if (!context.features.enableRelationshipDetails) {
          console.warn('RelationshipDetails feature is disabled')
          return
        }
        enqueue.emit({
          type: 'openRelationshipDetails',
          params: event.params,
          viewId: context.view.id,
        })
        // a host that shows the details itself overrides the guard
        if (!check('relationshipDetails: in overlay')) {
          return
        }
        enqueue.sendTo(
          typedSystem.overlaysActor,
          {
            type: 'open.relationshipDetails',
            viewId: context.view.id,
            ...event.params,
          },
        )
        break
      }
      default:
        nonexhaustive(event)
    }
  })

export const openSourceOfFocusedOrLastClickedNode = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const nodeId = context.focusedNode ?? context.lastClickedNode?.id
    if (!nodeId || !context.features.enableVscode) return
    const diagramNode = findDiagramNode(context, nodeId)
    if (!diagramNode) return

    if (diagramNode.deploymentRef) {
      enqueue.raise({ type: 'open.source', deployment: diagramNode.deploymentRef })
    } else if (diagramNode.modelRef) {
      enqueue.raise({ type: 'open.source', element: diagramNode.modelRef })
    }
  })

/**
 * Ensure that the overlays actor is running or stopped based on the current feature flags
 */
export const ensureOverlaysActor = () =>
  machine.enqueueActions(({ enqueue, check, system }) => {
    const enabled = check('enabled: Overlays')
    const running = typedSystem(system).overlaysActorRef
    if (enabled && !running) {
      enqueue.spawnChild('overlays', {
        id: 'overlays',
        systemId: 'overlays',
        syncSnapshot: true,
      })
      return
    }
    if (!enabled && running) {
      enqueue.sendTo(running, {
        type: 'close.all',
      })
      enqueue.stopChild(running)
    }
  })

/**
 * Ensure that the navigation panel actor is running or stopped based on the current state
 */
export const ensureNavigationPanelActor = () =>
  machine.enqueueActions(({ enqueue, check, system, context }) => {
    const enabled = check('enabled: NavigationPanel')
    const running = typedSystem(system).navigationActorRef
    const viewFolder = context.view.title && getViewFolderPath(context.view.title) || ''
    if (enabled && !running) {
      enqueue.spawnChild('navigationPanel', {
        id: 'navigationPanel',
        systemId: 'navigationPanel',
        input: {
          viewId: context.view.id,
          viewFolder,
        },
        syncSnapshot: true,
      })
      return
    }
    if (!enabled && running) {
      enqueue.stopChild(running)
    }
  })

/**
 * Ensure that the search actor is running or stopped based on the current feature flags
 */
export const ensureSearchActor = () =>
  machine.enqueueActions(({ enqueue, check, system }) => {
    const enabled = check('enabled: Search')
    const running = typedSystem(system).searchActorRef
    if (enabled && !running) {
      enqueue.spawnChild('search', {
        id: 'search',
        systemId: 'search',
        syncSnapshot: true,
      })
      return
    }
    if (!enabled && running) {
      enqueue.sendTo(running, {
        type: 'close',
      })
      enqueue.stopChild(running)
    }
  })

export const onEdgeMouseEnter = () =>
  machine.enqueueActions(({ enqueue, context, event }) => {
    assertEvent(event, 'xyflow.edgeMouseEnter')
    let edge = event.edge
    let parentFlow = edge.type === 'seq-step' && edge.data.parentFlow

    enqueue.assign({
      xyedges: context.xyedges.map(e => {
        if (e.id === event.edge.id) {
          // Set hovered state (will be used in emitted event)
          edge = Base.setHovered(e, true)
          return edge
        }
        return e
      }),
      xynodes: parentFlow
        ? context.xynodes.map(n => {
          if (n.type === 'seq-subflow' && n.data.flowId === parentFlow.id) {
            return Base.setHovered(n, true)
          }
          return n
        })
        : context.xynodes,
    })
    enqueue.emit({
      type: 'edgeMouseEnter',
      edge,
      event: event.event,
    })
  })

export const onEdgeMouseLeave = () =>
  machine.enqueueActions(({ enqueue, context, event }) => {
    assertEvent(event, 'xyflow.edgeMouseLeave')
    let edge = event.edge
    let parentFlow = edge.type === 'seq-step' && edge.data.parentFlow
    enqueue.assign({
      xyedges: context.xyedges.map(e => {
        if (e.id === event.edge.id) {
          edge = Base.setHovered(e, false)
          return edge
        }
        return e
      }),
      xynodes: parentFlow
        ? context.xynodes.map(n => {
          if (n.type === 'seq-subflow' && n.data.flowId === parentFlow.id) {
            return Base.setHovered(n, false)
          }
          return n
        })
        : context.xynodes,
    })
    enqueue.emit({
      type: 'edgeMouseLeave',
      edge,
      event: event.event,
    })
  })

export const reraise = () => machine.raise(({ event }) => event, { delay: 50 })

export const startHotKeyActor = () =>
  machine.spawnChild('hotkey', { id: 'hotkey', systemId: 'hotkey', syncSnapshot: true })
export const stopHotKeyActor = () => machine.stopChild('hotkey')

/**
 * Auto-unfocus timer duration in milliseconds.
 * Set to 0 to disable auto-unfocus (focus remains until user clicks elsewhere).
 * Used for focusing nodes from search results.
 */
const AUTO_UNFOCUS_DELAY = 3000

export const startAutoUnfocusTimer = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    if (context.autoUnfocusTimer && AUTO_UNFOCUS_DELAY > 0) {
      enqueue.raise({ type: 'focus.autoUnfocus' }, { delay: AUTO_UNFOCUS_DELAY, id: 'autoUnfocusTimer' })
    }
  })

export const cancelAutoUnfocusTimer = () => machine.cancel('autoUnfocusTimer')

export const handleNavigate = () =>
  machine.enqueueActions(({ enqueue, context, event }) => {
    assertEvent(event, ['navigate.to', 'navigate.back', 'navigate.forward'])
    const {
      view,
      focusedNode,
      activeWalkthrough,
      dynamicViewVariant,
      viewport,
      viewportChangedManually,
      viewportBefore,
      navigationHistory,
    } = context
    let { currentIndex, history: _history } = navigationHistory

    let history = _history as Writable<typeof _history>
    if (currentIndex < _history.length) {
      const updatedEntry = produce(_history.at(currentIndex) ?? {} as typeof _history[number], draft => {
        draft.viewport = { ...viewport }
        draft.viewportChangedManually = viewportChangedManually
        draft.focusedNode = focusedNode
        if (view._type === 'dynamic') {
          draft.activeWalkthrough = activeWalkthrough?.stepId ?? null
          draft.dynamicViewVariant = dynamicViewVariant
        } else {
          draft.activeWalkthrough = null
          draft.dynamicViewVariant = null
        }
        if (viewportBefore) {
          draft.viewportBefore = structuredClone(viewportBefore)
        } else {
          delete draft.viewportBefore
        }
      })
      history = [..._history]
      history[currentIndex] = updatedEntry
    }

    switch (event.type) {
      case 'navigate.to': {
        enqueue.assign({
          navigationHistory: {
            currentIndex,
            history,
          },
          lastOnNavigate: {
            fromView: context.view.id,
            toView: event.viewId,
            fromNode: event.fromNode ?? null,
            focusOnElement: event.focusOnElement ?? null,
          },
        })
        enqueue(emitNavigateTo())
        break
      }
      case 'navigate.back': {
        invariant(currentIndex > 0, 'Cannot navigate back')
        const stepBack = history[currentIndex - 1]!
        enqueue.assign({
          navigationHistory: {
            currentIndex: currentIndex - 1,
            history,
          },
          lastOnNavigate: null,
        })
        enqueue(emitNavigateTo({ viewId: stepBack.viewId }))
        break
      }
      case 'navigate.forward': {
        invariant(currentIndex < history.length - 1, 'Cannot navigate forward')
        const stepForward = history[currentIndex + 1]!
        enqueue.assign({
          navigationHistory: {
            currentIndex: currentIndex + 1,
            history,
          },
          lastOnNavigate: null,
        })
        enqueue(emitNavigateTo({ viewId: stepForward.viewId }))
        break
      }
      default:
        nonexhaustive(event)
    }
  })

/**
 * Returns true if the editor has local layout edits (in progress or not yet synced),
 * so external view updates are stale and would revert them.
 */
export function hasUnsyncedLocalEdits(system: ActorSystem<any>): boolean {
  const editorContext = typedSystem(system).editorActorRef?.getSnapshot().context
  return !!editorContext && (editorContext.editing !== null || editorContext.unsynced)
}

/**
 * Bounds of the node on the canvas (positions of nested nodes are relative to their parents)
 */
function xynodeBounds(xynodes: ReadonlyArray<Types.Node>, nodeId: string): BBox | null {
  const node = xynodes.find(n => n.id === nodeId)
  if (!node) {
    return null
  }
  const { width, height } = getNodeDimensions(node)
  let x = 0
  let y = 0
  let current: Types.Node | undefined = node
  while (current) {
    x += current.position.x
    y += current.position.y
    const parentId: string | undefined = current.parentId
    current = parentId ? xynodes.find(n => n.id === parentId) : undefined
  }
  return { x, y, width, height }
}

type NodeInPlace = {
  nodeId: NodeId
  /** Its bounds on the canvas in the previous layout */
  bounds: BBox
  /** Whether the center was on the screen in the previous layout */
  onScreen: boolean
}

/**
 * Comparing layouts: the node to keep in place when the layout changes, one that both layouts have:
 * 1. the last selected node, or an end of the selected edge (one on the screen first, then the source)
 * 2. if the next layout has none of them: what is around on the screen, the nearest sibling or the closest ancestor
 */
function nodeToKeepInPlace(context: Context, nextView: DiagramView): NodeInPlace | null {
  const selectedNode = context.nodeSelectionOrder.at(-1)
  const selectedEdge = context.xyedges.find(e => e.selected)
  const selected = selectedNode
    ? [selectedNode]
    : selectedEdge
    ? [selectedEdge.source, selectedEdge.target]
    : []
  if (!hasAtLeast(selected, 1)) {
    return null
  }

  const { transform: [x, y, zoom], width, height } = context.xystore.getState()
  const nextIds = new Set<string>(nextView.nodes.map(n => n.id))
  const inBothLayouts = (nodeId: NodeId): NodeInPlace | null => {
    const bounds = nextIds.has(nodeId) ? xynodeBounds(context.xynodes, nodeId) : null
    if (!bounds) {
      return null
    }
    const center = BBox.center(bounds)
    const screenX = center.x * zoom + x
    const screenY = center.y * zoom + y
    return {
      nodeId,
      bounds,
      onScreen: screenX >= 0 && screenX <= width && screenY >= 0 && screenY <= height,
    }
  }

  const nodes = context.view.nodes
  const found = nodes.filter(n => selected.includes(n.id))
    .sort((a, b) => selected.indexOf(a.id) - selected.indexOf(b.id))
    .flatMap(n => inBothLayouts(n.id) ?? [])
  if (hasAtLeast(found, 1)) {
    return found.find(n => n.onScreen) ?? found[0]
  }

  const missing = nodes.find(n => n.id === selected[0])
  const missingBounds = missing && xynodeBounds(context.xynodes, missing.id)
  if (!missing || !missingBounds) {
    return null
  }
  const missingCenter = BBox.center(missingBounds)
  const distance = ({ bounds }: NodeInPlace) => distanceBetween(BBox.center(bounds), missingCenter)
  const [sibling] = nodes
    .filter(n => n.parent === missing.parent)
    .flatMap(n => inBothLayouts(n.id) ?? [])
    .filter(n => n.onScreen)
    .sort((a, b) => distance(a) - distance(b))
  if (sibling) {
    return sibling
  }
  let parentId = missing.parent
  while (parentId) {
    const ancestor = inBothLayouts(parentId)
    if (ancestor) {
      return ancestor.onScreen ? ancestor : null
    }
    parentId = nodes.find(n => n.id === parentId)?.parent ?? null
  }
  return null
}

/**
 * Comparing layouts: moves the viewport, so the node stays where it was on the screen before the layout changed,
 * at the same zoom.
 *
 * The selected node is fitted in the canvas instead (as when it is picked in the list of drifts), if:
 * - the viewport was fitted to it, its size may differ in the next layout
 * - it no longer fits in the canvas at the same zoom
 * - it was off the screen (the layout is switched while the viewport is on its way to the node)
 *
 * Keeps the node selected: a leaf that became a compound is another xyflow node, it lost its selection.
 *
 * @param params.wasSelected - whether the node was selected in the previous layout
 */
const keepNodeInPlace = ({ nodeId, bounds: before, onScreen, wasSelected }: NodeInPlace & { wasSelected: boolean }) =>
  machine.enqueueActions(({ context, enqueue }) => {
    const after = xynodeBounds(context.xynodes, nodeId)
    if (!after) {
      return
    }
    const { transform: [x, y, zoom], width, height } = context.xystore.getState()
    const wasFitted = () => {
      const fitted = viewportToFitBounds(context, before)
      return Math.abs(fitted.x - x) <= 1 && Math.abs(fitted.y - y) <= 1 && Math.abs(fitted.zoom - zoom) < 0.001
    }
    const isTooBig = (bounds: BBox) => bounds.width * zoom > width || bounds.height * zoom > height
    const outgrewCanvas = isTooBig(after) && !isTooBig(before)

    enqueue(cancelFitDiagram())
    if (wasSelected && (!onScreen || outgrewCanvas || wasFitted())) {
      enqueue(setViewport({ viewport: viewportToFitBounds(context, after), duration: 0 }))
    } else {
      const from = BBox.center(before)
      const to = BBox.center(after)
      enqueue(setViewport({
        viewport: {
          x: (onScreen ? from.x * zoom + x : width / 2) - to.x * zoom,
          y: (onScreen ? from.y * zoom + y : height / 2) - to.y * zoom,
          zoom,
        },
        duration: 0,
      }))
    }
    if (wasSelected && !context.nodeSelectionOrder.includes(nodeId)) {
      enqueue.assign({
        xynodes: context.xynodes.map(n => n.id === nodeId ? { ...n, selected: true } : n),
        nodeSelectionOrder: [...context.nodeSelectionOrder, nodeId],
      })
    }
  })

/**
 * Updates the current view in place.
 *
 * @param params.restoreLayoutViewport - when layout type changes (comparing layouts),
 * keep the selected node (an end of the selected edge, or what is around it) in place, if the next layout has it,
 * else restore the viewport remembered for the next layout type, or recenter
 */
export const updateView = (params?: { restoreLayoutViewport?: boolean }) =>
  machine.enqueueActions(
    ({ enqueue, event, context, system }) => {
      if (event.type !== 'update.view') {
        console.warn(`Ignoring unexpected event type: ${event.type} in action 'update.view'`)
        return
      }
      const nextView = event.view
      const isAnotherView = nextView.id !== context.view.id

      if (isAnotherView) {
        console.warn('updateView called for another view - ignoring', { event })
        return
      }

      // Ignore stale external updates, editor will sync local edits and receive the up-to-date view
      if (event.source !== 'editor' && hasUnsyncedLocalEdits(system)) {
        if (import.meta.env.DEV) {
          console.log('updateView: ignoring external update, local edits are not synced yet')
        }
        enqueue(sendSynced())
        return
      }

      enqueue(assignXYDataFromView())

      if (event.source === 'editor') {
        return
      }

      enqueue(sendSynced())

      const restoreLayoutViewport = params?.restoreLayoutViewport === true
      if (restoreLayoutViewport && context.view._layout !== nextView._layout) {
        const keep = nodeToKeepInPlace(context, nextView)
        if (keep) {
          enqueue(keepNodeInPlace({ ...keep, wasSelected: context.nodeSelectionOrder.includes(keep.nodeId) }))
          return
        }
        if (nextView._layout === 'auto' && context.viewportOnAutoLayout) {
          enqueue(
            setViewport({
              viewport: context.viewportOnAutoLayout,
              duration: 0,
            }),
          )
          return
        }
        // If switching to manual layout, restore previous manual layout viewport
        if (nextView._layout === 'manual' && context.viewportOnManualLayout) {
          enqueue(
            setViewport({
              viewport: context.viewportOnManualLayout,
              duration: 0,
            }),
          )
          return
        }
      }

      // The same area (another mode of a compare view, a change of a style) has nothing to fit anew:
      // the diagram may be brought to a node, and stays there
      const isSameArea = context.view._layout === nextView._layout
        && isDeepEqual(context.view.bounds, nextView.bounds)

      let recenter = !isSameArea
        && !context.viewportChangedManually && !context.focusedNode && !context.activeWalkthrough

      // Check if comparing layouts is enabled and layout changed
      recenter = recenter || (
        restoreLayoutViewport &&
        !!nextView._layout &&
        context.view._layout !== nextView._layout
      )

      if (nextView._type === 'dynamic' && context.view._type === 'dynamic') {
        // If the dynamic view variant changed, recenter
        if (nextView.variant === context.view.variant && nextView.variant !== context.dynamicViewVariant) {
          const nextCenter = BBox.center(viewBounds(context, nextView))
          enqueue(setViewportCenter(nextCenter))
        }
      }

      if (recenter) {
        // Recenter the diagram to fit all elements
        enqueue(cancelFitDiagram())
        enqueue(raiseFitDiagram())
      }
    },
  )

/**
 * Ensures all child actors are started/stopped as needed
 */
export const ensureAllActors = () =>
  machine.enqueueActions(({ enqueue }) => {
    enqueue(ensureEditorActor())
    enqueue(ensureOverlaysActor())
    enqueue(ensureSearchActor())
    enqueue(ensureNavigationPanelActor())
  })

export const collapseOrExpandSequenceFlow = () =>
  machine.enqueueActions(({ enqueue, event, context, check }) => {
    assertEvent(event, ['sequence.flow.*'])
    invariant(isDynamicView(context.view))
    const flowId = event.flowId
    const flow = dynamicViewFlow(context.view)
    const subflow = flow.isSubflow(flowId) ? flow.lookup(flowId) : null
    if (!subflow) {
      return
    }

    let targets: StepPath[]
    let isCollapsed: boolean
    if (flow.guards.isAltOrTry(subflow)) {
      targets = flow.subflows(subflow).map(s => s.id)
      isCollapsed = targets.some(id => context.collapsedSequenceFlows[id])
    } else {
      targets = [flowId]
      isCollapsed = context.collapsedSequenceFlows[flowId] ?? false
    }

    // No state change needed - already in the desired state
    if (
      (isCollapsed && event.type === 'sequence.flow.collapse') ||
      (!isCollapsed && event.type === 'sequence.flow.expand')
    ) {
      return
    }

    enqueue.assign({
      collapsedSequenceFlows: {
        ...context.collapsedSequenceFlows,
        // We only need to toggle
        ...mapToObj(targets, id => [id, !isCollapsed]),
      },
    })

    if (check('is dynamic view in sequence variant')) {
      enqueue(assignXYDataFromView(context.view))

      if (!context.viewportChangedManually) {
        enqueue(raiseFitDiagram())
      }
    }
  })
