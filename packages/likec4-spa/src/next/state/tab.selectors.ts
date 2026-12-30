import type { Fqn } from '@likec4/core/types'
import type { DiagramActorRef, RelationshipDetailsActorRef, RelationshipsBrowserActorRef } from '@likec4/diagram'
import type { InspectorMode } from './dock'
import type { TabSnapshot } from './tab.machine'
import { viewTitle } from '@likec4/core/model'
import {
  type ExpandedElement,
  type InspectorSubject,
  type OpenDoc,
  type RelationshipDetailsState,
  type RelationshipsBrowserState,
  type SavedTab,
  captureDiagramState,
} from './tab.state'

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
    case snapshot.matches({ leftDock: 'walkthrough' }):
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
 * Whether a layer covers the diagram: the relationships browser or the relationship details.
 * It takes the whole shell: the top bar, the left dock and the tools of the diagram hide meanwhile
 */
export function selectIsCovered(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ relationships: 'opened' })
}

/**
 * How the inspector is shown now: the state of its region. A pinned one that is put away (a walkthrough,
 * the relationships over the diagram) is not shown, and an expanded one not under the relationships.
 */
export function selectInspectorMode(snapshot: TabSnapshot): InspectorMode {
  switch (true) {
    case snapshot.matches({ inspector: 'expanded' }):
      return selectIsCovered(snapshot) ? 'closed' : 'expanded'
    case snapshot.matches({ inspector: { docked: 'peek' } }):
      return 'peek'
    case snapshot.matches({ inspector: { docked: { pinned: 'shown' } } }):
      return 'pinned'
    default:
      return 'closed'
  }
}

/**
 * How the inspector was shown last, also while it is closed: it goes away from there, with what it showed
 */
export function selectInspectorShownAs(snapshot: TabSnapshot): Exclude<InspectorMode, 'closed'> {
  return snapshot.context.inspector.shownAs
}

/**
 * Whether the user keeps the inspector pinned in the tab, hidden or not: a new tab starts with it.
 * `null` while it is expanded: it cannot be told then
 */
export function selectInspectorPinned(snapshot: TabSnapshot): boolean | null {
  return snapshot.matches({ inspector: 'expanded' }) ? null : snapshot.matches({ inspector: { docked: 'pinned' } })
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
    expandedElement: snapshot.context.expandedElement,
    doc: snapshot.context.doc,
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
 * The element the inspector is expanded on, `null` while it is a dock
 */
export function selectExpandedElement(snapshot: TabSnapshot): ExpandedElement | null {
  return snapshot.context.expandedElement
}

/**
 * The doc open in the tab, also under the expanded inspector
 */
export function selectOpenDoc(snapshot: TabSnapshot): OpenDoc | null {
  return snapshot.context.doc
}

/**
 * The doc in sight, in place of the diagram: not under the expanded inspector or the relationships
 */
export function selectShownDoc(snapshot: TabSnapshot): OpenDoc | null {
  return snapshot.matches({ inspector: 'expanded' }) || selectIsCovered(snapshot) ? null : snapshot.context.doc
}

/**
 * The element the inspector shows, `null` while it shows the view or a relationship
 */
export function selectInspectedElement(snapshot: TabSnapshot): Fqn | null {
  const { subject } = snapshot.context.inspector
  return subject.type === 'element' ? subject.fqn : null
}

/**
 * Whether the inspector has what it showed before to go back to
 */
export function selectInspectorCanGoBack(snapshot: TabSnapshot): boolean {
  return snapshot.context.inspector.back.length > 0
}

/**
 * What the inspector shows, and whether it can go back
 */
export function selectInspector(snapshot: TabSnapshot): { subject: InspectorSubject; canGoBack: boolean } {
  const { subject, back } = snapshot.context.inspector
  return { subject, canGoBack: back.length > 0 }
}
