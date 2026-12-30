import { invariant } from '@likec4/core/utils'
import { shallowEqual } from 'fast-equals'
import { assign, raise, spawnChild, stopChild } from 'xstate/actions'
import { and } from 'xstate/guards'
import {
  assignLastClickedNode,
  assignToggledFeatures,
  cancelEditing,
  cancelFitDiagram,
  centerOnNodeOrEdge,
  closeAllOverlays,
  closeSearch,
  collapseOrExpandSequenceFlow,
  emitEdgeClick,
  emitNodeClick,
  emitOpenSource,
  emitOpenSourceOfView,
  emitPaneClick,
  emitPaneDblClick,
  ensureAllActors,
  ensureEditorActor,
  ensureOverlaysActor,
  ensureSearchActor,
  fitDiagram,
  handleNavigate,
  highlightNodeOrEdge,
  layoutAlign,
  layoutDistribute,
  layoutResize,
  notationsHighlight,
  onEdgeDoubleClickResetControlPoints,
  onEdgeMouseEnter,
  onEdgeMouseLeave,
  onNodeMouseEnter,
  onNodeMouseLeave,
  openOverlay,
  openSearch,
  persistToggledFeatures,
  raiseFitDiagram,
  rememberViewport,
  resetEdgesControlPoints,
  resetLastClickedNode,
  selectedNodesWithoutDescendants,
  selectNodesAndEdges,
  setViewport,
  startEditing,
  stopEditing,
  tagHighlight,
  triggerChange,
  undimEverything,
  updateFeatures,
  updateView,
} from './machine.actions'
import { machine, targetState, to } from './machine.setup'
import { comparing } from './machine.state.ready.comparing'
import { focused } from './machine.state.ready.focused'
import { idle } from './machine.state.ready.idle'
import { printing } from './machine.state.ready.printing'
import { walkthrough } from './machine.state.ready.walkthrough'
import { typedSystem } from './utils'

