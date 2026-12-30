import type { LikeC4Model } from '@likec4/core/model'
import type { DiagramView, Fqn, ProjectId, ViewId } from '@likec4/core/types'
import type { ViewAtoms } from '../../context/atoms'
import type { LikeC4ProjectContextValue } from '../../context/safeCtx'
import type { SharedTab } from './shared-tab'
import type { TabDiff } from './tab.machine.setup'
import type { ElementSubject, InspectorSubject, ReplayedEvent, SavedTab } from './tab.state'
import { deepEqual } from 'fast-equals'
import { atom } from 'nanostores'
import { omit } from 'remeda'
import { $savedTabs, saveTabs } from './saved-tabs'
import { InspectViewSubject } from './tab.state'

/*
 * How a shared link opens:
 * 1. The share route only adds its tab to the saved ones (`saveSharedTab`) and goes to it. It has no model.
 * 2. The shell restores the tab as after a reload, and as it shows the tab, checks it against the model:
 *    the link may be older (`openLinkedTab`).
 */

/**
 * Whether the model does not have a part of the shared link opened last any more, for the shell to say
 */
export const $isSharedLinkOutdated = atom(false)

/**
 * Adds the tab of a link to the saved ones, for the shell to restore it when the URL shows it
 */
export function saveSharedTab(
  shared: SharedTab,
  { id, projectId, viewId }: { id: string; projectId: ProjectId; viewId: ViewId },
): void {
  const tab: SavedTab = {
    ...shared,
    id,
    projectId,
    viewId,
    // a dormant tab shows these two, and this one is shown at once: then it has them of its view
    title: viewId,
    viewType: 'element',
  }
  saveTabs([...$savedTabs.get(), tab])
}

/**
 * Whether the model still has a subject. An element only a model diff adds is in the view, not in the model
 */
function hasSubject(subject: InspectorSubject, model: LikeC4Model.Layouted, view: DiagramView): boolean {
  switch (subject.type) {
    case 'view':
      return true
    case 'edge':
      return view.edges.some(e => e.id === subject.id)
    case 'element':
      return model.findElement(subject.fqn) !== null || view.nodes.some(n => n.modelRef === subject.fqn)
    case 'instance':
    case 'deploymentNode':
      return model.deployment.findElement(subject.fqn) !== null
        || view.nodes.some(n => n.deploymentRef === subject.fqn)
  }
}

/**
 * What of the tab of a link the model still has, the rest is left out. A tab that is whole comes back equal
 */
export function keepKnown(tab: SavedTab, model: LikeC4Model.Layouted, view: DiagramView): SavedTab {
  const nodes = new Set<string>(view.nodes.map(n => n.id))
  // in a dynamic view an edge is a step
  const edges = new Set<string>(view.edges.map(e => e.id))
  const hasElement = (fqn: Fqn) => hasSubject({ type: 'element', fqn }, model, view)
  // there is nothing to compare without drifts
  const canCompare = (view.drifts?.length ?? 0) > 0

  const { diagram, link, relationships, relationshipDetails: details } = tab
  const { focusedNode, walkthroughStepId } = diagram
  const hasDetails = details && (
    'edgeId' in details ? edges.has(details.edgeId) : hasElement(details.source) && hasElement(details.target)
  )
  const replay = diagram.replay?.flatMap((event): ReplayedEvent[] => {
    switch (event.type) {
      case 'compare.start':
        return canCompare ? [event] : []
      case 'xyflow.select': {
        const known = {
          ...event,
          nodes: event.nodes.filter(id => nodes.has(id)),
          edges: event.edges.filter(id => edges.has(id)),
        }
        return known.nodes.length + known.edges.length > 0 ? [known] : []
      }
    }
  })
  return {
    ...tab,
    inspector: hasSubject(tab.inspector, model, view) ? tab.inspector : InspectViewSubject,
    relationships: relationships && hasElement(relationships.subject) ? relationships : null,
    relationshipDetails: hasDetails ? details : null,
    link: link && !canCompare ? omit(link, ['comparing']) : link,
    diagram: {
      ...diagram,
      focusedNode: focusedNode && nodes.has(focusedNode) ? focusedNode : null,
      walkthroughStepId: walkthroughStepId && edges.has(walkthroughStepId) ? walkthroughStepId : null,
      ...replay && { replay },
    },
  }
}

/**
 * What the shell shows the tab of a link with
 */
export interface OpenedLinkedTab {
  readonly tab: SavedTab
  /** The view, with the model diff and in the layout of the link */
  readonly view: DiagramView
  readonly diff: TabDiff | null
  readonly expanded: ElementSubject | null
}

/**
 * Gets the tab of a link ready as the shell shows it the first time: selects the model diff and the layout it is
 * shown in, leaves out of it what the model does not have any more, and says so (see {@link $isSharedLinkOutdated}).
 *
 * @param expanded what the URL has the inspector expanded on
 */
export function openLinkedTab(
  { tab, view: shownView, expanded, project, viewAtoms }: {
    tab: SavedTab
    /** The view as it is shown now */
    view: DiagramView
    expanded: ElementSubject | null
    project: Pick<
      LikeC4ProjectContextValue,
      '$model' | '$compareView' | '$diffState' | 'selectDiff' | 'selectCompareMode'
    >
    viewAtoms: Pick<ViewAtoms, 'viewId' | '$view' | 'setLayoutType'>
  },
): OpenedLinkedTab {
  const diff = tab.link?.diff
  viewAtoms.setLayoutType('manual')
  // a view that is only in the model diff selected now stays with it
  if (diff || viewAtoms.$view.get()) {
    project.selectDiff(diff?.id ?? null)
  }
  if (diff) {
    project.selectCompareMode(diff.mode)
  }
  const $compareView = project.$compareView(viewAtoms.viewId)
  const currentView = () => $compareView.get() ?? viewAtoms.$view.get() ?? shownView

  const model = project.$model.get()
  const known = keepKnown(tab, model, currentView())
  const knownExpanded = expanded && hasSubject(expanded, model, currentView()) ? expanded : null
  if (known.link?.comparing) {
    viewAtoms.setLayoutType(known.link.comparing)
  }

  // `null` if the project has no such diff
  const { diffId } = project.$diffState.get()
  const isWhole = (!diff || diff.id === diffId) && knownExpanded === expanded && deepEqual(known, tab)
  $isSharedLinkOutdated.set(!isWhole)
  return {
    tab: known,
    view: currentView(),
    diff: diffId ? { id: diffId, isCompareView: $compareView.get() !== null } : null,
    expanded: knownExpanded,
  }
}
