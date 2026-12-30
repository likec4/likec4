// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type {
  DiagramEdge,
  DiagramNode,
  DiagramView,
  DynamicViewDisplayVariant,
  EdgeId,
  Fqn,
  LayoutedDynamicView,
  LayoutType,
  NodeId,
  NodeNotation as ElementNotation,
  ProjectId,
  StepPath,
  ViewChange,
  ViewId,
  WhereOperator,
} from '@likec4/core/types'
import type { EdgeChange, NodeChange, Rect, Viewport } from '@xyflow/system'
import type { MouseEvent } from 'react'
import type { PartialDeep } from 'type-fest'
import type { XYFlowInstance, XYStoreApi } from '../../hooks/useXYFlow'
import type { OpenSourceParams, RelationshipBrowserScope, ViewPaddings } from '../../LikeC4Diagram.props'
import type { DetailsSubject } from '../../overlays/element-details/subject'
import type { Types } from '../types'
import type { AlignmentMode } from './aligners'
import type { DistributionMode } from './distributors'
import { isDynamicView } from '@likec4/core'
import { BBox } from '@likec4/core/geometry'
import { isTruthy, mapValues } from 'remeda'
import {
  type ActorRefFromLogic,
  type StateMachine,
  type StateValue,
  assertEvent,
  setup,
} from 'xstate'
import { and, not, or, stateIn } from 'xstate/guards'
import { MaxZoom, MinZoom } from '../../base'
import { type EnabledFeatures, type TogglableFeature, DefaultFeatures } from '../../context/DiagramFeatures'
import { editorActorLogic } from '../../editor/actor/machine'
import { navigationPanelActorLogic } from '../../navigationpanel/actor'
import { overlaysActorLogic } from '../../overlays/overlaysActor'
import { searchActorLogic } from '../../search/searchActor'
import { defineActors } from '../../utils/defineActors'
import { convertToXYFlow } from '../convert-to-xyflow'
import { type HotKeyEvent, hotkeyActorLogic } from './hotkeyActor'
import { type MediaPrintEvent, mediaPrintActorLogic } from './mediaPrintActor'
import { DiagramToggledFeaturesPersistence, WalkthroughPanelWidthPersistence } from './persistence'

/**
 * Display variant for element views: plain boxes-and-lines diagram, or a compact graph
 * of circles (topology-focused, akin to Structurizr's "Explore" graph view).
 * Client-side only - not persisted, no DSL/grammar impact.
 */
export type ElementViewDisplayVariant = 'diagram' | 'graph'

/**
 * Navigation history entry represents a current view state,
 * including viewport, focused node, dynamic view variant, etc.
 */
export interface NavigationHistoryEntry {
  viewId: ViewId
  viewport: Viewport
  viewportChangedManually: boolean
  viewportBefore?: null | {
    wasChangedManually: boolean
    value: Viewport
  }
  // Focused node in the view, if any
  focusedNode?: NodeId | null
  // If Dynamic View
  dynamicViewVariant?: DynamicViewDisplayVariant | null
  // If there was an active walkthrough
  activeWalkthrough?: null | StepPath
}

export type ResizeMode = 'Width' | 'Height'

export interface NavigationHistory {
  history: ReadonlyArray<NavigationHistoryEntry>
  currentIndex: number
}

export interface Input {
  view: DiagramView
  /**
   * Project the view belongs to
   * @default 'default'
   */
  projectId?: ProjectId | undefined
  zoomable: boolean
  pannable: boolean
  fitView?: boolean | undefined
  initialZoom?: number | undefined
  minZoom?: number | undefined
  maxZoom?: number | undefined
  nodesDraggable: boolean
  nodesSelectable: boolean
  fitViewPadding: ViewPaddings
  where: WhereOperator | null
  dynamicViewVariant?: DynamicViewDisplayVariant | undefined
  relationshipBrowserScope?: RelationshipBrowserScope | undefined
  features?: EnabledFeatures
  toggledFeatures?: ToggledFeatures
}

export type ToggledFeatures = {
  [P in `enable${TogglableFeature}`]?: boolean
}

