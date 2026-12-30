import type { DiagramEvents } from '../../likec4diagram/state/types'
import { invariant } from '@likec4/core'
import { findLast } from 'remeda'
import { assign, enqueueActions, log, sendTo } from 'xstate'
import { typedSystem } from '../../likec4diagram/state/utils'
import {
  cancelSync,
  clearQueue,
  deleteNodesAndEdges,
  makeSnapshot,
  pushToSyncQueue,
  redo,
  scheduleSync,
  undo,
} from './actions'
import { machine } from './setup'
import { isViewChange } from './types'

const to = {
  idle: { target: '#queue-idle' },
  pending: { target: '#queue-pending' },
  suspended: { target: '#queue-suspended' },
  process: { target: '#queue-process' },
} as const

const idOf = (t: { target: string }) => ({ id: t.target.substring(1) })

/**
 * Idle state, no pending operations
 */
const idle = machine.createStateConfig({
  ...idOf(to.idle),
  entry: assign({ queuedAutoLayout: null }),
  always: {
    guard: 'has pending',
    ...to.pending,
  },
  on: {
    'delete.nodes-edges': {
      actions: deleteNodesAndEdges(),
    },
    'change.sync-snapshot': {
      actions: pushToSyncQueue(),
      ...to.pending,
    },
    'change.*': {
      actions: pushToSyncQueue(),
      ...to.process,
    },
    'undo': {
      actions: undo(),
    },
    'redo': {
      actions: redo(),
    },
    'cancel': {
      actions: cancelSync(),
    },
    'view.synched': {},
  },
})

/**
 * Has pending operations
 */
const pending = machine.createStateConfig({
  ...idOf(to.pending),
  on: {
    // Debounce queue events
    'change.sync-snapshot': {
      reenter: true,
      actions: pushToSyncQueue(),
      ...to.pending,
    },
    // All other changes route to process
    'change.*': {
      actions: pushToSyncQueue(),
      ...to.process,
    },
    'delete.nodes-edges': {
      actions: deleteNodesAndEdges(),
      reenter: true,
      ...to.pending,
    },
    // When editing starts, we suspend the queue
    'edit.move.start': {
      ...to.suspended,
    },
    'undo': {
      reenter: true,
      actions: undo(),
      ...to.pending,
    },
    'redo': {
      reenter: true,
      actions: redo(),
      ...to.pending,
    },
    'cancel': {
      actions: clearQueue(),
      ...to.idle,
    },
    'view.synched': {
      actions: log('in pending got view.synched'),
    },
  },
  after: {
    'wait-after-edit': [
      {
        guard: 'has pending',
        ...to.process,
      },
      to.idle,
    ],
  },
})

/**
 * When editing starts, we suspend the queue
 */
const suspended = machine.createStateConfig({
  ...idOf(to.suspended),
  on: {
    // idle redirects to pending if any
    'edit.*': to.idle,
    'cancel': {
      actions: [
        clearQueue(),
        cancelSync(),
      ],
      ...to.idle,
    },
  },
})

const failed = machine.createStateConfig({
  ...idOf({ target: '#queue-failed' }),
  on: {
    'change.sync-snapshot': {
      actions: pushToSyncQueue(),
      ...to.pending,
    },
    'change.*': {
      actions: pushToSyncQueue(),
      ...to.process,
    },
    'delete.nodes-edges': {
      actions: deleteNodesAndEdges(),
    },
    'edit.move.start': {
      ...to.suspended,
    },
    'undo': {
      actions: undo(),
    },
    'redo': {
      actions: redo(),
    },
    'cancel': {
      actions: [
        clearQueue(),
        cancelSync(),
      ],
      ...to.idle,
    },
  },
})

const peekFromQueue = () =>
  machine.assign(({ system, context }) => {
    const { syncQueue } = context
    let [head, ...tail] = syncQueue
    if (head === 'sync-snapshot') {
      return {
        processing: makeSnapshot(system).change,
        syncQueue: tail,
        processingRevision: context.unsyncedRevision,
      }
    }
    return {
      processing: head ?? null,
      syncQueue: tail,
      processingRevision: null,
    }
  })

