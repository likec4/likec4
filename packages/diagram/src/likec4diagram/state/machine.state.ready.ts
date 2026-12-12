import { invariant } from '@likec4/core/utils'
import { assign, enqueueActions, sendTo, spawnChild, stopChild } from 'xstate/actions'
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
  onEdgeDoubleClick,
  onEdgeMouseEnter,
  onEdgeMouseLeave,
  onNodeMouseEnter,
  onNodeMouseLeave,
  openOverlay,
  raiseFitDiagram,
  resetEdgesControlPoints,
  resetLastClickedNode,
  selectedNodesWithoutDescendants,
  selectNodesAndEdges,
  setViewport,
  startEditing,
  startHotKeyActor,
  stopEditing,
  stopEditorActor,
  stopHotKeyActor,
  tagHighlight,
  triggerChange,
  undimEverything,
  updateFeatures,
  updateView,
} from './machine.actions'
import { machine, to } from './machine.setup'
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
  },
  on: {
    /**
     * The canvas unmounted (a hidden tab), the actor lives on: keep the viewport,
     * stop what needs the canvas or listens to the whole document, and the editor sync
     * (it comes back on attach). Search, navigation panel and overlays keep running:
     * they hold what the user sees when the tab comes back.
     */
    'canvas.detach': {
      actions: [
        cancelFitDiagram(),
        stopHotKeyActor(),
        stopEditorActor(),
        assign(({ context }) => {
          const [x, y, zoom] = context.xystore.getState().transform
          return {
            canvasAttached: false,
            viewport: { x, y, zoom },
          }
        }),
      ],
    },
    /**
     * A canvas mounted again: take it, then put the view back as it was
     */
    'canvas.attach': {
      actions: [
        assign(({ event }) => ({
          canvasAttached: true,
          xyflow: event.instance,
          xystore: event.xystore,
        })),
        ensureEditorActor(),
        enqueueActions(({ context, enqueue, system }) => {
          if ((context.activeWalkthrough || context.focusedNode) && !system.get('hotkey')) {
            enqueue(startHotKeyActor())
          }
          if (context.viewportChangedManually) {
            enqueue(setViewport({ viewport: context.viewport, duration: 0 }))
          } else {
            // fits the active step during a walkthrough
            enqueue.raise({ type: 'xyflow.fitDiagram', duration: 0 })
          }
        }),
      ],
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
      guard: 'enabled: Search',
      actions: sendTo(typedSystem.searchActor, ({ event }) => ({
        type: 'open',
        search: event.search,
      })),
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
      actions: assignToggledFeatures(),
    },
    'update.features': {
      actions: [
        updateFeatures(),
        ensureOverlaysActor(),
        ensureSearchActor(),
        ensureEditorActor(),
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
    'xyflow.edgeDoubleClick': {
      guard: and([
        'not readonly',
        ({ event }) => !!event.edge.data.controlPoints && event.edge.data.controlPoints.length > 0,
      ]),
      actions: [
        startEditing('edge'),
        onEdgeDoubleClick(),
        stopEditing(true),
      ],
    },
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
        emitPaneClick(),
      ],
    },
    'xyflow.resized': {
      guard: ({ context }) => context.features.enableFitView && !context.viewportChangedManually,
      actions: [
        cancelFitDiagram(),
        raiseFitDiagram({ delay: 150 }),
      ],
    },
    'xyflow.setViewport': {
      actions: setViewport(),
    },
  },
})