export interface Context extends Input {
  projectId: ProjectId
  relationshipBrowserScope: RelationshipBrowserScope
  xynodes: Types.Node[]
  xyedges: Types.Edge[]
  features: EnabledFeatures
  // This is used to override features from props
  toggledFeatures: ToggledFeatures
  initialized: {
    xydata: boolean
    xyflow: boolean
  }
  viewport: Viewport
  viewportChangedManually: boolean
  /**
   * Viewport before entering focus mode, walkthrough or printing
   */
  viewportBefore: null | {
    wasChangedManually: boolean
    value: Viewport
  }

  viewportOnManualLayout: null | Viewport
  viewportOnAutoLayout: null | Viewport

  lastOnNavigate: null | {
    fromView: ViewId
    toView: ViewId
    fromNode: NodeId | null
    focusOnElement?: Fqn | null
    focusOnNode?: NodeId | null
  }
  navigationHistory: NavigationHistory
  lastClickedNode: null | {
    id: NodeId
    clicks: number
    timestamp: number
  }
  /**
   * Ids of selected nodes, in the order they were selected
   */
  nodeSelectionOrder: ReadonlyArray<string>
  focusedNode: NodeId | null
  autoUnfocusTimer: boolean
  activeElementDetails: null | {
    fqn: Fqn
    fromNode: NodeId | null
    // internal xyflow node rect
    nodeRect?: Rect | null
    // in screen coordinates
    nodeRectScreen?: Rect | null
  }

  /**
   * Set by `canvas.attach`. The machine enters `ready` only with a canvas (checked on entry),
   * so inside `ready` and its children both are always set and live. Before the first attach
   * they hold `notInitialized`; in `detached` they keep the last canvas, which must not be used.
   */
  xystore: XYStoreApi
  xyflow: XYFlowInstance

  // If Dynamic View
  dynamicViewVariant: DynamicViewDisplayVariant
  // If Element View
  elementViewVariant: ElementViewDisplayVariant
  activeWalkthrough: null | {
    stepId: StepPath
    activeFlow: StepPath | null
    outlinePanelWidth: number
  }
  /**
   * Outline panel width the user resized to, persisted in localStorage.
   * `null` if never resized, the default width is used then.
   */
  walkthroughPanelWidth: number | null
  collapsedSequenceFlows: {
    [flowId: StepPath]: boolean
  }

  minZoom: number
  maxZoom: number
}

/**
 * Placeholder for `xyflow` and `xystore` before `canvas.attach` and after `destroy`.
 * Typed as never, so the context stays non-null for the code inside `ready`.
 */
export const notInitialized: never = null as never

/**
 * The context of a new diagram: its nodes and edges are those of its view already,
 * it waits only for its canvas (`canvas.attach`)
 */
export function Context({ input }: { input: Input }): Context {
  const dynamicViewVariant = input.dynamicViewVariant ?? (
    input.view._type === 'dynamic' ? input.view.variant : 'diagram'
  ) ?? 'diagram'
  const where = input.where ?? null
  const { xynodes, xyedges } = convertToXYFlow({
    view: input.view,
    currentViewId: input.view.id,
    dynamicViewVariant,
    elementViewVariant: 'diagram',
    where,
    collapsedSequenceFlows: {},
  })
  return {
    ...input,
    where,
    projectId: input.projectId ?? 'default' as ProjectId,
    fitView: input.fitView ?? true,
    relationshipBrowserScope: input.relationshipBrowserScope ?? 'view',
    xynodes,
    xyedges,
    features: {
      ...DefaultFeatures,
      ...input.features,
    },
    toggledFeatures: input.toggledFeatures ?? DiagramToggledFeaturesPersistence.read() ?? {
      enableReadOnly: true,
    },
    initialized: {
      xydata: true,
      xyflow: false,
    },
    viewportChangedManually: false,
    lastOnNavigate: null,
    lastClickedNode: null,
    nodeSelectionOrder: [],
    focusedNode: null,
    autoUnfocusTimer: false,
    activeElementDetails: null,
    viewportBefore: null,
    viewportOnManualLayout: null,
    viewportOnAutoLayout: null,
    navigationHistory: {
      currentIndex: 0,
      history: [],
    },
    viewport: { x: 0, y: 0, zoom: 1 },
    xyflow: notInitialized,
    xystore: notInitialized,
    dynamicViewVariant,
    elementViewVariant: 'diagram',
    activeWalkthrough: null,
    walkthroughPanelWidth: WalkthroughPanelWidthPersistence.read(),
    collapsedSequenceFlows: {},
    minZoom: input.minZoom ?? MinZoom,
    maxZoom: input.maxZoom ?? MaxZoom,
  }
}

