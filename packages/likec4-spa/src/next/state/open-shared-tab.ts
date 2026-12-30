import type { LikeC4Model } from '@likec4/core/model'
import type { DiagramView, DiffId, Fqn, ProjectId, ViewId } from '@likec4/core/types'
import type { ProjectDiffs } from 'likec4:diffs'
import type { LeftDockSection } from './dock'
import type { SharedTab } from './shared-tab'
import type { DormantTab, ElementSubject, InspectorSubject } from './tab.state'
import { viewTitle } from '@likec4/core/model'
import { type ReadableAtom, atom } from 'nanostores'
import { createProjectDiffsState } from '../../components/model-diff/state'
import { createViewAtoms } from '../../context/atoms'
import { newTabId } from './navigation'
import { encodeSharedTab } from './shared-tab'
import { InspectViewSubject } from './tab.state'

/**
 * A tab of a shared link, on its way from the share route to the shell
 */
export interface PendingSharedTab {
  readonly tab: DormantTab
  readonly section: LeftDockSection
}

// In memory: the share route redirects to the shell in the same page
const pending = new Map<string, PendingSharedTab>()

/**
 * The tab of a shared link the shell is to open with this id, given once
 */
export function takeSharedTab(tabId: string): PendingSharedTab | null {
  const shared = pending.get(tabId) ?? null
  pending.delete(tabId)
  return shared
}

/**
 * What went wrong with the shared link opened last, for the shell to say:
 * - `unreadable`: it is cut or of a later version, only its view is shown;
 * - `outdated`: the model does not have a part of it any more.
 */
export type SharedLinkIssue = 'unreadable' | 'outdated'

export const $sharedLinkIssue = atom<SharedLinkIssue | null>(null)

/**
 * What of a link the model still has. The rest is left out: the link may be older than the model
 */
export function keepKnown(shared: SharedTab, model: LikeC4Model.Layouted, view: DiagramView): SharedTab {
  const nodes = new Set<string>(view.nodes.map(n => n.id))
  // in a dynamic view an edge is a step
  const edges = new Set<string>(view.edges.map(e => e.id))
  // an element only a model diff adds is in the view, not in the model
  const hasElement = (fqn: Fqn) => model.findElement(fqn) !== null || view.nodes.some(n => n.modelRef === fqn)
  const hasSubject = (subject: InspectorSubject): boolean => {
    switch (subject.type) {
      case 'view':
        return true
      case 'edge':
        return edges.has(subject.id)
      case 'element':
        return hasElement(subject.fqn)
      case 'instance':
      case 'deploymentNode':
        return model.deployment.findElement(subject.fqn) !== null
          || view.nodes.some(n => n.deploymentRef === subject.fqn)
    }
  }
  const { inspector, expanded, focused, walkthroughStep, relationships, relationshipDetails: details } = shared
  const hasDetails = details && (
    'edgeId' in details ? edges.has(details.edgeId) : hasElement(details.source) && hasElement(details.target)
  )
  return {
    ...shared,
    inspector: hasSubject(inspector) ? inspector : InspectViewSubject,
    expanded: expanded && hasSubject(expanded) ? expanded : undefined,
    focused: focused && nodes.has(focused) ? focused : undefined,
    walkthroughStep: walkthroughStep && edges.has(walkthroughStep) ? walkthroughStep : undefined,
    selectedNodes: shared.selectedNodes.filter(id => nodes.has(id)),
    selectedEdges: shared.selectedEdges.filter(id => edges.has(id)),
    relationships: relationships && hasElement(relationships.subject) ? relationships : undefined,
    relationshipDetails: hasDetails ? details : undefined,
    // there is nothing to compare without drifts
    comparing: view.drifts && view.drifts.length > 0 ? shared.comparing : undefined,
  }
}

/**
 * The tab of a link, as the shell keeps a tab it has not shown yet
 */
export function sharedToDormant(
  shared: SharedTab,
  { id, projectId, view }: { id: string; projectId: ProjectId; view: DiagramView },
): DormantTab {
  const { selectedNodes, selectedEdges } = shared
  return {
    id,
    projectId,
    viewId: view.id,
    title: viewTitle(view),
    viewType: view._type,
    leftOpen: shared.leftOpen,
    inspectorStartsAs: shared.inspectorAs,
    inspector: shared.inspector,
    relationships: shared.relationships ?? null,
    relationshipDetails: shared.relationshipDetails ?? null,
    // the URL expands the inspector (see `ExpandedSearch`)
    expandedElement: null,
    diagram: {
      // `center` takes its place
      viewport: { x: 0, y: 0, zoom: 1 },
      viewportChangedManually: shared.center !== undefined,
      center: shared.center,
      dynamicViewVariant: shared.dynamic,
      walkthroughStepId: shared.walkthroughStep ?? null,
      focusedNode: shared.focused ?? null,
      collapsedFlows: shared.collapsedFlows,
      selected: selectedNodes.length + selectedEdges.length > 0
        ? { nodes: selectedNodes, edges: selectedEdges }
        : undefined,
      comparing: shared.comparing !== undefined,
    },
  }
}

/**
 * Where the shell shows the tab of a link: what its URL has besides the project and the view
 */
export interface SharedTabUrl {
  readonly tab: string
  readonly dynamic: SharedTab['dynamic']
  readonly diff: DiffId | undefined
  readonly expanded: ElementSubject | undefined
}

/**
 * Prepares the tab of a link for the shell, before the shell starts: selects the model diff and the layout
 * the tab is shown in, and leaves the tab for {@link takeSharedTab}.
 *
 * @returns the URL to go to, `null` if there is no such view
 */
export function prepareSharedTab(link: SharedTab, { projectId, viewId, $model, $diffs }: {
  projectId: ProjectId
  viewId: ViewId
  $model: ReadableAtom<LikeC4Model.Layouted>
  $diffs: ReadableAtom<ProjectDiffs>
}): SharedTabUrl | null {
  const diffs = createProjectDiffsState($diffs)
  const diff = link.diff && $diffs.get().diffs.some(d => d.id === link.diff?.id) ? link.diff : undefined
  diffs.selectDiff(diff?.id ?? null)
  if (diff) {
    diffs.selectCompareMode(diff.mode)
  }

  const viewAtoms = createViewAtoms($model, viewId)
  viewAtoms.setLayoutType('manual')
  const compareView = diffs.$compareView(viewId).get()
  const view = compareView ?? viewAtoms.$view.get()
  if (!view) {
    return null
  }
  const shared = keepKnown(link, $model.get(), view)
  const isWhole = link.diff === diff && encodeSharedTab(shared) === encodeSharedTab(link)
  $sharedLinkIssue.set(isWhole ? null : 'outdated')
  if (shared.comparing) {
    viewAtoms.setLayoutType(shared.comparing)
  }

  const id = newTabId()
  pending.clear()
  pending.set(id, { tab: sharedToDormant(shared, { id, projectId, view }), section: shared.section })
  return {
    tab: id,
    dynamic: shared.dynamic,
    diff: diff?.id,
    expanded: shared.expanded,
  }
}
