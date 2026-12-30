import { assign, log } from 'xstate/actions'
import { assignXYDataFromView, restoreViewport, updateProjectId } from './machine.actions'
import { machine, targetState } from './machine.setup'

/**
 * No canvas: it unmounted (a hidden tab) while the actor lives on.
 *
 * Entered from `ready` on `canvas.detach`; `canvas.attach` returns to where `ready` was,
 * through its deep history, with the new canvas. States that hold a session (walkthrough, focus)
 * keep it across the trip: their teardown skips `canvas.detach` (see `isCanvasDetach`),
 * and their resources (highlight, hotkeys) come back with their entry. The viewport comes back
 * exactly as it was left, without animation (kept on detach).
 *
 * Model updates of the same view are taken in; another view waits for a canvas
 * (only the visible tab navigates).
 */
export const detached = machine.createStateConfig({
  id: targetState.detached.slice(1),
  on: {
    'canvas.attach': {
      target: targetState.readyHistory,
      actions: [
        assign(({ event }) => ({
          xyflow: event.instance,
          xystore: event.xystore,
        })),
        restoreViewport(),
      ],
    },
    'update.view': [
      {
        guard: 'is another view',
        actions: log('Detached diagram ignores an update of another view'),
      },
      {
        actions: [
          assignXYDataFromView(),
          updateProjectId(),
        ],
      },
    ],
  },
})
