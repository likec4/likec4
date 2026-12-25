import type {
  DiagramEdge,
  DiagramNode,
  DiagramView,
  DiffId,
  Fqn,
  NodeId,
  ProjectId,
  ViewId,
} from '@likec4/core/types'
import type {
  DiagramActorRef,
  EnabledFeatures,
  RelationshipDetailsActorRef,
  RelationshipDetailsRequest,
  RelationshipsBrowserActorRef,
  RelationshipsBrowserRequest,
  ViewPaddings,
} from '@likec4/diagram'
import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import type { DockState } from './dock'
import type {
  DiagramTabState,
  InspectorSubject,
  RelationshipDetailsState,
  RelationshipsBrowserState,
  SavedTab,
} from './tab.state'
import { viewTitle } from '@likec4/core/model'
import { nonNullable } from '@likec4/core/utils'
import { relationshipDetailsLogic, relationshipsBrowserLogic, selectEditToggle } from '@likec4/diagram'
import { shallowEqual } from 'fast-equals'
import { assertEvent, assign, emit, enqueueActions, fromCallback, raise, sendTo, setup } from 'xstate'
import { captureDiagramState, InspectViewSubject, replayDiagramState } from './tab.state'

// const selected = selectDiagramSnapshot(s => {
//   const selectedEdges = s.context.xyedges.filter(e => e.selected)
//   const selectedNodes = s.context.xynodes.filter(n => n.selected)
//   if (s.matches({ 'ready': 'focused' })) {
//     const find = (id: NodeId) => {
//       const node = s.context.xynodes.find(n => n.id === id)
//       if (node && node.type === 'element') {
//         return node.data.modelFqn
//       }
//       return undefined
//     }
//     return ({
//       selectedNode: s.context.focusedNode ? find(s.context.focusedNode) : undefined,
//       selectedEdge: s.context.focusedEdge ? find(s.context.focusedEdge) : undefined,
//     })
//   }
//     return ({
//       selectedNode: c.xynodes.find(n => n.selected),
//       selectedEdge: c.selectedEdge,
//     })
//   }
// })

/**
 * Hears the diagram of a tab and tells the tab what it emits. Owns the diagram: stops it when the tab stops.
 */
export const diagramLink = fromCallback(
  ({ input: { diagram }, sendBack }: {
    input: { diagram: DiagramActorRef }
    sendBack: (event: TabEvents) => void
  }) => {
    const subscriptions = [
      diagram.on('walkthroughStarted', () => sendBack({ type: 'diagram.walkthroughStarted' })),
      diagram.on('walkthroughStopped', () => sendBack({ type: 'diagram.walkthroughStopped' })),
      diagram.on('comparingStarted', () => sendBack({ type: 'diagram.comparingStarted' })),
      diagram.on('comparingStopped', () => sendBack({ type: 'diagram.comparingStopped' })),
      diagram.on('initialized', () => sendBack({ type: 'diagram.initialized' })),
      // a node of a deployment view may stand for no element: then the inspector shows the view
      diagram.on(
        'nodeClick',
        ({ node }) => sendBack({ type: 'diagram.nodeClick', node }),
      ),
      diagram.on('paneClick', () => sendBack({ type: 'diagram.paneClick' })),
      diagram.on('paneDblClick', () => sendBack({ type: 'diagram.paneDblClick' })),
      diagram.on('edgeClick', ({ edge }) => sendBack({ type: 'diagram.edgeClick', edge })),
      diagram.on(
        'openRelationshipsBrowser',
        ({ fqn, scope }) => sendBack({ type: 'diagram.openRelationshipsBrowser', subject: fqn, scope }),
      ),
      diagram.on(
        'openRelationshipDetails',
        ({ params }) => sendBack({ type: 'diagram.openRelationshipDetails', params }),
      ),
      // the details of a deployment node stay in the overlay of the diagram (see the guard in `DockShell`)
      // the diagram has no search of its own in the shell: the shell opens its search
      diagram.on('openSearch', ({ search }) => sendBack({ type: 'diagram.openSearch', search })),
      diagram.on('openElementDetails', ({ subject }) => {
        if (subject.type === 'element') {
          sendBack({ type: 'diagram.openElementDetails', fqn: subject.element })
        }
      }),
      diagram.on('navigateTo', ({ viewId, projectId }) => sendBack({ type: 'diagram.navigateTo', viewId, projectId })),
    ]
    return () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe()
      }
      diagram.stop()
    }
  },
)