export type Events =
  | HotKeyEvent
  | MediaPrintEvent
  | { type: 'canvas.attach'; instance: XYFlowInstance; xystore: XYStoreApi }
  | { type: 'canvas.detach' }
  | { type: 'xyflow.applyChanges'; edges?: EdgeChange<Types.Edge>[]; nodes?: NodeChange<Types.Node>[] }
  | { type: 'xyflow.viewportMoved'; viewport: Viewport; manually: boolean }
  | { type: 'xyflow.nodeClick'; node: Types.Node }
  | { type: 'xyflow.edgeClick'; edge: Types.Edge }
  | { type: 'xyflow.edgeDoubleClick'; edge: Types.Edge }
  | { type: 'xyflow.paneClick' }
  | { type: 'xyflow.paneDblClick' }
  | { type: 'xyflow.resized' }
  | { type: 'xyflow.nodeMouseEnter'; node: Types.Node | NodeId }
  | { type: 'xyflow.nodeMouseLeave'; node: Types.Node | NodeId }
  | { type: 'xyflow.edgeMouseEnter'; edge: Types.Edge; event: MouseEvent }
  | { type: 'xyflow.edgeMouseLeave'; edge: Types.Edge; event: MouseEvent }
  | { type: 'xyflow.fitDiagram'; duration?: number; bounds?: BBox }
  | { type: 'xyflow.setViewport'; duration?: number; viewport: Viewport }
  | { type: 'xyflow.centerViewport'; nodeId: NodeId; duration?: number }
  | { type: 'xyflow.centerViewport'; edgeId: EdgeId; duration?: number }
  | { type: 'xyflow.resetSelection' }
  | { type: 'xyflow.select'; nodes?: NodeId[] | undefined; edges?: EdgeId[] | undefined }
  | { type: 'update.nodeData'; nodeId: NodeId; data: PartialDeep<Types.NodeData> }
  | { type: 'update.edgeData'; edgeId: EdgeId; data: PartialDeep<Types.EdgeData> }
  | {
    type: 'update.view'
    view: DiagramView
    projectId?: ProjectId | undefined
    source?: 'editor' | 'external'
  }
  | {
    // Same as 'update.view', but with XYFlow nodes and edges
    type: 'update.view'
    view: DiagramView
    source?: 'editor' | 'external'
    projectId?: ProjectId | undefined
    xynodes: Types.Node[]
    xyedges: Types.Edge[]
  }
  | { type: 'update.view-bounds'; bounds: BBox }
  | {
    type: 'update.inputs'
    inputs: Partial<Omit<Input, 'view' | 'xystore' | 'dynamicViewVariant' | 'features' | 'projectId'>>
  }
  | { type: 'update.features'; features: EnabledFeatures }
  | ({ type: 'open.source' } & OpenSourceParams)
  | { type: 'open.nodeDetails'; target: NodeId | DetailsSubject; fromNode?: NodeId | undefined }
  | { type: 'open.relationshipDetails'; params: { edgeId: EdgeId } | { source: Fqn; target: Fqn } }
  | { type: 'open.relationshipsBrowser'; fqn: Fqn; scope?: RelationshipBrowserScope | undefined }
  | { type: 'open.search'; search?: string }
  // | { type: 'close.overlay' }
  | {
    type: 'navigate.to'
    viewId: ViewId
    fromNode?: NodeId | undefined
    focusOnElement?: Fqn | undefined
    focusOnNode?: NodeId | undefined
    projectId?: ProjectId | undefined
  }
  | { type: 'navigate.back' }
  | { type: 'navigate.forward' }
  | { type: 'layout.align'; mode: AlignmentMode }
  | { type: 'layout.distribute'; mode: DistributionMode }
  | { type: 'layout.resize'; mode: ResizeMode }
  | { type: 'layout.resetEdgeControlPoints' }
  | { type: 'layout.resetManualLayout' }
  | {
    type: 'focus.node'
    nodeId: NodeId
    autoUnfocus?: boolean
    /** Where to return after, when the camera is still on its way there (by default, where it is now) */
    returnTo?: Viewport
  }
  | { type: 'focus.autoUnfocus' }
  | { type: 'switch.dynamicViewVariant'; variant: DynamicViewDisplayVariant }
  | { type: 'switch.elementViewVariant'; variant: ElementViewDisplayVariant }
  | {
    type: 'walkthrough.start'
    stepId?: StepPath | undefined
    /** As of `focus.node` */
    returnTo?: Viewport
  }
  | { type: 'walkthrough.step'; direction: 'next' | 'prev'; stepId?: never }
  | { type: 'walkthrough.step'; stepId: StepPath; direction?: never }
  | { type: 'walkthrough.end' }
  | { type: 'walkthrough.resizePanel'; width: number }
  | { type: 'compare.start' }
  | { type: 'compare.end' }
  | { type: 'sequence.flow.collapse'; flowId: StepPath }
  | { type: 'sequence.flow.expand'; flowId: StepPath }
  | { type: 'sequence.flow.toggle'; flowId: StepPath }
  | { type: 'sequence.walkthrough.end' }
  | { type: 'highlight.node'; nodeId: NodeId }
  | { type: 'highlight.edge'; edgeId: EdgeId }
  | { type: 'unhighlight.all' }
  | { type: 'notations.highlight'; notation: ElementNotation; kind?: string }
  | { type: 'notations.unhighlight' }
  | { type: 'tag.highlight'; tag: string }
  | { type: 'tag.unhighlight' }
  | { type: 'toggle.feature'; feature: TogglableFeature; forceValue?: boolean }
  | { type: 'trigger.change'; change: ViewChange }
  | { type: 'emit.onLayoutTypeChange'; layoutType: LayoutType }
  | { type: 'destroy' }