// Main ready state with all its substates and transitions
export const ready = machine.createStateConfig({
  initial: 'idle',
  entry: [
    ({ context }) => {
      invariant(context.xyflow && context.xystore, 'Diagram entered ready before canvas.attach')
    },
    spawnChild('mediaPrint', { id: 'mediaPrint' }),
    ensureAllActors(),
  ],
  exit: [
    cancelFitDiagram(),
    closeAllOverlays(),
    stopChild('mediaPrint'),
    stopChild(typedSystem.overlaysActor),
    stopChild(typedSystem.editorActor),
    // WE don't stop navigation actor - otherwise
    // UI will be re-rendered and panel will be closed
    // stopChild(typedSystem.navigationActor),

    // We don't stop search actor - otherwise state will be lost
    closeSearch(),
  ],
  states: {
    idle,
    focused,
    walkthrough,
    printing,
    comparing,
    // where `canvas.attach` returns from `detached`
    history: {
      id: targetState.readyHistory.slice(1),
      type: 'history',
      history: 'deep',
    },
  },
  on: {
    /**
     * The canvas unmounted (a hidden tab), the actor lives on: wait in `detached`.
     * Leaving `ready` releases what needs the canvas or the document (hotkeys, print listener,
     * overlays, editor sync); sessions (walkthrough, focus) keep their state, see `isCanvasDetach`.
     */
    'canvas.detach': {
      ...to.detached,
      actions: rememberViewport(),
    },
    // Attached already (the canvas mounted again before its detach got here): take the new one
    'canvas.attach': {
      actions: assign(({ event }) => ({
        xyflow: event.instance,
        xystore: event.xystore,
      })),
    },
    'layout.align': {
      guard: and([
        'not readonly',
        ({ context }) => selectedNodesWithoutDescendants(context.xystore).length >= 2,
      ]),
      actions: [
        startEditing('node'),
        layoutAlign(),
        stopEditing(true),
      ],
    },
    'layout.distribute': {
      guard: and([
        'not readonly',
        ({ context }) => selectedNodesWithoutDescendants(context.xystore).length >= 3,
      ]),
      actions: [
        startEditing('node'),
        layoutDistribute(),
        stopEditing(true),
      ],
    },
    'layout.resize': {
      guard: and([
        'not readonly',
        ({ context }) => selectedNodesWithoutDescendants(context.xystore).length >= 2,
      ]),
      actions: [
        startEditing('node'),
        layoutResize(),
        stopEditing(true),
      ],
    },
    'layout.resetEdgeControlPoints': {
      guard: 'not readonly',
      actions: [
        startEditing('edge'),
        resetEdgesControlPoints(),
        stopEditing(true),
      ],
    },
    'layout.resetManualLayout': {
      guard: 'enabled: Editor',
      actions: [
        cancelEditing(),
        assign({
          viewportChangedManually: false,
        }),
        triggerChange({
          op: 'reset-manual-layout',
        }),
      ],
    },
    'media.print.on': {
      ...to.printing,
    },
    'navigate.*': {
      actions: handleNavigate(),
    },
    'notations.highlight': {
      actions: notationsHighlight(),
    },
    'notations.unhighlight': {
      actions: undimEverything(),
    },
    'highlight.*': {
      actions: highlightNodeOrEdge(),
    },
    'unhighlight.all': {
      actions: undimEverything(),
    },
    'open.nodeDetails': {
      actions: openOverlay(),
    },
    'open.relationshipDetails': {
      actions: openOverlay(),
    },
    'open.relationshipsBrowser': {
      actions: openOverlay(),
    },
    'open.search': {
      actions: openSearch(),
    },
    'open.source': {
      actions: emitOpenSource(),
    },
    'tag.highlight': {
      actions: tagHighlight(),
    },
    'tag.unhighlight': {
      actions: undimEverything(),
    },
    'toggle.feature': {
      actions: [
        assignToggledFeatures(),
        persistToggledFeatures(),
      ],
    },
    'update.features': {
      actions: [
        updateFeatures(),
        ensureOverlaysActor(),
        ensureSearchActor(),
        ensureEditorActor(),
        persistToggledFeatures(),
      ],
    },
    'update.view': [
      // Redirect to navigating state if received another view
      {
        guard: 'is another view',
        ...to.navigating,
      },
      // Otherwise, just update the view in place
      {
        actions: updateView(),
      },
    ],
    'walkthrough.start': {
      guard: 'is dynamic view',
      ...to.walkthrough,
    },
    'sequence.flow.*': {
      guard: 'is dynamic view',
      actions: [
        collapseOrExpandSequenceFlow(),
        resetLastClickedNode(),
      ],
    },
    'xyflow.edgeClick': {
      actions: [
        resetLastClickedNode(),
        emitEdgeClick(),
      ],
    },
    'xyflow.edgeDoubleClick': [
      // While editing (comparing with the manual layout as well): reset the control points, if any
      {
        guard: and([
          'not readonly',
          ({ event }) => !!event.edge.data.controlPoints && event.edge.data.controlPoints.length > 0,
        ]),
        actions: [
          startEditing('edge'),
          onEdgeDoubleClickResetControlPoints(),
          stopEditing(true),
        ],
      },
      {
        guard: and([
          'enabled: Readonly',
          'enabled: RelationshipDetails',
        ]),
        actions: [
          raise(({ event }) => ({
            type: 'open.relationshipDetails',
            params: {
              edgeId: event.edge.data.id,
            },
          })),
        ],
      },
    ],
    'xyflow.edgeMouseEnter': {
      actions: onEdgeMouseEnter(),
    },
    'xyflow.edgeMouseLeave': {
      actions: onEdgeMouseLeave(),
    },
    'xyflow.centerViewport': {
      actions: centerOnNodeOrEdge(),
    },
    'xyflow.fitDiagram': {
      guard: 'enabled: FitView',
      actions: [
        // one may be scheduled (the layout was switched), and would undo this one: the diagram was brought to a node
        cancelFitDiagram(),
        assign({
          viewportChangedManually: false,
        }),
        fitDiagram(),
      ],
    },
    'xyflow.nodeClick': {
      actions: [
        assignLastClickedNode(),
        emitNodeClick(),
      ],
    },
    'xyflow.nodeMouseEnter': {
      actions: onNodeMouseEnter(),
    },
    'xyflow.nodeMouseLeave': {
      actions: onNodeMouseLeave(),
    },
    'xyflow.paneClick': {
      actions: [
        resetLastClickedNode(),
        emitPaneClick(),
      ],
    },
    'xyflow.resetSelection': {
      actions: ({ context }) => {
        context.xystore.getState().resetSelectedElements()
      },
    },
    'xyflow.select': {
      actions: selectNodesAndEdges(),
    },
    'xyflow.paneDblClick': {
      actions: [
        resetLastClickedNode(),
        cancelFitDiagram(),
        raiseFitDiagram(),
        emitOpenSourceOfView(),
        emitPaneDblClick(),
      ],
    },
    'xyflow.viewportMoved': {
      actions: assign(({ context, event }) => {
        const isSameViewport = shallowEqual(context.viewport, event.viewport)
        // if viewport is the same - most probably it's a first event on mouseUp from DoubleClick
        if (isSameViewport && event.manually) {
          return {}
        }
        return {
          viewport: { ...event.viewport },
          viewportChangedManually: event.manually || context.viewportChangedManually,
        }
      }),
    },
    'xyflow.resized': {
      guard: ({ context }) => context.features.enableFitView && !context.viewportChangedManually,
      actions: [
        cancelFitDiagram(),
        raiseFitDiagram({ delay: 100 }),
      ],
    },
    'xyflow.setViewport': {
      actions: setViewport(),
    },
  },
})