const clearProcessing = () => ({
  processing: null,
})

/**
 * Processing pending operation
 */
const process = machine.createStateConfig({
  ...idOf(to.process),
  initial: 'peekFromQueue',
  tags: ['busy'],
  states: {
    peekFromQueue: {
      entry: peekFromQueue(),
      // Decide what to do next
      always: [
        {
          guard: ({ context: { processing } }) => processing === 'apply-latest-to-manual',
          target: 'applyLatestToManual',
        },
        {
          guard: ({ context: { processing } }) => processing === 'apply-semantic-layout',
          target: 'applySemanticLayout',
        },
        {
          guard: ({ context: { processing } }) => isViewChange(processing),
          target: 'executeChanges',
        },
        {
          guard: 'has pending',
          reenter: true,
          ...to.process,
        },
        {
          actions: clearQueue(),
          ...to.idle,
        },
      ],
    },
    /**
     * Syncing state, some edits are not yet synced
     */
    applyLatestToManual: machine.createStateConfig({
      initial: 'call',
      tags: ['locked'],
      // The queue is cleared when the layout is applied, so don't accept changes that would be discarded
      on: {
        'change.view': {
          actions: log('ignore change.view while applying latest to manual'),
        },
      },
      // The diagram shows the manual layout: its state is what the latest is applied to.
      // While it shows the latest (comparing layouts) it has no manual layout to give:
      // the call goes without one, and the host takes the manual layout as it is saved
      entry: assign(({ system }) => {
        const snapshot = makeSnapshot(system)
        return {
          processing: snapshot.view._layout === 'auto' ? 'apply-latest-to-manual' as const : snapshot.change,
          processingRevision: null,
        }
      }),
      states: {
        // Fetch latest and manual layouts
        // Apply changes, send update to diagram
        call: {
          invoke: {
            src: 'applyLatest',
            input: ({ context }) => {
              const current = context.processing
              invariant(
                current === 'apply-latest-to-manual' || (isViewChange(current) && current.op === 'save-view-snapshot'),
              )
              return ({
                current: isViewChange(current) && current.op === 'save-view-snapshot' ? current.layout : undefined,
                viewId: context.viewId,
              })
            },
            onDone: {
              actions: sendTo(
                typedSystem.diagramActor,
                ({ event }) => ({
                  type: 'update.view',
                  source: 'editor',
                  view: event.output.updated,
                } satisfies DiagramEvents),
                { delay: 20 },
              ),
              target: 'wait',
            },
            onError: {
              actions: assign(({ event }) => {
                console.error('applyLatestToManual onError', { error: event.error })
                return {
                  processing: null,
                  syncQueue: [],
                  processingRevision: null,
                }
              }),
              ...to.idle,
            },
          },
        },
        // Now we wait 500ms, take new snapshot and send sync
        wait: {
          on: {
            // Ignore all events during window to prevent
            // race conditions between view updates and sync operations
            '*': {
              actions: log(({ event }) => `wait: ignoring event ${event.type}`),
            },
          },
          after: {
            '500ms': {
              actions: [
                clearQueue(),
                assign({ redo: null }),
                scheduleSync(),
              ],
              ...to.idle,
            },
          },
        },
      },
    }),
    /**
     * User requested semantic layout, we will call the AI
     */
    applySemanticLayout: machine.createStateConfig({
      tags: ['ai-semantic-layout', 'locked'],
      // Layout is replaced as a whole, local edits are not allowed meanwhile
      on: {
        'delete.nodes-edges': {
          actions: log('ignore delete.nodes-edges during semantic layout'),
        },
        'undo': {
          actions: log('ignore undo during semantic layout'),
        },
        'redo': {
          actions: log('ignore redo during semantic layout'),
        },
      },
      invoke: {
        src: 'applySemanticLayout',
        input: ({ context }) => ({
          viewId: context.viewId,
        }),
        onDone: {
          target: 'decideNext',
        },
        onError: {
          actions: ({ event }) => {
            console.error('applySemanticLayout onError', { error: event.error })
          },
          target: 'failure',
        },
      },
    }),
    /**
     * Calls `executeChange` to save the snapshot
     */
    executeChanges: machine.createStateConfig({
      invoke: {
        src: 'executeChange',
        input: ({ context: { processing, syncQueue, viewId } }) => {
          // processing must be defined
          invariant(processing && isViewChange(processing))
          return ({
            changes: [
              processing,
              ...syncQueue.filter(isViewChange),
            ],
            viewId,
          })
        },
        onDone: {
          actions: enqueueActions(({ context, event, enqueue }) => {
            if (import.meta.env.DEV) {
              console.log('executeChanges onDone', { event })
            }
            const requested = event.output.requested
            enqueue.assign({
              processing: null,
              processingRevision: null,
              syncQueue: context.syncQueue.filter(change => !isViewChange(change) || !requested.includes(change)),
            })

            const lastSyncSnapshot = findLast(
              event.output.applied,
              c => c.op === 'save-view-snapshot',
            )
            if (lastSyncSnapshot) {
              if (context.unsyncedRevision === context.processingRevision) {
                enqueue.assign({ unsynced: false })
              }
              enqueue.sendTo(
                typedSystem.diagramActor,
                {
                  type: 'update.view-bounds',
                  bounds: lastSyncSnapshot.layout.bounds,
                },
              )
            }
            if (!event.output.waitForViewSync) {
              enqueue.raise({ type: 'view.synched' })
            }
          }),
          target: 'waitViewSynced',
        },
        onError: {
          actions: assign(({ context, event }) => {
            console.error('executeChanges onError', { error: event.error })
            const failedSnapshot = isViewChange(context.processing) && context.processing.op === 'save-view-snapshot'
            let retryQueue = context.syncQueue
            if (failedSnapshot && !retryQueue.includes('sync-snapshot')) {
              retryQueue = ['sync-snapshot', ...retryQueue]
            } else if (!failedSnapshot && context.processing) {
              retryQueue = [context.processing, ...retryQueue]
            }
            return {
              processing: null,
              processingRevision: null,
              syncQueue: retryQueue,
            }
          }),
          target: '#queue-failed',
        },
      },
    }),

    // This state blocks further changes until the view is fully synced
    waitViewSynced: {
      on: {
        'view.synched': {
          target: 'decideNext',
        },
      },
      after: {
        // Fallback: if view.synched doesn't come, proceed after 2 second
        2000: 'decideNext',
      },
    },

    decideNext: {
      entry: assign(clearProcessing),
      always: [
        // If there are pending operations, enter the process state
        {
          guard: 'has pending',
          reenter: true,
          ...to.process,
        },
        // Otherwise, stay idle
        to.idle,
      ],
    },

    failure: {
      always: {
        actions: clearQueue(),
        ...to.idle,
      },
    },
  },
  on: {
    // Edits made while processing are queued and synced once current operation completes
    'change.sync-snapshot': {
      actions: pushToSyncQueue(),
    },
    'change.view': {
      actions: pushToSyncQueue(),
    },
    // These apply locally and schedule a sync snapshot, which is queued by the handler above
    'delete.nodes-edges': {
      actions: deleteNodesAndEdges(),
    },
    'undo': {
      actions: undo(),
    },
    'redo': {
      actions: redo(),
    },
    // 'change.*': {
    //   actions: log(({ event }) => `ignore ${event.type} in process state`),
    // },
    // 'undo': {
    //   actions: log('ignore undo in process state'),
    // },
    // 'view.synched': {
    //   actions: log('im in process and got view.synched'),
    // },
  },
})

export const syncQueue = machine.createStateConfig({
  initial: 'idle',
  states: {
    idle,
    pending,
    suspended,
    failed,
    process,
  },
  on: {},
})
