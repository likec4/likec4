import type { BBox, ProjectId } from '@likec4/core'
import type { LayoutedProjectsView } from '@likec4/core/compute-view'
import type { ProjectsMapTypes } from './types'
import { invariant, nonNullable } from '@likec4/core'
import { Base } from '@likec4/diagram/custom'
import { type EdgeChange, type NodeChange, applyEdgeChanges, applyNodeChanges } from '@xyflow/react'
import {
  type DerivedOverview,
  type OverviewBundle,
  type OverviewFilter,
  type OverviewHighlight,
  absoluteBoundsOf,
  deriveOverview,
  focusFrameFilter,
  noOverviewFilter,
  visibleBoundsOf,
} from './derive'
import { layoutedProjectsViewToXYFlow } from './layouted-to-xyflow'

type Node = ProjectsMapTypes.Node
type Edge = ProjectsMapTypes.Edge

export const DefaultFitDuration = 450

export interface ProjectsMapState {
  readonly view: LayoutedProjectsView
  /** Nodes with the reader's filter applied. Hidden nodes stay in the list. */
  readonly xynodes: Node[]
  readonly xyedges: Edge[]
  readonly filter: OverviewFilter
  /** Edge bundles between top-level frames, among the visible edges */
  readonly bundles: ReadonlyArray<OverviewBundle>
  /** Set after the reader opens a project. The map ignores input until the page changes. */
  readonly navigating: boolean
}

/**
 * Side effects of a transition. The view runs them after the state is updated.
 */
export type MapEffect =
  | { readonly type: 'fit'; readonly bounds: BBox; readonly duration: number }
  | { readonly type: 'navigate'; readonly nodeId: string; readonly projectId: ProjectId; readonly target: BBox }

export type MapAction =
  | { readonly type: 'view.update'; readonly view: LayoutedProjectsView }
  | { readonly type: 'nodes.change'; readonly changes: NodeChange<Node>[] }
  | { readonly type: 'edges.change'; readonly changes: EdgeChange<Edge>[] }
  | { readonly type: 'node.hover'; readonly nodeId: string; readonly hovered: boolean }
  | { readonly type: 'edge.hover'; readonly edgeId: string; readonly hovered: boolean }
  | { readonly type: 'node.click'; readonly node: Node }
  | { readonly type: 'node.navigate'; readonly nodeId: string }
  | { readonly type: 'pane.click' }
  | { readonly type: 'fit'; readonly duration?: number | undefined }
  | { readonly type: 'group.toggle'; readonly frameId: string }
  | { readonly type: 'group.showAll' }
  | { readonly type: 'bundle.toggle'; readonly key: string }
  | { readonly type: 'frame.focus'; readonly frameId: string }
  | { readonly type: 'frame.back' }
  | { readonly type: 'project.focus'; readonly nodeId: string }
  | { readonly type: 'highlight.set'; readonly highlight: NonNullable<OverviewHighlight> }
  | { readonly type: 'highlight.clear' }

export interface MapTransition {
  readonly state: ProjectsMapState
  readonly effects: ReadonlyArray<MapEffect>
}

export function createMapState(view: LayoutedProjectsView): ProjectsMapState {
  return updateView({
    view,
    xynodes: [],
    xyedges: [],
    filter: noOverviewFilter,
    bundles: [],
    navigating: false,
  }, view)
}

/**
 * Applies one action to the map state. Returns the next state and the effects to run.
 * Input is ignored while the map navigates to a project.
 */
export function transition(state: ProjectsMapState, action: MapAction): MapTransition {
  if (state.navigating) {
    return { state, effects: [] }
  }
  switch (action.type) {
    case 'view.update':
      return { state: updateView(state, action.view), effects: [] }
    case 'nodes.change':
      return { state: { ...state, xynodes: applyNodeChanges(action.changes, state.xynodes) }, effects: [] }
    case 'edges.change':
      return { state: { ...state, xyedges: applyEdgeChanges(action.changes, state.xyedges) }, effects: [] }
    case 'node.hover':
      return { state: setNodeHovered(state, action.nodeId, action.hovered), effects: [] }
    case 'edge.hover':
      return { state: setEdgeHovered(state, action.edgeId, action.hovered), effects: [] }
    case 'node.click':
      return action.node.selected === true && action.node.type === 'project'
        ? navigateTo(state, action.node.id)
        : { state, effects: [] }
    case 'node.navigate':
      return navigateTo(state, action.nodeId)
    case 'pane.click':
      return { state: updateFilter(state, filter => ({ ...filter, highlight: null })), effects: [] }
    case 'fit':
      return { state, effects: [fitVisible(state, action.duration)] }
    case 'group.toggle':
      return {
        state: updateFilter(state, filter => ({
          ...filter,
          hiddenGroups: toggleKey(filter.hiddenGroups, action.frameId),
        })),
        effects: [],
      }
    case 'bundle.toggle':
      return { state: toggleBundle(state, action.key), effects: [] }
    case 'group.showAll': {
      const next = updateFilter(state, () => noOverviewFilter)
      return { state: next, effects: [fitVisible(next)] }
    }
    case 'frame.focus': {
      const next = updateFilter(state, (filter, nodes) => focusFrameFilter(nodes, filter, action.frameId))
      return { state: next, effects: [fitTo(next, action.frameId)] }
    }
    case 'frame.back': {
      const next = updateFilter(state, filter => ({ ...filter, focusFrame: null }))
      return { state: next, effects: [fitVisible(next)] }
    }
    case 'project.focus': {
      const next = updateFilter(state, filter => ({
        ...filter,
        highlight: { kind: 'project', nodeId: action.nodeId },
      }))
      return { state: next, effects: [fitTo(next, action.nodeId)] }
    }
    case 'highlight.set':
      return { state: updateFilter(state, filter => ({ ...filter, highlight: action.highlight })), effects: [] }
    case 'highlight.clear':
      return { state: updateFilter(state, filter => ({ ...filter, highlight: null })), effects: [] }
  }
}