export type EmittedEvents =
  | { type: 'initialized'; instance: XYFlowInstance }
  | { type: 'navigateTo'; viewId: ViewId; projectId: ProjectId }
  | { type: 'openSource'; params: OpenSourceParams }
  | { type: 'paneClick' }
  | { type: 'paneDblClick' }
  | { type: 'nodeClick'; node: DiagramNode; xynode: Types.Node }
  | { type: 'edgeClick'; edge: DiagramEdge; xyedge: Types.Edge }
  | { type: 'edgeMouseEnter'; edge: Types.Edge; event: MouseEvent }
  | { type: 'edgeMouseLeave'; edge: Types.Edge; event: MouseEvent }
  | { type: 'walkthroughStarted'; edge: Types.Edge }
  | { type: 'walkthroughStep'; edge: Types.Edge; stepId: StepPath }
  | { type: 'walkthroughStopped' }
  /**
   * The diagram started to compare its manual layout with the latest auto layout
   * (not again when it comes back to comparing after a canvas detach)
   */
  | { type: 'comparingStarted' }
  /**
   * The diagram stopped comparing layouts (not when it leaves comparing for a canvas detach)
   */
  | { type: 'comparingStopped' }
  | { type: 'onLayoutTypeChange'; layoutType: LayoutType }
  /**
   * The relationships browser is asked for. It opens in the overlay as well, unless the host shows it
   * (see {@link OverridableGuards})
   */
  | { type: 'openRelationshipsBrowser'; fqn: Fqn; scope: RelationshipBrowserScope; viewId: ViewId }
  /**
   * The details of the relationships of an edge, or between two elements, are asked for.
   * They open in the overlay as well, unless the host shows them (see {@link OverridableGuards})
   */
  | {
    type: 'openRelationshipDetails'
    params: { edgeId: EdgeId } | { source: Fqn; target: Fqn }
    viewId: ViewId
  }
  /**
   * The details of an element (or a deployment node) are asked for. They open in the overlay as well,
   * unless the host shows them (see {@link OverridableGuards})
   */
  | { type: 'openElementDetails'; subject: DetailsSubject; viewId: ViewId }
  /**
   * The search is asked for, with what to search (a tag `#name`, `kind:name`, `meta:key=value` or text).
   * Emitted whether the search of the diagram is enabled or not: a host with its own search opens it.
   */
  | { type: 'openSearch'; search: string; viewId: ViewId }

