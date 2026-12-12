import type { NodeId } from '@likec4/core'
import { enqueueActions, raise } from 'xstate/actions'
import { and } from 'xstate/guards'
import {
  assignFocusedNode,
  assignLastClickedNode,
  assignViewportBefore,
  cancelAutoUnfocusTimer,
  cancelFitDiagram,
  emitNodeClick,
  emitPaneClick,
  fitFocusedBounds,
  focusOnNodesAndEdges,
  openNodeDetails,
  openSourceOfFocusedOrLastClickedNode,
  resetLastClickedNode,
  returnViewportBefore,
  startAutoUnfocusTimer,
  startHotKeyActor,
  stopHotKeyActor,
  undimEverything,
} from './machine.actions'
import { isCanvasDetach, machine, targetState, to } from './machine.setup'

/**
 * Focus mode: a node and its neighbours stand out, the rest is dimmed.
 *
 * The session (the viewport to return to, opening the source, the auto-unfocus timer) starts
 * in `starting` and ends on exit, unless the canvas detaches: then the focus survives in
 * `detached` and comes back to `active` through the history of `ready`. `active` holds what
 * needs the canvas or the document: the dimming, the fit, the hotkeys; its entry runs again on that return.
 */
export const focused = machine.createStateConfig({
  id: targetState.focused.slice(1),
  initial: 'starting',
  states: {
    starting: {
      entry: [
        cancelFitDiagram(),
        assignViewportBefore(),
        openSourceOfFocusedOrLastClickedNode(),
        startAutoUnfocusTimer(),
      ],
      always: 'active',
    },
    active: {
      entry: [
        // also after a return from `detached`: the nodes may have been rebuilt meanwhile
        focusOnNodesAndEdges(),
        fitFocusedBounds(),
        startHotKeyActor(),
      ],
      exit: [
        stopHotKeyActor(),
      ],
    },
  },
  exit: enqueueActions(({ event, enqueue }) => {
    if (isCanvasDetach(event)) {
      return
    }
    enqueue(undimEverything())
    enqueue(returnViewportBefore())
    enqueue(cancelAutoUnfocusTimer())
    enqueue.assign({
      focusedNode: null,
      autoUnfocusTimer: false,
    })
  }),
  on: {
    'compare.start': {
      guard: 'can compare layouts',
      ...to.comparing,
    },
    'focus.autoUnfocus': {
      ...to.idle,
    },
    'xyflow.nodeClick': [
      {
        guard: and([
          'enabled: ElementDetails',
          'click: focused node',
          'click: node has details',
        ]),
        actions: [
          assignLastClickedNode(),
          openNodeDetails(),
          emitNodeClick(),
        ],
      },
      {
        guard: 'click: focused node',
        actions: [
          assignLastClickedNode(),
          emitNodeClick(),
        ],
        ...to.idle,
      },
      {
        actions: [
          assignLastClickedNode(),
          raise(({ event }) => ({
            type: 'focus.node',
            nodeId: event.node.id as NodeId,
          })),
          emitNodeClick(),
        ],
      },
    ],
    'focus.node': {
      actions: [
        assignFocusedNode(),
        focusOnNodesAndEdges(),
        openSourceOfFocusedOrLastClickedNode(),
        fitFocusedBounds(),
      ],
    },
    'key.esc': {
      ...to.idle,
    },
    'xyflow.paneClick': {
      actions: [
        resetLastClickedNode(),
        emitPaneClick(),
      ],
      ...to.idle,
    },
    'notations.unhighlight': {
      actions: focusOnNodesAndEdges(),
    },
    'tag.unhighlight': {
      actions: focusOnNodesAndEdges(),
    },
  },
})