/**
 * The model diff selected in the project of the tab
 */
export interface TabDiff {
  readonly id: DiffId
  /**
   * Whether the view of the tab is its compare view (the diff changes the view), not the view of the model
   */
  readonly isCompareView: boolean
}

export interface TabInput {
  readonly id: string
  readonly projectId: ProjectId
  /**
   * The view the tab opens with
   */
  readonly view: DiagramView
  /**
   * The model diff selected in the project, if any
   */
  readonly diff?: TabDiff | null | undefined
  /**
   * The diagram actor of the tab, created by the shell; the tab owns it from here on
   */
  readonly diagram: DiagramActorRef
  /**
   * Whether the left dock starts open
   */
  readonly leftOpen: boolean

  /**
   * The initial state of the right dock
   */
  readonly rightDockState: DockState['right']

  /**
   * A saved state to put back on the diagram once it is ready (a tab woken from the saved ones)
   */
  readonly restore?: DiagramTabState | null | undefined
  /**
   * What the inspector starts with (the view, if not given)
   */
  readonly inspector?: InspectorSubject | undefined
  /**
   * The relationships browser to open with
   */
  readonly relationships?: RelationshipsBrowserState | null | undefined
  /**
   * The relationship details to open with
   */
  readonly relationshipDetails?: RelationshipDetailsState | null | undefined

}

export interface TabContext {
  readonly id: string
  /**
   * The project of the tab: its diagram is of this project
   */
  readonly projectId: ProjectId
  /**
   * The view shown in the tab, in its layout: the diagram shows this one, not the page's
   * (the page follows the URL, which the tab of the shell follows a moment later)
   */
  readonly view: DiagramView
  /**
   * The model diff selected in the project: the left dock shows what it changes.
   * On its compare view the diagram is only to look at ({@link compareViewFeatures})
   */
  readonly diff: TabDiff | null
  /**
   * The features the diagram has on a view of the model, kept while it shows a compare view
   */
  readonly modelViewFeatures: EnabledFeatures | null
  /**
   * The diagram actor: a root of its own system (it registers system-wide ids, `diagram`, `overlays`...,
   * so two of them cannot share one), hence not a child; the tab hears it through {@link diagramLink}
   */
  readonly diagram: DiagramActorRef
  /**
   * The left dock of the tab: whether it is open, and whether it was before a walkthrough opened it
   * (to put it back when the walkthrough ends). Its width is the same for all tabs, the layout's.
   */
  readonly leftDock: {
    readonly open: boolean
    readonly restoreOpen: boolean
  }
  /**
   * The right dock as the shell has it now, while the tab is active (as it was when it last was, else):
   * whether a click on what the inspector shows lets it go
   */
  readonly rightDockState: DockState['right']
  /**
   * The saved state still to put back, until the diagram is ready
   */
  readonly restore: DiagramTabState | null

  /**
   * The inspector of the tab: what it shows, and what it showed before, for its "back"
   * (the subjects the user went through with the links of the inspector)
   */
  readonly inspector: {
    readonly subject: InspectorSubject
    readonly back: ReadonlyArray<InspectorSubject>
  }

  /**
   * The relationships browser the tab opens (or opened): what it shows from then on is in the browser actor
   */
  readonly relationships: RelationshipsBrowserState | null
  /**
   * The relationship details the tab opens (or opened): what they show from then on is in their actor
   */
  readonly relationshipDetails: RelationshipDetailsState | null
  /**
   * The element to show in the inspector once the view the tab goes to is shown (see `element.reveal`)
   */
  readonly reveal: Fqn | null
}