/**
 * Guards a host may override with `provide`, on the logic it creates its diagram actors with
 */
export type OverridableGuards =
  /**
   * Whether the relationships browser opens in the overlay of the diagram (the default).
   * The diagram emits `openRelationshipsBrowser` either way: returning `false`, the host shows it.
   */
  | { type: 'relationshipsBrowser: in overlay'; params: unknown }
  /**
   * Whether the relationship details open in the overlay of the diagram (the default).
   * The diagram emits `openRelationshipDetails` either way: returning `false`, the host shows them.
   */
  | { type: 'relationshipDetails: in overlay'; params: unknown }
  /**
   * Whether the details of `subject` open in the overlay of the diagram (the default).
   * The diagram emits `openElementDetails` either way: returning `false`, the host shows them.
   */
  | { type: 'elementDetails: in overlay'; params: ElementDetailsGuardParams }

export type OverridableActions = {
  type: 'persistToggledFeatures'
  params: unknown
}

/**
 * Params of the guard `elementDetails: in overlay`: what the details are of
 */
export type ElementDetailsGuardParams = { subject: DetailsSubject }

export type ActionArg = { context: Context; event: Events }

/**
 * Tag of the `ready.comparing` state (comparing manual layout with the latest auto layout)
 */
export const ComparingTag = 'comparing'

/**
 * Minimal snapshot shape required to derive runtime features
 */
export type DiagramSnapshotLike = {
  context: Context
  hasTag(tag: string): boolean
}

/**
 * Returns true if the diagram is in `ready.comparing` state
 */
export const isComparingLayouts = (snapshot: Pick<DiagramSnapshotLike, 'hasTag'>): boolean =>
  snapshot.hasTag(ComparingTag)

/**
 * Readonly mode is enabled when:
 * - Global `features.enableReadOnly` is true (even if toggled off at runtime)
 * OR
 * - Runtime feature `ReadOnly` is toggled on
 * OR
 * - There is an active walkthrough
 * OR
 * - Comparing layouts, and auto layout is active
 */
const isReadOnlyContext = (context: Context, isComparing: boolean): boolean =>
  context.features.enableReadOnly
  || !context.features.enableEditor
  || (context.toggledFeatures.enableReadOnly ?? false)
  // Active walkthrough forces readonly
  || isTruthy(context.activeWalkthrough)
  // Comparing with auto layout enforces readonly
  || (isComparing && context.view._layout === 'auto')

/**
 * Derives runtime features (toggled features combined with the state of the diagram)
 */
export const deriveToggledFeatures = (snapshot: DiagramSnapshotLike): Required<ToggledFeatures> => ({
  enableReadOnly: isReadOnlyContext(snapshot.context, isComparingLayouts(snapshot)),
})

/**
 * The edit toggle of the diagram (lock / unlock), for the navigation panel or a host with its own controls:
 * - `available`: there is an editor, and no walkthrough runs
 * - `disabled`: editing makes no sense now (comparing with the auto layout, the graph of an element view)
 * - `editing`: the toggle is on (not read-only)
 */
