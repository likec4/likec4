import { assign } from 'xstate/actions'
import { assignXYDataFromView, emitInitialized, updateProjectId } from './machine.actions'
import { fitDiagram } from './machine.actions.layout'
import { machine, notInitialized } from './machine.setup'

/**
 * To be in `initializing` state, the diagram must wait for two events:
 * - `canvas.attach` - indicates that the canvas (`xyflow` instance) is ready
 * - `update.view` - provides the initial diagram data (nodes and edges)
 *
 * Once both events have been received, the diagram transitions to `isReady` state.
 */
export const initializing = machine.createStateConfig({
  on: {
    'canvas.attach': {
      actions: assign(({ context, event }) => ({
        initialized: {
          ...context.initialized,
          xyflow: true,
        },
        canvasAttached: true,
        xystore: event.xystore,
        xyflow: event.instance,
      })),
      target: 'isReady',
    },
    // The canvas went away before the diagram was ready: wait for the next one
    'canvas.detach': {
      actions: assign(({ context }) => ({
        initialized: {
          ...context.initialized,
          xyflow: false,
        },
        canvasAttached: false,
        xystore: notInitialized,
        xyflow: notInitialized,
      })),
    },
    'update.view': {
      actions: [
        assignXYDataFromView(),
        updateProjectId(),
        assign(({ context }) => ({
          initialized: {
            ...context.initialized,
            xydata: true,
          },
        })),
      ],
      target: 'isReady',
    },
  },
})

/**
 * State that checks whether the diagram is ready to be used.
 * Transitions to `ready` state if both `xyflow` and `xydata` are initialized,
 * otherwise goes back to `initializing` state.`
 */
export const isReady = machine.createStateConfig({
  always: [{
    guard: 'isReady',
    actions: machine.enqueueActions(({ context, enqueue }) => {
      enqueue(fitDiagram({
        duration: 0,
        zoom: context.initialZoom ?? (context.fitView ? undefined : 1),
      }))
      enqueue(assign(({ context }) => ({
        navigationHistory: {
          currentIndex: 0,
          history: [{
            viewId: context.view.id,
            viewport: { ...context.xyflow.getViewport() },
            viewportChangedManually: false,
          }],
        },
      })))
      enqueue(emitInitialized())
    }),
    target: 'ready',
  }, {
    target: 'initializing',
  }],
})