export type TabEvents =
  /**
   * The tab navigated to another view, or the model diff selected in the project changed:
   * the tab shows it on its diagram
   */
  | { type: 'view.changed'; view: DiagramView; diff?: TabDiff | null | undefined }
  /**
   * The area the diagram fits into changed (the docks around it)
   */
  | { type: 'fitPadding.changed'; padding: ViewPaddings; immediate?: true }
  /**
   * The tab moved to another project: a new diagram, created by the shell, replaces the old one
   */
  | {
    type: 'project.changed'
    projectId: ProjectId
    view: DiagramView
    diagram: DiagramActorRef
    diff?: TabDiff | null | undefined
  }
  /**
   * From the diagram, through {@link diagramLink}
   */
  | { type: 'diagram.walkthroughStarted' }
  | { type: 'diagram.walkthroughStopped' }
  /**
   * The diagram compares its manual layout with the latest auto layout: the left dock shows the drifts
   */
  | { type: 'diagram.comparingStarted' }
  | { type: 'diagram.comparingStopped' }
  | { type: 'diagram.initialized' }
  | { type: 'diagram.nodeClick'; node: DiagramNode }
  | { type: 'diagram.paneClick' }
  | { type: 'diagram.paneDblClick' }
  | { type: 'diagram.navigateTo'; viewId: ViewId; projectId?: ProjectId; newTab?: boolean }
  /**
   * An edge clicked: the inspector shows its relationships
   */
  | { type: 'diagram.edgeClick'; edge: DiagramEdge }
  /**
   * The diagram asks for the relationships browser: the tab shows it, over the diagram
   */
  | { type: 'diagram.openRelationshipsBrowser'; subject: Fqn; scope: RelationshipsBrowserState['scope'] }
  /**
   * The diagram asks for the relationship details: the tab shows them, over the diagram (and the browser)
   */
  | { type: 'diagram.openRelationshipDetails'; params: RelationshipDetailsState }
  /**
   * The diagram asks for the details of an element: the inspector shows it
   */
  | { type: 'diagram.openElementDetails'; fqn: Fqn }
  /**
   * The diagram asks for the search (a tag clicked): the shell opens its search with it
   */
  | { type: 'diagram.openSearch'; search: string }
  /**
   * Closes the relationships browser
   */
  | { type: 'relationships.close' }
  /**
   * Closes the relationship details
   */
  | { type: 'relationshipDetails.close' }
  /**
   * From the relationships browser or the relationship details: their close buttons ask their parent,
   * with their id ({@link RelationshipsBrowserRequest} and {@link RelationshipDetailsRequest} the rest)
   */
  | { type: 'close'; actorId?: string | undefined }
  | RelationshipsBrowserRequest
  | RelationshipDetailsRequest
  /**
   * A link in the inspector: shows another subject, the current one goes to the history
   */
  | { type: 'inspector.show'; subject: InspectorSubject }
  | { type: 'inspector.back' }
  /**
   * The search shows an element on a view: the tab goes to the view (if it is another one),
   * focuses the element there and shows it in the inspector
   */
  | { type: 'element.reveal'; fqn: Fqn; viewId: ViewId }
  /**
   * The user opens or closes the left dock
   */
  | { type: 'leftDock.toggle' }
  /**
   * During a walkthrough: the left dock shows the views, or the steps again;
   * with a model diff selected: the views, or the changes again
   */
  | { type: 'leftDock.showViews' }
  | { type: 'leftDock.showOutline' }
  | { type: 'leftDock.showChanges' }
  /**
   * When the right dock state changes
   */
  | { type: 'dock.right.changed'; state: DockState['right'] }