export const selectEditToggle = (snapshot: DiagramSnapshotLike): {
  available: boolean
  disabled: boolean
  editing: boolean
} => {
  const ctx = snapshot.context
  return {
    available: ctx.features.enableEditor && !ctx.features.enableReadOnly && !isTruthy(ctx.activeWalkthrough),
    disabled: (isComparingLayouts(snapshot) && ctx.view._layout === 'auto')
      || (ctx.view._type === 'element' && ctx.elementViewVariant === 'graph'),
    editing: !(ctx.toggledFeatures.enableReadOnly ?? false),
  }
}

/**
 * Returns true if comparing layouts is possible:
 * feature is enabled, view is layouted and has drifts
 */
export const canCompareLayouts = (context: Context): boolean =>
  context.features.enableCompareWithLatest
  && isTruthy(context.view._layout)
  && !!context.view.drifts
  && context.view.drifts.length > 0

/**
 * Returns true if a dynamic view walkthrough is running (in any variant).
 * The step outline then covers the left side of the canvas.
 */
export function isActiveWalkthrough(
  context: Context,
): context is Context & {
  view: LayoutedDynamicView
  activeWalkthrough: NonNullable<Context['activeWalkthrough']>
} {
  return isDynamicView(context.view) && !!context.activeWalkthrough
}

export const targetState = {
  idle: '#idle',
  focused: '#focused',
  walkthrough: '#walkthrough',
  printing: '#printing',
  comparing: '#comparing',
  navigating: '#navigating',
  detached: '#detached',
  /**
   * Deep history of `ready`: where the canvas left it
   */
  readyHistory: '#readyHistory',
}

/**
 * Whether a state is being left because the canvas detaches (`canvas.detach`).
 * The machine then waits in `detached` and comes back to where it was through {@link targetState.readyHistory},
 * so exit actions that end a session (walkthrough, focus, comparing) skip their teardown for it,
 * and only release what needs the canvas or the document (hotkeys, fit timers).
 */
export const isCanvasDetach = (event: { type: string }): boolean => event.type === 'canvas.detach'

type GuardArgs = { context: Context; event: Events }

/**
 * Guard: diagram is readonly (see {@link isReadOnlyContext}).
 * Uses `stateIn` to check if comparing layouts, as guards don't have access to the state value.
 */
const isReadOnly = or([
  ({ context }: GuardArgs) => isReadOnlyContext(context, false),
  and([
    stateIn(targetState.comparing),
    ({ context }: GuardArgs) => context.view._layout === 'auto',
  ]),
])

const isSameViewUpdate = ({ context, event }: GuardArgs) => {
  if (event.type === 'update.view') {
    const projectId = event.projectId ?? context.projectId
    return context.view.id === event.view.id && context.projectId === projectId
  }
  if (event.type === 'navigate.to') {
    const projectId = event.projectId ?? context.projectId
    return context.view.id === event.viewId && context.projectId === projectId
  }
  return false
}

const actors = defineActors({
  hotkey: hotkeyActorLogic,
  // Overlays actor manages overlay-related state and interactions
  overlays: overlaysActorLogic,
  // Search actor handles search functionality
  search: searchActorLogic,
  // Media print actor manages print-related state
  mediaPrint: mediaPrintActorLogic,
  // Editor actor manages editor-related state and interactions
  editor: editorActorLogic,
  // Navigation panel actor manages navigation panel state and interactions
  navigationPanel: navigationPanelActorLogic,
})

