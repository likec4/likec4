import type * as t from '@likec4/core/types'
import type { DiagramContext } from '../../likec4diagram/state/types'
import type { Types } from '../../likec4diagram/types'
import type { Snapshot, SyncOp } from './types'
import { filter, isNot, omit } from 'remeda'
import { type ActorSystem, assertEvent } from 'xstate'
import { createViewChange } from '../../likec4diagram/state/createViewChange'
import { typedSystem } from '../../likec4diagram/state/utils'
import { machine } from './setup'
import { isViewChange } from './types'

/**
 * Actually this is DiagramActorRef
 * But we can't use it here due to circular type inference
 */
const getDiagramContext = function(system: ActorSystem<any>): DiagramContext {
  return system.get('diagram')!.getSnapshot().context
}
export function makeSnapshot(system: ActorSystem<any>): Snapshot {
  const parentContext = getDiagramContext(system)
  return {
    xynodes: parentContext.xynodes.map(({ measured, data, ...n }) => (({
      ...omit(n, ['selected', 'dragging', 'resizing']),
      data: omit(data, ['dimmed', 'hovered']),
      measured,
      initialWidth: measured?.width ?? n.width ?? n.initialWidth,
      initialHeight: measured?.height ?? n.height ?? n.initialHeight,
    }) as Types.Node)),
    xyedges: parentContext.xyedges.map(({ data, ...e }) => (({
      ...omit(e, ['selected']),
      data: omit(data, ['active', 'dimmed', 'hovered']),
    }) as Types.Edge)),
    change: createViewChange(parentContext),
    view: parentContext.view,
  }
}

type AutoLayout = t.ViewChange.ChangeAutoLayout['layout']
type LayoutChanges = t.ViewChange.ResetManualLayout | t.ViewChange.SaveViewSnapshot
export const isLayoutChange = (
  change: t.ViewChange,
): change is LayoutChanges => change.op === 'reset-manual-layout' || change.op === 'save-view-snapshot'

export const isLayoutChangeOp = <T extends SyncOp>(
  op: T,
): op is Extract<T, string | LayoutChanges> =>
  op === 'apply-latest-to-manual' || op === 'apply-semantic-layout' || op === 'sync-snapshot' || isLayoutChange(op)

export const withoutSnapshotChanges = filter<t.ViewChange[], Exclude<t.ViewChange, LayoutChanges>>(
  isNot(isLayoutChange),
)

export const scheduleSync = (delay = 50) => {
  return machine.raise({
    type: 'change.sync-snapshot',
  }, delay ? { delay, id: 'sync-snapshot' } : undefined)
}
export const cancelSync = () => {
  return machine.cancel('sync-snapshot')
}

/**
 * Save the state before editing starts
 */
export const saveBeforeEditing = () =>
  machine.assign(({ system, event }) => {
    assertEvent(event, 'edit.move.start')
    if (import.meta.env.DEV) {
      console.log('saveBeforeEditing', event)
    }
    return {
      editing: {
        subject: event.subject,
        before: makeSnapshot(system),
      },
    }
  })

/**
 * When editing finishes, push the "beforeEditing" state to the history stack
 */
export const pushHistory = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const editing = context.editing
    if (import.meta.env.DEV) {
      console.log('pushHistory', editing)
    }
    if (editing) {
      enqueue.assign({
        editing: null,
        history: {
          head: editing.before,
          tail: context.history,
        },
        redo: null,
        unsynced: true,
        unsyncedRevision: context.unsyncedRevision + 1,
      })
      enqueue(scheduleSync())
    }
  })

export const reschedule = (delay = 300) =>
  machine.raise(({ event }) => {
    if (import.meta.env.DEV) {
      console.log('reschedule', event)
    }
    return { ...event }
  }, { delay })

export const undo = () =>
  machine.enqueueActions(({ context, system, enqueue }) => {
    const { history, redo } = context
    if (!history) {
      return
    }

    const last = history.head

    enqueue.assign({
      history: history.tail,
      redo: {
        head: makeSnapshot(system),
        tail: redo,
      },
      unsynced: true,
      unsyncedRevision: context.unsyncedRevision + 1,
    })
    enqueue(cancelSync())
    enqueue(scheduleSync(100))
    enqueue.sendTo(typedSystem.diagramActor, {
      type: 'update.view',
      view: last.view,
      xyedges: last.xyedges,
      xynodes: last.xynodes,
      source: 'editor',
    })
  })

export const redo = () =>
  machine.enqueueActions(({ context, system, enqueue }) => {
    const { history, redo } = context
    if (!redo) {
      return
    }

    const last = redo.head

    enqueue.assign({
      history: {
        head: makeSnapshot(system),
        tail: history,
      },
      redo: redo.tail,
      unsynced: true,
      unsyncedRevision: context.unsyncedRevision + 1,
    })
    enqueue(cancelSync())
    enqueue.sendTo(typedSystem.diagramActor, {
      type: 'update.view',
      view: last.view,
      xyedges: last.xyedges,
      xynodes: last.xynodes,
      source: 'editor',
    })
    enqueue(scheduleSync(100))
  })