export type TabEmitted =
  /**
   * The inspector shows what the user picked (an element, a relationship, the details asked for, a search result):
   * the shell opens a closed inspector, floating over the diagram
   */
  | { type: 'inspector.requested' }
  /**
   * The user left what the inspector showed (a click on the empty canvas, another view):
   * the shell closes the inspector that floats
   */
  | { type: 'inspector.dismissed' }
  /**
   * The diagram asked for the search, with what to search
   */
  | { type: 'search.requested'; search: string }
  /**
   * The diagram asked to navigate to a view
   */
  | { type: 'navigateTo'; projectId: ProjectId; viewId: ViewId; newTab?: boolean }

const machine = setup({
  types: {
    context: {} as TabContext,
    input: {} as TabInput,
    events: {} as TabEvents,
    emitted: {} as TabEmitted,
    children: {} as {
      diagramLink: 'diagramLink'
      relationshipsBrowser: 'relationshipsBrowser'
      relationshipDetails: 'relationshipDetails'
    },
  },
  actors: {
    diagramLink,
    relationshipsBrowser: relationshipsBrowserLogic,
    relationshipDetails: relationshipDetailsLogic,
  },
})

/**
 * The inspector shows `subject`, with no history: what the diagram picked, or the view
 */
const inspect = (subject: InspectorSubject) => machine.assign({ inspector: { subject, back: [] } })

const inspectOrDismiss = () => machine.enqueueActions(({ context, enqueue, event }) => {
  let subject: InspectorSubject
  switch (event.type) {
    case 'diagram.openElementDetails':
      subject = { type: 'element', fqn: event.fqn }
      break
    case 'diagram.edgeClick': {
      subject = { type: 'edge', id: event.edge.id }
      break
    }
    case 'diagram.nodeClick':
      subject = event.node.modelRef ? { type: 'element', fqn: event.node.modelRef } : InspectViewSubject
      break
    case 'diagram.paneDblClick':
    case 'diagram.paneClick':
      subject = InspectViewSubject
      break
    default:
      return
  }
  const shown = shallowEqual(subject, context.inspector.subject)
  // a click on what the peeked inspector shows lets it go
  const dismiss = shown && context.rightDockState.mode === 'peek'
  if (event.type === 'diagram.openElementDetails' && !shown) {
    // as a link in the inspector does: with a way back
    enqueue.raise({ type: 'inspector.show', subject })
  } else {
    enqueue(inspect(subject))
  }
  enqueue(dismiss ? emitInspectorDismissed() : emitInspectorRequested())
})

const resetRelationships = () => machine.assign({ relationships: null })

const resetRelationshipDetails = () => machine.assign({ relationshipDetails: null })

const emitInspectorRequested = () => machine.emit({ type: 'inspector.requested' })
const emitInspectorDismissed = () => machine.emit({ type: 'inspector.dismissed' })

const assignBrowser = () =>
  machine.assign({
    relationships: ({ event }) => {
      assertEvent(event, 'diagram.openRelationshipsBrowser')
      return { subject: event.subject, scope: event.scope }
    },
  })

const assignDetails = () =>
  machine.assign({
    relationshipDetails: ({ event }) => {
      assertEvent(event, 'diagram.openRelationshipDetails')
      return event.params
    },
  })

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

const diagram = machine.createStateConfig({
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
        inspect(InspectViewSubject),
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
            enqueue(inspect({ type: 'element', fqn: context.reveal }))
          } else {
            const lastOnNavigate = context.diagram.getSnapshot().context.lastOnNavigate
            const fromNode = lastOnNavigate && lastOnNavigate.toView === event.view.id && lastOnNavigate.fromNode
              ? context.view.nodes.find(n => n.id === lastOnNavigate.fromNode)?.modelRef
              : null

            if (fromNode && nextViewHasNode(fromNode)) {
              enqueue(inspect({ type: 'element', fqn: fromNode }))
            } else {
              enqueue(inspect(InspectViewSubject))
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
    'element.reveal': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        if (context.view.id === event.viewId) {
          const node = context.view.nodes.find(n => n.modelRef === event.fqn)
          if (node) {
            context.diagram.send({ type: 'focus.node', nodeId: node.id as NodeId, autoUnfocus: true })
          }
          enqueue(inspect({ type: 'element', fqn: event.fqn }))
        } else {
          // the diagram goes there (and focuses the element), the URL follows, then the tab (`view.changed`)
          enqueue.assign({ reveal: event.fqn })
          context.diagram.send({ type: 'navigate.to', viewId: event.viewId, focusOnElement: event.fqn })
        }
        enqueue.emit({ type: 'inspector.requested' })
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
        projectId: event.projectId ?? context.projectId,
        viewId: event.viewId,
        ...(event.newTab ? { newTab: true } : {}),
      })),
    },
  },
})

