import { assign } from 'xstate/actions'
import { assignXYDataFromView, emitInitialized, updateProjectId } from './machine.actions'
import { fitDiagram } from './machine.actions.layout'
import { machine } from './machine.setup'

/**
 * To be in `initializing` state, the diagram must wait for two events:
 * - `xyflow.init` - indicates that the `xyflow` instance is ready
 * - `update.view` - provides the initial diagram data (nodes and edges)
 *
 * Once both events have been received, the diagram transitions to `isReady` state.
 */
export const initializing = machine.createStateConfig({
  on: {
    'xyflow.init': {
      actions: assign(({ context, event }) => ({
        initialized: {
          ...context.initialized,
          xyflow: true,
        },
        xystore: event.xystore,
        xyflow: event.instance,
      })),
      target: 'isReady',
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
            viewport: { ...context.xyflow!.getViewport() },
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