function updateView(state: ProjectsMapState, view: LayoutedProjectsView): ProjectsMapState {
  const { xynodes, xyedges } = layoutedProjectsViewToXYFlow(view)
  return withFilter({ ...state, view }, { nodes: xynodes, edges: xyedges, filter: noOverviewFilter })
}

function withFilter(
  state: ProjectsMapState,
  input: {
    nodes: ReadonlyArray<Node>
    edges: ReadonlyArray<Edge>
    filter: OverviewFilter
  },
): ProjectsMapState {
  const derived = deriveOverview(input.nodes, input.edges, input.filter)
  if (!isHighlightShown(input.filter.highlight, derived)) {
    return withFilter(state, { ...input, filter: { ...input.filter, highlight: null } })
  }
  return {
    ...state,
    filter: input.filter,
    xynodes: derived.nodes,
    xyedges: derived.edges,
    bundles: derived.bundles,
  }
}

/**
 * Derives the visible nodes and edges from the current ones, so xyflow changes (selection, dimensions) survive.
 */
function updateFilter(
  state: ProjectsMapState,
  update: (filter: OverviewFilter, nodes: ReadonlyArray<Node>) => OverviewFilter,
): ProjectsMapState {
  return withFilter(state, {
    nodes: state.xynodes,
    edges: state.xyedges,
    filter: update(state.filter, state.xynodes),
  })
}

/**
 * A highlight stays only while its project or bundle is shown. Hiding a frame can remove its target.
 */
function isHighlightShown(highlight: OverviewHighlight, derived: DerivedOverview): boolean {
  if (highlight === null) {
    return true
  }
  switch (highlight.kind) {
    case 'project':
      return derived.nodes.some(node => node.id === highlight.nodeId && !node.hidden)
    case 'bundle':
      return derived.bundles.some(bundle => bundle.key === highlight.key && !bundle.hidden)
  }
}

function toggleBundle(state: ProjectsMapState, key: string): ProjectsMapState {
  return updateFilter(state, filter => {
    const highlightedHere = filter.highlight?.kind === 'bundle' && filter.highlight.key === key
    return {
      ...filter,
      hiddenBundles: toggleKey(filter.hiddenBundles, key),
      highlight: highlightedHere ? null : filter.highlight,
    }
  })
}

function toggleKey(keys: ReadonlyArray<string>, key: string): string[] {
  return keys.includes(key) ? keys.filter(item => item !== key) : [...keys, key]
}

function setNodeHovered(state: ProjectsMapState, nodeId: string, hovered: boolean): ProjectsMapState {
  return {
    ...state,
    xynodes: state.xynodes.map(node => node.id === nodeId ? Base.setHovered(node, hovered) : node),
  }
}

function setEdgeHovered(state: ProjectsMapState, edgeId: string, hovered: boolean): ProjectsMapState {
  return {
    ...state,
    xyedges: state.xyedges.map(edge => edge.id === edgeId ? Base.setHovered(edge, hovered) : edge),
  }
}

function navigateTo(state: ProjectsMapState, nodeId: string): MapTransition {
  const node = nonNullable(state.xynodes.find(item => item.id === nodeId), `Node ${nodeId} not found`)
  invariant(node.type === 'project', 'Only a project can be opened from the overview')
  return {
    state: { ...state, navigating: true, xyedges: [] },
    effects: [{
      type: 'navigate',
      nodeId,
      projectId: node.data.projectId,
      target: absoluteBoundsOf(state.xynodes, nodeId),
    }],
  }
}

function fitVisible(state: ProjectsMapState, duration?: number | undefined): MapEffect {
  return {
    type: 'fit',
    bounds: visibleBoundsOf(state.xynodes) ?? state.view.bounds,
    duration: duration ?? DefaultFitDuration,
  }
}

function fitTo(state: ProjectsMapState, nodeId: string): MapEffect {
  return {
    type: 'fit',
    bounds: absoluteBoundsOf(state.xynodes, nodeId),
    duration: DefaultFitDuration,
  }
}