const relationships = machine.createStateConfig({
  initial: 'closed',
  states: {
    closed: {
      // opens with the tab, if asked
      always: {
        guard: ({ context }) => context.relationships !== null || context.relationshipDetails !== null,
        target: 'opened',
      },
      on: {
        'diagram.openRelationshipsBrowser': {
          target: 'opened',
          actions: assignBrowser(),
        },
        'diagram.openRelationshipDetails': {
          target: 'opened',
          actions: assignDetails(),
        },
      },
    },
    // The browser, the details, or both (the details over the browser): the inspector is hidden meanwhile
    // (see selectInspectorHidden)
    opened: {
      type: 'parallel',
      // both closed: nothing covers the diagram
      always: {
        guard: ({ context }) => context.relationships === null && context.relationshipDetails === null,
        target: 'closed',
      },
      on: {
        'diagram.walkthroughStarted': {
          target: 'closed',
          actions: assign({ relationships: null, relationshipDetails: null }),
        },
      },
      states: {
        browser: {
          initial: 'closed',
          states: {
            closed: {
              always: {
                guard: ({ context }) => context.relationships !== null,
                target: 'opened',
              },
              on: {
                'diagram.openRelationshipsBrowser': {
                  target: 'opened',
                  actions: assignBrowser(),
                },
              },
            },
            opened: {
              invoke: {
                id: 'relationshipsBrowser',
                src: 'relationshipsBrowser',
                // opened only with a request
                input: ({ context }) => ({
                  ...nonNullable(context.relationships, 'relationships browser opened with no subject'),
                  viewId: context.view.id,
                  closeable: true,
                  enableChangeScope: true,
                  enableSelectSubject: true,
                }),
                onDone: {
                  target: 'closed',
                  actions: assign({ relationships: null }),
                },
              },
              on: {
                // already open: shows the other subject, as the overlay does
                'diagram.openRelationshipsBrowser': {
                  actions: [
                    assignBrowser(),
                    sendTo('relationshipsBrowser', ({ context, event }) => ({
                      type: 'navigate.to' as const,
                      subject: event.subject,
                      viewId: context.view.id,
                    })),
                    sendTo('relationshipsBrowser', ({ event }) => ({
                      type: 'change.scope' as const,
                      scope: event.scope,
                    })),
                  ],
                },
                'relationships.close': {
                  target: 'closed',
                  actions: resetRelationships(),
                },
                // its own close button (the details have theirs)
                'close': {
                  guard: ({ event }) => event.actorId !== 'relationshipDetails',
                  target: 'closed',
                  actions: resetRelationships(),
                },
                'relationshipsBrowser.openSource': {
                  actions: ({ context, event }) =>
                    context.diagram.send({ type: 'open.source', relation: event.relation }),
                },
                // through the diagram, as if it asked: the details open over the browser
                'relationshipsBrowser.openRelationshipDetails': {
                  actions: ({ context, event }) =>
                    context.diagram.send({
                      type: 'open.relationshipDetails',
                      params: { source: event.source, target: event.target },
                    }),
                },
              },
            },
          },
        },
        details: {
          initial: 'closed',
          states: {
            closed: {
              always: {
                guard: ({ context }) => context.relationshipDetails !== null,
                target: 'opened',
              },
              on: {
                'diagram.openRelationshipDetails': {
                  target: 'opened',
                  actions: assignDetails(),
                },
              },
            },
            opened: {
              invoke: {
                id: 'relationshipDetails',
                src: 'relationshipDetails',
                // opened only with a request
                input: ({ context }) => ({
                  ...nonNullable(context.relationshipDetails, 'relationship details opened with no subject'),
                  viewId: context.view.id,
                }),
                onDone: {
                  target: 'closed',
                  actions: assign({ relationshipDetails: null }),
                },
              },
              on: {
                // already open: shows the other relationships, as the overlay does
                'diagram.openRelationshipDetails': {
                  actions: [
                    assignDetails(),
                    sendTo('relationshipDetails', ({ event }) => ({
                      type: 'navigate.to' as const,
                      params: event.params,
                    })),
                  ],
                },
                'diagram.openRelationshipsBrowser': {
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'relationshipDetails.close': {
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'close': {
                  guard: ({ event }) => event.actorId === 'relationshipDetails',
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'relationshipDetails.openSource': {
                  actions: ({ context, event }) =>
                    context.diagram.send({ type: 'open.source', relation: event.relation }),
                },
              },
            },
          },
        },
      },
    },
  },
})

const inspector = machine.createStateConfig({
  on: {
    'dock.right.changed': {
      actions: assign(({ event }) => ({
        rightDockState: event.state,
      })),
    },
    'diagram.nodeClick': {
      actions: inspectOrDismiss(),
    },
    // nothing is selected anymore: the view, and the peeked inspector goes
    'diagram.paneClick': [
      {
        guard: ({ context }) => context.rightDockState.mode === 'peek',
        actions: [
          inspect(InspectViewSubject),
          emitInspectorDismissed(),
        ],
      },
      {
        actions: inspect(InspectViewSubject),
      },
    ],
    'diagram.edgeClick': {
      guard: ({ context }) => {
        const diagramSnapshot = context.diagram.getSnapshot()
        // In walkthrough mode, edges are not clickable
        if (diagramSnapshot.matches({ ready: 'walkthrough' })) {
          return false
        }
        // In edit mode, edges are not clickable
        const { editing, available } = selectEditToggle(diagramSnapshot)
        return !(editing && available)
      },
      actions: inspectOrDismiss(),
    },
    // as a link in the inspector does (with a way back); lets the peeked inspector go if it shows the element
    'diagram.openElementDetails': {
      actions: inspectOrDismiss(),
    },
    'diagram.openSearch': {
      actions: enqueueActions(({ event, enqueue }) => {
        enqueue.emit({ type: 'search.requested', search: event.search })
      }),
    },
    'inspector.show': {
      actions: assign({
        inspector: ({ context, event }) => ({
          subject: event.subject,
          back: [...context.inspector.back, context.inspector.subject],
        }),
      }),
    },
    'inspector.back': {
      guard: ({ context }) => context.inspector.back.length > 0,
      actions: assign({
        inspector: ({ context }) => ({
          subject: context.inspector.back.at(-1) ?? InspectViewSubject,
          back: context.inspector.back.slice(0, -1),
        }),
      }),
    },
  },
})

/**
 * Opens the left dock for what the diagram does (a walkthrough, a comparison), keeping how it was
 */
const openLeftDock = () =>
  machine.assign({
    leftDock: ({ context }) => ({ open: true, restoreOpen: context.leftDock.open }),
  })

/**
 * Puts the left dock back as it was before {@link openLeftDock}
 */
const restoreLeftDock = () =>
  machine.assign({
    leftDock: ({ context }) => ({ ...context.leftDock, open: context.leftDock.restoreOpen }),
  })

/**
 * The left dock state configuration
 */
const leftDock = machine.createStateConfig({
  on: {
    'leftDock.toggle': {
      actions: assign({
        leftDock: ({ context }) => ({ ...context.leftDock, open: !context.leftDock.open }),
      }),
    },
  },
  initial: 'views',
  states: {
    views: {
      on: {
        'diagram.walkthroughStarted': 'walkthrough',
        'diagram.comparingStarted': 'comparing',
      },
      // comes back here from a walkthrough (a comparison of layouts) too
      always: {
        guard: ({ context }) => context.diff !== null,
        target: 'diff',
      },
    },
    diff: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        // on the views the diff does not change
        'diagram.walkthroughStarted': 'walkthrough',
        'diagram.comparingStarted': 'comparing',
      },
      always: {
        guard: ({ context }) => context.diff === null,
        target: 'views',
      },
      initial: 'changes',
      states: {
        changes: {
          on: {
            'leftDock.showViews': 'views',
          },
        },
        views: {
          on: {
            'leftDock.showChanges': 'changes',
          },
        },
      },
    },
    walkthrough: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        'diagram.walkthroughStopped': 'views',
      },
      initial: 'outline',
      states: {
        outline: {
          on: {
            'leftDock.showViews': 'views',
          },
        },
        views: {
          on: {
            'leftDock.showOutline': 'outline',
          },
        },
      },
    },
    // the diagram has no walkthrough while it compares
    comparing: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        'diagram.comparingStopped': 'views',
      },
    },
  },
})

