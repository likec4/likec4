import type { DeploymentFqn, DiffId, EdgeId, Fqn, NodeId, ProjectId, StepPath, ViewId } from '@likec4/core/types'
import type { DiagramActorRef } from '@likec4/diagram'
import { entries } from 'remeda'
import { z } from 'zod'

/**
 * A non-empty string, typed as the id it stands for
 */
const id = <T extends string>() => z.custom<T>(v => typeof v === 'string' && v.length > 0)

/**
 * What a tab sends to its diagram again to bring it back, where the state below has no field for it.
 * Only these: a stored tab must not send just anything. Something new that a tab is to come back with is one more here
 */
const ReplayedEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('compare.start') }),
  z.object({ type: z.literal('xyflow.select'), nodes: z.array(id<NodeId>()), edges: z.array(id<EdgeId>()) }),
])

export type ReplayedEvent = z.infer<typeof ReplayedEventSchema>

const DiagramTabStateSchema = z.object({
  /**
   * The viewport the user left the diagram at, before a walkthrough or a focus moved it
   */
  viewport: z.object({ x: z.number(), y: z.number(), zoom: z.number() }),
  /**
   * Whether the user moved it: if not, the diagram fits the view anyway
   */
  viewportChangedManually: z.boolean(),
  dynamicViewVariant: z.enum(['diagram', 'sequence']),
  walkthroughStepId: id<StepPath>().nullable(),
  focusedNode: id<NodeId>().nullable(),
  /**
   * Collapsed flows of a sequence
   */
  collapsedFlows: z.array(id<StepPath>()),
  /**
   * The point of the view in the middle of the canvas, and the zoom: the viewport for a canvas of any size.
   * It takes the place of `viewport`. Only the tab of a shared link has it, until it is shown
   */
  center: z.object({ x: z.number(), y: z.number(), zoom: z.number() }).optional(),
  /**
   * Sent to the diagram in this order. Only the tab of a shared link has them, until it is shown
   */
  replay: z.array(ReplayedEventSchema).optional(),
})

/**
 * What the diagram of a tab shows besides its view, kept for when the tab is shown again
 */
export type DiagramTabState = z.infer<typeof DiagramTabStateSchema>

/**
 * A point of a view and the zoom it is shown with
 */
export interface ViewportCenter {
  readonly x: number
  readonly y: number
  readonly zoom: number
}

export const InspectorSubjectSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('view') }),
  z.object({ type: z.literal('element'), fqn: id<Fqn>() }),
  z.object({ type: z.literal('instance'), fqn: id<DeploymentFqn>() }),
  z.object({ type: z.literal('deploymentNode'), fqn: id<DeploymentFqn>() }),
  z.object({ type: z.literal('edge'), id: id<EdgeId>() }),
])

/**
 * What the inspector of a tab shows: the view of the tab, an element, a deployed instance, a deployment node,
 * or an edge of the view (its relationships)
 */
export type InspectorSubject = z.infer<typeof InspectorSubjectSchema>

/**
 * A subject that is an element: of the model, or of the deployment model (a deployed instance, a deployment node).
 * The inspector expands on these
 */
export type ElementSubject = Extract<InspectorSubject, { type: 'element' | 'instance' | 'deploymentNode' }>

export function isElementSubject(subject: InspectorSubject): subject is ElementSubject {
  return subject.type === 'element' || subject.type === 'instance' || subject.type === 'deploymentNode'
}

/**
 * The view of the tab, the inspector's subject while nothing else is picked
 */
export const InspectViewSubject: InspectorSubject = { type: 'view' }

export const RelationshipsBrowserStateSchema = z.object({
  subject: id<Fqn>(),
  scope: z.enum(['global', 'view']),
})

/**
 * The relationships browser of a tab: whose relationships it shows, and in what scope
 */
export type RelationshipsBrowserState = z.infer<typeof RelationshipsBrowserStateSchema>

export const RelationshipDetailsStateSchema = z.union([
  z.object({ edgeId: id<EdgeId>() }),
  z.object({ source: id<Fqn>(), target: id<Fqn>() }),
])

/**
 * The relationship details of a tab: of an edge of its view, or between two elements
 */
export type RelationshipDetailsState = z.infer<typeof RelationshipDetailsStateSchema>

/** The title of the element, as it was: the tab is titled with it, a dormant one too */
const title = z.string()

const ExpandedElementSchema = z.preprocess(
  // saved before the inspector could expand on the deployment model: an element of the model
  value => typeof value === 'object' && value !== null && !('type' in value) ? { ...value, type: 'element' } : value,
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('element'), fqn: id<Fqn>(), title }),
    z.object({ type: z.literal('instance'), fqn: id<DeploymentFqn>(), title }),
    z.object({ type: z.literal('deploymentNode'), fqn: id<DeploymentFqn>(), title }),
  ]),
)

/**
 * What the inspector of a tab is expanded on: an element of the model, a deployed instance or a deployment node
 * (see {@link ElementSubject}), with its title. The inspector takes the place of the diagram, beside the left dock,
 * and shows only this one
 */
export type ExpandedElement = z.infer<typeof ExpandedElementSchema>

/** The subject of the inspector for what it is expanded on */
export function expandedSubject({ title: _, ...subject }: ExpandedElement): ElementSubject {
  return subject
}

/**
 * The version of {@link SavedTabSchema}, in the storage and in the shared links. Links live long: raise it when
 * a tab saved before cannot be read any more. A new part that is optional or has a default needs no new version
 */
export const SAVED_TAB_VERSION = 1