export const deleteNodesAndEdges = () =>
  machine.enqueueActions(({ context, system, event, enqueue }) => {
    assertEvent(event, 'delete.nodes-edges')
    if (import.meta.env.DEV) {
      console.log('deleteNodesAndEdges', { history: context.history, event })
    }
    // xyflow already cascades deletion to child nodes, so event.nodeIds is complete
    const deletedNodeIds = new Set(event.nodeIds)
    const willNotBeDeletedNode = (node: t.NodeId | t.DiagramNode) =>
      !deletedNodeIds.has(typeof node === 'string' ? node : node.id)
    const snapshot = makeSnapshot(system)

    // Explicitly deleted edges, plus any edge incident to a deleted node
    const deletedEdgeIds = new Set(event.edgeIds)
    for (const edge of snapshot.view.edges) {
      if (deletedNodeIds.has(edge.source) || deletedNodeIds.has(edge.target)) {
        deletedEdgeIds.add(edge.id)
      }
    }
    const willNotBeDeletedEdge = (edge: t.EdgeId | t.DiagramEdge) =>
      !deletedEdgeIds.has(typeof edge === 'string' ? edge : edge.id)

    enqueue.assign({
      history: {
        head: snapshot,
        tail: context.history,
      },
      redo: null,
      unsynced: true,
      unsyncedRevision: context.unsyncedRevision + 1,
    })

    const cleanupNode = <N extends t.DiagramNode>(node: N): N => {
      if (
        node.children.every(willNotBeDeletedNode)
        && node.inEdges.every(willNotBeDeletedEdge)
        && node.outEdges.every(willNotBeDeletedEdge)
      ) {
        return node
      }
      return {
        ...node,
        children: node.children.filter(willNotBeDeletedNode),
        inEdges: node.inEdges.filter(willNotBeDeletedEdge),
        outEdges: node.outEdges.filter(willNotBeDeletedEdge),
      }
    }

    enqueue(cancelSync())
    enqueue.sendTo(typedSystem.diagramActor, {
      type: 'update.view',
      view: {
        ...snapshot.view,
        nodes: snapshot.view.nodes.filter(willNotBeDeletedNode).map(cleanupNode),
        edges: snapshot.view.edges.filter(willNotBeDeletedEdge),
      },
      source: 'editor',
    })
    enqueue(scheduleSync(100))
  })

/**
 * Applies `change` on top of the last queued auto layout, or of the one in the view if there is none.
 * Until the view is refreshed it has the old values, sending them back would revert the queued change.
 */
export function nextAutoLayout(
  viewLayout: AutoLayout,
  queuedLayout: AutoLayout | null | undefined,
  change: Partial<AutoLayout>,
): t.ViewChange.ChangeAutoLayout {
  return {
    op: 'change-autolayout',
    layout: {
      ...viewLayout,
      ...queuedLayout,
      ...change,
    },
  }
}

export const pushToSyncQueue = () =>
  machine.assign(({ context: { syncQueue }, event }) => {
    let nextOp: SyncOp
    switch (event.type) {
      case 'change.view':
        nextOp = event.change
        break
      case 'change.semantic-layout':
        nextOp = 'apply-semantic-layout'
        break
      case 'change.latest-to-manual':
        nextOp = 'apply-latest-to-manual'
        break
      case 'change.sync-snapshot':
        nextOp = 'sync-snapshot'
        break
      default:
        throw new Error(`Invalid event type: ${event.type}`)
    }

    const queuedAutoLayout = isViewChange(nextOp) && nextOp.op === 'change-autolayout' && {
      queuedAutoLayout: nextOp.layout,
    }

    if (syncQueue.length === 0) {
      if (import.meta.env.DEV) {
        console.log('syncQueue is empty, adding', { nextOp })
      }
      return {
        syncQueue: [nextOp],
        ...queuedAutoLayout,
      }
    }
    if (syncQueue.length === 1 && syncQueue[0] === nextOp) {
      if (import.meta.env.DEV) {
        console.log('syncQueue has only one item and it is the same, not changing', { nextOp })
      }
      return {}
    }

    const isNextLayoutChange = isLayoutChangeOp(nextOp)
    let pending = syncQueue.filter(existingOp => {
      if (existingOp === nextOp) {
        return false
      }
      if (isNextLayoutChange && isLayoutChangeOp(existingOp)) {
        // Keep the latest view change, drop the previous one
        return false
      }
      // Otherwise keep the operation
      return true
    })
    const newQueue = pending.length > 0 ? [...pending, nextOp] : [nextOp]
    if (import.meta.env.DEV) {
      console.log('new sync queue', { syncQueue, nextOp, newQueue })
    }
    return {
      syncQueue: newQueue,
      ...queuedAutoLayout,
    }
  })

export const clearQueue = () =>
  machine.assign({
    syncQueue: [],
    processing: null,
    processingRevision: null,
  })
