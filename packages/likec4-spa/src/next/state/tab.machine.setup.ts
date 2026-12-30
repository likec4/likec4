import type {
  DeploymentFqn,
  DiagramEdge,
  DiagramNode,
  DiagramView,
  DiffId,
  Fqn,
  ProjectId,
  ViewId,
} from '@likec4/core/types'
import type { InspectorMode } from './dock'
import type { NavigateToParams } from './shell.machine'
import {
  type DiagramActorRef,
  type EnabledFeatures,
  type RelationshipDetailsRequest,
  type RelationshipsBrowserRequest,
  type ViewPaddings,
  relationshipDetailsLogic,
  relationshipsBrowserLogic,
  selectEditToggle,
} from '@likec4/diagram'
import { shallowEqual } from 'fast-equals'
import { fromCallback, setup } from 'xstate'
import {
  type DiagramTabState,
  type ElementSubject,
  type ExpandedElement,
  type InspectorSubject,
  type OpenDoc,
  type RelationshipDetailsState,
  type RelationshipsBrowserState,
  InspectViewSubject,
} from './tab.state'

/*
 * What the states of the tab machine share: its types, its actors and the machine setup.
 * Each region is a state config of its own, in `tab.machine.state.<region>.ts`, with the actions only it runs;
 * `tab.machine.ts` puts them together.
 */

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
      // the details of a deployment node stay in the overlay of the diagram (see the guard in `useShell`)
      // the diagram has no search of its own in the shell: the shell opens its search
      diagram.on('openSearch', ({ search }) => sendBack({ type: 'diagram.openSearch', search })),
      diagram.on('openElementDetails', ({ subject }) => {
        switch (subject.type) {
          case 'element':
            sendBack({ type: 'diagram.openElementDetails', subject: { type: 'element', fqn: subject.element } })
            break
          case 'deployment':
            // what it is, an instance or a deployment node, the tab asks (see `deployment.asked`)
            sendBack({ type: 'deployment.show', fqn: subject.deployment })
            break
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

/**
 * The inspector as a dock: every mode but `expanded`
 */
export type DockedInspectorMode = Exclude<InspectorMode, 'expanded'>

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
   * How the inspector starts: closed, floating or pinned
   */
  readonly inspectorStartsAs: DockedInspectorMode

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
  /**
   * The element the inspector starts expanded on
   */
  readonly expandedElement?: ExpandedElement | null | undefined
  /**
   * The doc to open with, over the view
   */
  readonly doc?: OpenDoc | null | undefined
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
   * The saved state still to put back, until the diagram is ready
   */
  readonly restore: DiagramTabState | null

  /**
   * The inspector of the tab. How it is shown is the state of its region; here is what it shows
   * and what the region keeps of it
   */
  readonly inspector: {
    readonly subject: InspectorSubject
    /**
     * What it showed before, for its "back": the subjects the user went through with the links of the inspector
     */
    readonly back: ReadonlyArray<InspectorSubject>
    /**
     * How it starts: read once, by its region
     */
    readonly startsAs: DockedInspectorMode
    /**
     * How it was shown last: floating, pinned or expanded (each of these states notes it on entry).
     * Closed, it goes away from there, with what it showed
     */
    readonly shownAs: Exclude<InspectorMode, 'closed'>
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
  /**
   * What the inspector is expanded on (see {@link ExpandedElement}). The URL expands and collapses it
   * (see `ExpandedSearch`), the tab keeps it to come back to
   */
  readonly expandedElement: ExpandedElement | null
  /**
   * The doc over the view, in place of the diagram; the inspector may be expanded over it.
   * As {@link expandedElement}, the URL opens and closes it, the tab keeps it to come back to
   */
  readonly doc: OpenDoc | null
}

export type TabEvents =
  /**
   * The tab navigated to another view, or the model diff selected in the project changed:
   * the tab shows it on its diagram
   */
  | { type: 'view.changed'; view: DiagramView; diff?: TabDiff | null | undefined }
  /**
   * The URL expands the inspector on an element (of the model, or of the deployment model), on another one,
   * or collapses it (`null`)
   */
  | { type: 'expandedElement.changed'; element: ExpandedElement | null }
  /**
   * The URL opens a doc over the view, another one (or its title changed), or closes it (`null`)
   */
  | { type: 'doc.changed'; doc: OpenDoc | null }
  /**
   * Closes the doc: the tab asks for its URL without it, and follows it (links open a doc, see `docSearch`)
   */
  | { type: 'doc.close' }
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
  /**
   * A node clicked. One of a deployment view does not say what it is: the tab asks (see `deployment.asked`),
   * and picks nothing until it is answered. Any other is picked at once
   */
  | { type: 'diagram.nodeClick'; node: DiagramNode }
  /**
   * What a clicked node is of: the inspector shows it. The tab raises it itself, for `diagram.nodeClick`
   */
  | { type: 'diagram.nodePicked'; subject: InspectorSubject }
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
   * The details of an element, a deployed instance or a deployment node are asked for: the inspector shows it.
   * For a deployment element the tab raises it itself, once it is answered what that is (see `deployment.show`)
   */
  | { type: 'diagram.openElementDetails'; subject: ElementSubject }
  /**
   * Show a deployment element (the diagram asks for its details). The tab knows only its fqn: it asks
   * whether it is an instance or a deployment node (see `deployment.asked`), and shows it when it is answered
   */
  | { type: 'deployment.show'; fqn: DeploymentFqn }
  /**
   * The answer to `deployment.asked`, with the question it answers: the tab picks what it says
   * (see {@link DeploymentQuestion})
   */
  | { type: 'deployment.answered'; question: DeploymentQuestion; answer: DeploymentAnswer }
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
   * The tab moved on (another view, another project): the inspector starts over on a subject, with no history.
   * The other regions ask so; only the region of the inspector changes what it shows
   */
  | { type: 'inspector.inspect'; subject: InspectorSubject }
  /**
   * Expands the inspector on an element, a deployed instance or a deployment node (see `ExpandedElement`),
   * or collapses it: the tab asks for its URL with it, or without it, and follows it
   */
  | { type: 'inspector.expand'; subject: ElementSubject }
  | { type: 'inspector.collapse' }
  /**
   * A double click on the inspector: it expands on what it shows, if that is an element (see `ElementSubject`),
   * and collapses when it is expanded
   */
  | { type: 'inspector.dblclick' }
  /**
   * The search shows an element on a view: the tab goes to the view (if it is another one),
   * focuses the element there and shows it in the inspector
   */
  | { type: 'element.reveal'; fqn: Fqn; viewId: ViewId }
  /**
   * The user picked an element out of a view (the tree of the elements): the tab shows it where it shows
   * elements now. Expanded, the inspector goes to it; over a doc it shows in the inspector beside it; else it is revealed on the view of the tab
   */
  | { type: 'element.show'; fqn: Fqn }
  /**
   * The user opens or closes the left dock
   */
  | { type: 'leftDock.toggle' }
  /**
   * With a model diff selected: the left dock shows the views, or the changes again
   */
  | { type: 'leftDock.showViews' }
  | { type: 'leftDock.showChanges' }
  /**
   * The inspector toggle (the top bar, the close button of the dock): opens it pinned, or closes it
   */
  | { type: 'inspector.toggle' }
  /**
   * Keeps the inspector that floats: it pins it
   */
  | { type: 'inspector.pin' }
  /**
   * Escape, or another tab is shown: the inspector that floats goes
   */
  | { type: 'inspector.dismiss' }

export type TabEmitted =
  /**
   * The diagram asked for the search, with what to search
   */
  | { type: 'search.requested'; search: string }
  /**
   * The diagram asked to navigate to a view
   */
  | { type: 'navigateTo'; params: NavigateToParams }
  /**
   * The tab asks what a deployment element is, and does not wait: `deployment.answered` is the answer
   * (see {@link DeploymentQuestion})
   */
  | { type: 'deployment.asked'; question: DeploymentQuestion }

/**
 * What the tab asks about a deployment element.
 *
 * The tab has only its view, and a node of a deployment view does not say whether it is a deployed instance
 * or a deployment node. The model says, but the tab cannot keep one: the model its diagram reads changes
 * (an edit, another project, a model diff: then it is the model the diff compares), and it is made in React
 * (`CompareModelProvider`), below where the shell and its tabs are created. So the tab asks,
 * and what renders under that model answers:
 *
 * 1. A node of a deployment view is clicked, or the diagram asks for the details of a deployment element:
 *    the tab emits `deployment.asked` with the question, and goes on. It has no state that waits.
 * 2. `ActiveTab` hears it and sends `deployment.answered`, from the model the diagram reads now,
 *    with the question it answers (see `useAnswerDeploymentQuestions` in `DockShell.tsx`).
 * 3. The tab picks what the answer says, and the inspector shows it.
 *
 * The answer comes at once. With nobody to answer (the tab is of another project than the URL)
 * nothing is picked.
 *
 * The question has only ids, and says why it is asked: the answer comes back with it
 */
export interface DeploymentQuestion {
  readonly fqn: DeploymentFqn
  /**
   * - `click`: its node was clicked;
   * - `details`: the diagram asks for its details
   */
  readonly for: 'click' | 'details'
  /**
   * The element the clicked node refers to, if any
   */
  readonly modelRef: Fqn | null
}

/**
 * What a deployment fqn is: a deployed instance (and of which element), or a deployment node.
 * `null` if the model has none
 */
export type DeploymentAnswer = { type: 'instance'; element: Fqn } | { type: 'deploymentNode' } | null

/**
 * What a clicked node of a deployment view is of, once answered. Both its references may be set and still
 * it is a deployment node (one with a single instance refers to the element of that instance),
 * or an element inside an instance (drawn with the id of the instance)
 */
export function answeredNodeSubject(
  { fqn, modelRef }: DeploymentQuestion,
  answer: DeploymentAnswer,
): InspectorSubject {
  switch (true) {
    case answer?.type === 'instance' && !!modelRef && modelRef !== answer.element:
      return { type: 'element', fqn: modelRef }
    case !!answer:
      return { type: answer.type, fqn }
    // the model has none: what the node refers to
    case !!modelRef:
      return { type: 'element', fqn: modelRef }
    default:
      return InspectViewSubject
  }
}

/**
 * What a pick on the diagram is of: an element, a deployed instance, a deployment node, the relationships of
 * an edge, or the view. `null` for an event that picks nothing
 */
export function pickedSubject(event: TabEvents): InspectorSubject | null {
  switch (event.type) {
    case 'diagram.openElementDetails':
    case 'diagram.nodePicked':
      return event.subject
    case 'diagram.edgeClick':
      return { type: 'edge', id: event.edge.id }
    default:
      return null
  }
}

export const machine = setup({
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
  actions: {
    /**
     * Changes the URL of the tab in place: the history of the browser gets no new entry.
     * The host provides it (as `navigateTo` of the shell, which adds one)
     */
    replaceUrl: (_context, _params: NavigateToParams) => {
      throw new Error('Must be provided')
    },
  },
  // A guard sees the context and the event, not the states: what it asks of another region,
  // it asks of what that region follows
  guards: {
    /** Not during a walkthrough, and not while the diagram is edited */
    'edges are clickable': ({ context }) => {
      const diagram = context.diagram.getSnapshot()
      if (diagram.matches({ ready: 'walkthrough' })) {
        return false
      }
      const { editing, available } = selectEditToggle(diagram)
      return !(editing && available)
    },
    'inspector shows what is picked': ({ context, event }) =>
      shallowEqual(pickedSubject(event), context.inspector.subject),
  },
})