export const machine = setup({
  types: {
    context: {} as Context,
    input: {} as Input,
    children: {} as {
      [K in keyof typeof actors]: K
    },
    events: {} as Events,
    emitted: {} as EmittedEvents,
  },
  actors,
  actions: {
    /**
     * Keeps the user's toggles (not the forced ones, like read-only while comparing with the auto layout)
     */
    persistToggledFeatures: ({ context }) => {
      DiagramToggledFeaturesPersistence.write(context.toggledFeatures)
    },
  },
  guards: {
    'isReady': ({ context }) => context.initialized.xydata && context.initialized.xyflow,
    'enabled: Editor': ({ context }) => context.features.enableEditor,
    'enabled: FitView': ({ context }) => context.features.enableFitView,
    'enabled: FocusMode': and([
      ({ context }) => context.features.enableFocusMode,
      isReadOnly,
    ]),
    'enabled: Readonly': isReadOnly,
    'enabled: RelationshipDetails': ({ context }) => context.features.enableRelationshipDetails,
    'enabled: Search': ({ context }) => context.features.enableSearch,
    'enabled: ElementDetails': ({ context }) => context.features.enableElementDetails,
    'enabled: ExperimentalViewTransitions': ({ context }) => context.features.enableExperimentalViewTransitions,
    'enabled: OpenSource': ({ context }) => context.features.enableVscode,
    'enabled: DynamicViewWalkthrough': ({ context }) => context.features.enableDynamicViewWalkthrough,
    'enabled: NavigationPanel': ({ context }) => context.features.enableControls, // TODO rename legacy
    'focus.node: autoUnfocus': ({ event }) => {
      assertEvent(event, 'focus.node')
      return event.autoUnfocus === true
    },
    'relationshipsBrowser: in overlay': () => true,
    'relationshipDetails: in overlay': () => true,
    'elementDetails: in overlay': () => true,
    'enabled: Overlays': ({ context }) =>
      context.features.enableElementDetails ||
      context.features.enableRelationshipBrowser ||
      context.features.enableRelationshipDetails,
    'not readonly': not(isReadOnly),
    'can compare layouts': ({ context }) => canCompareLayouts(context),
    'is dynamic view': ({ context }) => context.view._type === 'dynamic',
    'is dynamic view in sequence variant': ({ context }) =>
      context.view._type === 'dynamic' && context.dynamicViewVariant === 'sequence',
    'is same view': isSameViewUpdate,
    'is another view': not(isSameViewUpdate),
    'click: node has modelFqn': ({ event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return 'modelFqn' in event.node.data
    },
    'click: node has details': ({ event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      const data = event.node.data
      return ('deploymentFqn' in data && !!data.deploymentFqn) || ('modelFqn' in data && !!data.modelFqn)
    },
    'click: selected node': ({ event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return event.node.selected === true
    },
    'click: same node': ({ context, event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return context.lastClickedNode?.id === event.node.id
    },
    'click: focused node': ({ context, event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return context.focusedNode === event.node.id
    },
    'click: node.type = seq-subflow': ({ event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return event.node.type === 'seq-subflow'
    },
    'click: node has connections': ({ context, event }) => {
      assertEvent(event, 'xyflow.nodeClick')
      return context.xyedges.some(e => e.source === event.node.id || e.target === event.node.id)
    },
    'click: selected edge': ({ event }) => {
      assertEvent(event, ['xyflow.edgeClick', 'xyflow.edgeDoubleClick'])
      return event.edge.selected === true || event.edge.data.active === true
    },
    'click: active walkthrough step': ({ context, event }) => {
      assertEvent(event, ['xyflow.edgeClick', 'xyflow.edgeDoubleClick'])
      return event.edge.data.id === context.activeWalkthrough?.stepId
    },
  },
})

type ChildrenActors = typeof actors
type ActorLogicMap = {
  [K in keyof ChildrenActors]: ActorRefFromLogic<ChildrenActors[K]> | undefined
}
type ChildrenActor = {
  [K in keyof ChildrenActors]: {
    id: K
    logic: ChildrenActors[K]
    src: K
  }
}[keyof ChildrenActors]

/**
 * Here is a trick to reduce inference types
 */
export interface BaseDiagramMachineLogic<
  Actors extends Partial<ActorLogicMap> = ActorLogicMap,
  State extends StateValue = never,
> extends
  StateMachine<
    Context,
    Events,
    Actors & Omit<ActorLogicMap, keyof Actors>,
    ChildrenActor,
    OverridableActions,
    OverridableGuards,
    never,
    State,
    never,
    Input,
    never,
    EmittedEvents,
    never,
    never
  >
{
}

export type BaseDiagramActorRef = ActorRefFromLogic<BaseDiagramMachineLogic>

export const to = mapValues(targetState, (id) => ({ target: id }))