/**
 * An open view, a child of the shell, with the diagram the shell created for it. Stopping it stops the diagram.
 *
 * Four regions:
 * - `diagram`: hears the diagram ({@link diagramLink});
 * - `leftDock`: whether the left dock is open and what it shows, the views, the steps of a walkthrough,
 *   the drifts of a comparison of layouts, or the changes of the model diff selected. A walkthrough (a comparison) opens the dock and shows its steps
 *   (the drifts); the user may switch from the steps to the views and back while the walkthrough runs.
 *   When it ends the dock shows the views and is put back as it was before.
 * - `inspector`: what the inspector shows. A click on a node shows its element, a click on the canvas the view;
 *   links in the inspector go further, with a way back, as the details the diagram asks for do (the tab emits
 *   `inspector.requested` then). Another view, or another project, shows the view.
 * - `relationships`: the relationships browser and the relationship details, over the diagram (the details over
 *   the browser: closing them shows it again). The diagram asks for them, the tab runs them (their actors are
 *   children of the tab) and does what they ask of the diagram. The inspector is hidden while either is open.
 *   Another view, or project, closes both.
 */
export const tabMachine = machine.createMachine({
  context: ({ input }) => ({
    id: input.id,
    projectId: input.projectId,
    view: input.view,
    diff: input.diff ?? null,
    modelViewFeatures: null,
    diagram: input.diagram,
    leftDock: { open: input.leftOpen, restoreOpen: input.leftOpen },
    restore: input.restore ?? null,
    inspector: { subject: input.inspector ?? InspectViewSubject, back: [] },
    relationships: input.relationships ?? null,
    relationshipDetails: input.relationshipDetails ?? null,
    rightDockState: input.rightDockState,
    reveal: null,
  }),
  type: 'parallel',
  states: {
    diagram,
    relationships,
    inspector,
    leftDock,
  },
})
type TabMachine = typeof tabMachine