export const SavedTabSchema = z.object({
  id: z.string().min(1),
  projectId: id<ProjectId>(),
  viewId: id<ViewId>(),
  /**
   * Title and type of the view, as they were: the tab shows them while it sleeps
   */
  title: z.string(),
  viewType: z.enum(['element', 'deployment', 'dynamic']),
  /**
   * Whether the left dock is open, as the user keeps it (not as a walkthrough opened it)
   */
  leftOpen: z.boolean(),
  diagram: DiagramTabStateSchema,
  /**
   * What the inspector shows (tabs saved before it had one show the view)
   */
  inspector: InspectorSubjectSchema.default(InspectViewSubject),
  /**
   * The relationships browser, if open
   */
  relationships: RelationshipsBrowserStateSchema.nullable().default(null),
  /**
   * The relationship details, if open (over the relationships browser, if that is open too)
   */
  relationshipDetails: RelationshipDetailsStateSchema.nullable().default(null),
  /**
   * The element the inspector is expanded on, if it is (tabs saved before it could have none)
   */
  expandedElement: ExpandedElementSchema.nullable().default(null),
  /**
   * Only the tab of a shared link has it, until it is shown: what the link has besides the tab itself.
   * Such a tab was not checked against the model yet, the shell does it when it shows the tab (see `openLinkedTab`)
   */
  link: z.object({
    /** The docks, in place of the ones the user keeps */
    section: z.enum(['views', 'elements']),
    inspector: z.enum(['closed', 'peek', 'pinned']),
    /** The model diff to select in the project (none, if not given) */
    diff: z.object({ id: id<DiffId>(), mode: z.enum(['as-is', 'changes', 'to-be']) }).optional(),
    /** The layout the view is shown in, while its two layouts are compared */
    comparing: z.enum(['manual', 'auto']).optional(),
  }).optional(),
})

/**
 * A tab as it is saved, and as the shell keeps it until it is shown again
 */
export type SavedTab = z.infer<typeof SavedTabSchema>

const SavedTabsSchema = z.object({
  version: z.literal(SAVED_TAB_VERSION),
  tabs: z.array(SavedTabSchema),
})

/**
 * What the diagram shows now, to save it
 */
export function captureDiagramState(diagram: DiagramActorRef): DiagramTabState {
  const context = diagram.getSnapshot().context
  // During a walkthrough or a focus, the viewport the user had before it
  const before = context.viewportBefore
  return {
    viewport: { ...(before?.value ?? context.viewport) },
    viewportChangedManually: before?.wasChangedManually ?? context.viewportChangedManually,
    dynamicViewVariant: context.dynamicViewVariant,
    walkthroughStepId: context.activeWalkthrough?.stepId ?? null,
    focusedNode: context.focusedNode,
    collapsedFlows: entries(context.collapsedSequenceFlows)
      .filter(([, collapsed]) => collapsed)
      .map(([flowId]) => flowId),
  }
}

/**
 * What is in the middle of the canvas of the diagram with this viewport
 */
export function centerOfViewport(diagram: DiagramActorRef, { x, y, zoom }: ViewportCenter): ViewportCenter {
  const { width, height } = diagram.getSnapshot().context.xystore.getState()
  return {
    x: (width / 2 - x) / zoom,
    y: (height / 2 - y) / zoom,
    zoom,
  }
}

/**
 * The viewport that has the point in the middle of the canvas of the diagram
 */
function viewportOfCenter(diagram: DiagramActorRef, { x, y, zoom }: ViewportCenter): ViewportCenter {
  const { width, height } = diagram.getSnapshot().context.xystore.getState()
  return {
    x: width / 2 - x * zoom,
    y: height / 2 - y * zoom,
    zoom,
  }
}

/**
 * Puts a saved state back on a diagram that just got ready on its view.
 * The variant is not here: the diagram is created with it.
 * The viewport goes first, so that a walkthrough or a focus started after it returns to it.
 */
export function replayDiagramState(diagram: DiagramActorRef, state: DiagramTabState): void {
  for (const flowId of state.collapsedFlows) {
    diagram.send({ type: 'sequence.flow.collapse', flowId })
  }
  if (state.viewportChangedManually) {
    const viewport = state.center ? viewportOfCenter(diagram, state.center) : state.viewport
    diagram.send({ type: 'xyflow.setViewport', viewport, duration: 0 })
    // the user's viewport: the diagram keeps it at once (a walkthrough returns to it), and no fit moves it away
    diagram.send({ type: 'xyflow.viewportMoved', viewport, manually: true })
  }
  for (const event of state.replay ?? []) {
    diagram.send(event)
  }
  // `switch (true)` does not narrow these
  if (state.walkthroughStepId) {
    diagram.send({ type: 'walkthrough.start', stepId: state.walkthroughStepId })
  } else if (state.focusedNode) {
    diagram.send({ type: 'focus.node', nodeId: state.focusedNode })
  }
}

const STORAGE_KEY = 'likec4:next:tabs'

/**
 * The tabs of the shell in the session storage: they live as long as the browser tab, survive a reload,
 * and go with the browser tab when it is duplicated, like the `tab` search parameter
 */
export const SavedTabsStorage = {
  read(): ReadonlyArray<SavedTab> {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (!raw) {
        return []
      }
      const parsed = SavedTabsSchema.safeParse(JSON.parse(raw))
      return parsed.success ? parsed.data.tabs : []
    } catch {
      return []
    }
  },
  write(tabs: ReadonlyArray<SavedTab>): void {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVED_TAB_VERSION, tabs }))
    } catch {
      // storage is full or not available: the tabs are not kept
    }
  },
}
