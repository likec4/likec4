import type { DiagramActorRef, EnabledFeatures } from '@likec4/diagram'
import { exact } from '@likec4/core/types'
import { shallowEqual } from 'fast-equals'
import { assign, emit, enqueueActions, raise } from 'xstate'
import { machine } from './tab.machine.setup'
import { InspectViewSubject, replayDiagramState } from './tab.state'

/**
 * A compare view is not a view of the sources: no editing (it would be saved as the layout of the view),
 * no comparison of its layouts, no walkthrough
 */
const compareViewFeatures = {
  enableEditor: false,
  enableAISemanticLayout: false,
  enableCompareWithLatest: false,
  enableDynamicViewWalkthrough: false,
} as const satisfies Partial<EnabledFeatures>

/**
 * Leaves the diagram only to look at, for a compare view. Before the diagram gets the view:
 * its editor would refuse the view while it has changes to save, and a walkthrough is of the steps of the old one.
 *
 * @returns the features it had, to give them back
 */
function lockDiagram(diagram: DiagramActorRef): EnabledFeatures {
  const { features, activeWalkthrough } = diagram.getSnapshot().context
  if (activeWalkthrough) {
    diagram.send({ type: 'walkthrough.end' })
  }
  diagram.send({ type: 'update.features', features: { ...features, ...compareViewFeatures } })
  return features
}

export const diagram = machine.createStateConfig({
  // A parallel region is active as long as the tab: the link lives (and the diagram with it) until the tab stops
  invoke: {
    id: 'diagramLink',
    src: 'diagramLink',
    input: ({ context }) => ({ diagram: context.diagram }),
  },
  // a new diagram: of the tab, or of the project it moved to
  entry: assign({
    modelViewFeatures: ({ context }) => context.diff?.isCompareView ? lockDiagram(context.diagram) : null,
  }),
  on: {
    // The diagram is ready on its view: put the saved state back, once
    'diagram.initialized': {
      guard: ({ context }) => context.restore !== null,
      actions: enqueueActions(({ context, enqueue }) => {
        if (context.restore) {
          replayDiagramState(
            context.diagram,
            context.diff?.isCompareView ? { ...context.restore, walkthroughStepId: null } : context.restore,
          )
        }
        enqueue.assign({ restore: null })
      }),
    },
    // Re-entering the region restarts the link: the old diagram is stopped, the new one heard
    'project.changed': {
      target: 'diagram',
      reenter: true,
      actions: [
        assign(({ event }) => ({
          projectId: event.projectId,
          view: event.view,
          diff: event.diff ?? null,
          diagram: event.diagram,
          // saved for the old diagram
          restore: null,
        })),
        // the walkthrough (the comparison) of the old diagram is gone with it
        raise({ type: 'diagram.walkthroughStopped' }),
        raise({ type: 'diagram.comparingStopped' }),
        raise({ type: 'inspector.inspect', subject: InspectViewSubject }),
        raise({ type: 'relationships.close' }),
        raise({ type: 'relationshipDetails.close' }),
      ],
    },
    'view.changed': {
      // another view, or the same in another layout, or another diff
      guard: ({ context, event }) => context.view !== event.view || !shallowEqual(context.diff, event.diff ?? null),
      actions: enqueueActions(({ context, event, enqueue }) => {
        const diff = event.diff ?? null
        enqueue.assign({ diff })
        if (context.view === event.view) {
          return
        }
        enqueue.assign({ view: event.view, reveal: null })
        // another view (not the same in another layout): what the inspector showed was of the old one,
        // unless the tab came here to show an element of it
        if (context.view.id !== event.view.id) {

          const nextViewHasNode = (fqn: string) => event.view.nodes.some(n => n.modelRef === fqn)

          if (context.reveal && nextViewHasNode(context.reveal)) {
            enqueue.raise({ type: 'inspector.inspect', subject: { type: 'element', fqn: context.reveal } })
          } else {
            const lastOnNavigate = context.diagram.getSnapshot().context.lastOnNavigate
            const fromNode = lastOnNavigate && lastOnNavigate.toView === event.view.id && lastOnNavigate.fromNode
              ? context.view.nodes.find(n => n.id === lastOnNavigate.fromNode)?.modelRef
              : null

            if (fromNode && nextViewHasNode(fromNode)) {
              enqueue.raise({ type: 'inspector.inspect', subject: { type: 'element', fqn: fromNode } })
            } else {
              enqueue.raise({ type: 'inspector.inspect', subject: InspectViewSubject })
            }
          }
          enqueue.raise({ type: 'relationships.close' })
          enqueue.raise({ type: 'relationshipDetails.close' })
        }
        const isCompareView = diff?.isCompareView === true
        const { modelViewFeatures } = context
        if (isCompareView && !modelViewFeatures) {
          enqueue.assign({ modelViewFeatures: lockDiagram(context.diagram) })
        }
        // Nothing else feeds the diagram: the tab owns it
        context.diagram.send({
          type: 'update.view',
          view: event.view,
          projectId: context.projectId,
          source: 'external',
        })
        if (!isCompareView && modelViewFeatures) {
          enqueue.assign({ modelViewFeatures: null })
          context.diagram.send({ type: 'update.features', features: modelViewFeatures })
        }
        // the same view laid out anew, with the nodes elsewhere (the modes of one diff keep them in place)
        if (context.view.id === event.view.id && context.diff?.id !== diff?.id) {
          context.diagram.send({ type: 'xyflow.fitDiagram' })
        }
      }),
    },
    'fitPadding.changed': {
      actions: ({ context, event, self }) => {
        // not while the relationships browser or the details cover the diagram
        const snapshot = self.getSnapshot()
        if (snapshot.matches({ relationships: 'opened' })) {
          return
        }
        // only if the padding actually changed
        const { fitViewPadding, viewportChangedManually } = context.diagram.getSnapshot().context
        if (shallowEqual(fitViewPadding, event.padding)) {
          return
        }
        context.diagram.send({ type: 'update.inputs', inputs: { fitViewPadding: event.padding } })
        // If the viewport was not changed manually and the fit should be immediate, we can skip the resize event
        // and just fit the diagram immediately without animation
        if (!viewportChangedManually && event.immediate) {
          context.diagram.send({ type: 'xyflow.fitDiagram', duration: 0 })
        } else {
          context.diagram.send({ type: 'xyflow.resized' })
        }
      },
    },
    'diagram.navigateTo': {
      actions: emit(({ context, event }) => ({
        type: 'navigateTo',
        params: exact({
          tabId: event.newTab ? undefined : context.id,
          projectId: event.projectId ?? context.projectId,
          viewId: event.viewId,
        }),
      })),
    },
  },
})