export type TabActorRef = ActorRefFrom<TabMachine>
export type TabSnapshot = SnapshotFrom<TabMachine>

/**
 * The diagram of the tab
 */
export function selectTabDiagram(snapshot: TabSnapshot): DiagramActorRef {
  return snapshot.context.diagram
}

/**
 * Whether the left dock is open
 */
export function selectLeftDockOpen(snapshot: TabSnapshot): boolean {
  return snapshot.context.leftDock.open
}

/**
 * Whether the user wants the left dock open, leaving out what a running walkthrough (comparison) did to it.
 * A new tab starts with this.
 */
export function selectLeftDockPreferredOpen(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'views' })
    ? snapshot.context.leftDock.open
    : snapshot.context.leftDock.restoreOpen
}

/**
 * What the left dock shows: the views, the steps of a walkthrough, the drifts of a comparison,
 * or the changes of the model diff selected
 */
export function selectLeftDockMode(snapshot: TabSnapshot): 'views' | 'outline' | 'drifts' | 'changes' {
  switch (true) {
    case snapshot.matches({ leftDock: { walkthrough: 'outline' } }):
      return 'outline'
    case snapshot.matches({ leftDock: 'comparing' }):
      return 'drifts'
    case snapshot.matches({ leftDock: { diff: 'changes' } }):
      return 'changes'
    default:
      return 'views'
  }
}

/**
 * The diagram of the tab compares its manual layout with the latest auto layout
 */
export function selectIsComparing(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'comparing' })
}

/**
 * The left dock is of the model diff selected: its changes, or the views
 */
export function selectIsDiffDock(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'diff' })
}

/**
 * The tab shows the compare view of the model diff selected, not a view of the model
 */
export function selectIsCompareView(snapshot: TabSnapshot): boolean {
  return snapshot.context.diff?.isCompareView === true
}

/**
 * A walkthrough runs in the tab
 */
export function selectIsWalkthrough(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'walkthrough' })
}

/**
 * Whether the inspector is hidden: while a walkthrough runs, or the relationships browser or details
 * cover the diagram. A state, not an event: the shell follows it on any tab it shows, also one that woke up so
 */
export function selectInspectorHidden(snapshot: TabSnapshot): boolean {
  return selectIsWalkthrough(snapshot) || snapshot.matches({ relationships: 'opened' })
}

/**
 * The tab as it is saved: its view, its left dock, and what its diagram shows
 * (the saved state itself while it is not put back yet)
 */
export function selectSavedTab(snapshot: TabSnapshot): SavedTab {
  const { id, projectId, view, diagram, restore } = snapshot.context
  return {
    id,
    projectId,
    viewId: view.id,
    title: viewTitle(view),
    viewType: view._type,
    leftOpen: selectLeftDockPreferredOpen(snapshot),
    diagram: restore ?? captureDiagramState(diagram),
    inspector: snapshot.context.inspector.subject,
    relationships: selectRelationshipsBrowserState(snapshot),
    relationshipDetails: selectRelationshipDetailsState(snapshot),
  }
}

/**
 * The relationship details of the tab, while they are open
 */
export function selectRelationshipDetails(snapshot: TabSnapshot): RelationshipDetailsActorRef | null {
  const details = snapshot.children.relationshipDetails
  if (
    !details || details.getSnapshot().status !== 'active' ||
    !snapshot.matches({ relationships: { opened: { details: 'opened' } } })
  ) {
    return null
  }
  return details as RelationshipDetailsActorRef
}

/**
 * What the open relationship details show (the relationships they went to)
 */
function selectRelationshipDetailsState(snapshot: TabSnapshot): RelationshipDetailsState | null {
  const details = selectRelationshipDetails(snapshot)
  if (!details) {
    return snapshot.context.relationshipDetails
  }
  const { subject } = details.getSnapshot().context
  return subject.edgeId !== undefined ? { edgeId: subject.edgeId } : { source: subject.source, target: subject.target }
}

/**
 * The relationships browser of the tab, while it is open
 */
export function selectRelationshipsBrowser(snapshot: TabSnapshot): RelationshipsBrowserActorRef | null {
  const browser = snapshot.children.relationshipsBrowser
  if (
    !browser || browser.getSnapshot().status !== 'active' ||
    !snapshot.matches({ relationships: { opened: { browser: 'opened' } } })
  ) {
    return null
  }
  return browser as RelationshipsBrowserActorRef
}

/**
 * What the open relationships browser shows (the subject it went to, the scope it is in)
 */
function selectRelationshipsBrowserState(snapshot: TabSnapshot): RelationshipsBrowserState | null {
  const browser = selectRelationshipsBrowser(snapshot)
  if (!browser) {
    return snapshot.context.relationships
  }
  const { subject, scope } = browser.getSnapshot().context
  return { subject, scope }
}

/**
 * What the inspector shows, and whether it can go back
 */
export function selectInspector(snapshot: TabSnapshot): { subject: InspectorSubject; canGoBack: boolean } {
  const { subject, back } = snapshot.context.inspector
  return { subject, canGoBack: back.length > 0 }
}
