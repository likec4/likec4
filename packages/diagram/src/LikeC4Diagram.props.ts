// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as t from '@likec4/core/types'
import type {
  DiagramEdge,
  DiagramNode,
  DynamicViewDisplayVariant,
  LayoutedView,
  LayoutType,
  WhereOperator,
} from '@likec4/core/types'
import type { ReactFlowProps } from '@xyflow/react'
import type { MouseEvent as ReactMouseEvent, PropsWithChildren, ReactNode } from 'react'
import type { CamelCasedProperties, SetRequired } from 'type-fest'
import type { DiagramApi } from './hooks/useDiagram'
import type { XYFlowInstance } from './hooks/useXYFlow'
import type { Types } from './likec4diagram/types'
import { useCustomCompareMemo } from '@react-hookz/web'
import { deepEqual } from 'fast-equals'
import { isEmptyish, isPlainObject, mapValues } from 'remeda'
import { FitViewPaddings, MaxZoom, MinZoom } from './base/const'
import { useOptionalLikeC4Editor } from './editor'
import { useId } from './hooks/useId'
import { useOptionalLikeC4Model } from './hooks/useLikeC4Model'
import { pickViewBounds } from './utils/view-bounds'

type Any = t.Any
type Unknown = t.UnknownLayouted
type ViewId<A> = t.aux.ViewId<A>
type Fqn<A> = t.aux.Fqn<A>
type RelationId = t.aux.RelationId
type DeploymentFqn<A> = t.aux.DeploymentFqn<A>
type StrictViewId<A> = t.aux.StrictViewId<A>

export type NodeRenderers = Partial<CamelCasedProperties<Types.NodeRenderers>>

export type { WhereOperator }

export type DiagramNodeWithNavigate<A extends Any = Unknown> = SetRequired<DiagramNode<A>, 'navigateTo'>

export type ElementIconRendererProps = {
  node: {
    id: string
    title: string
    icon?: string | null | undefined
  }
  className?: string
}

export type ElementIconRenderer = (props: ElementIconRendererProps) => ReactNode

export type LikeC4ColorScheme = 'light' | 'dark'

export type RelationshipBrowserScope = 'global' | 'view'

export type OverrideReactFlowProps = Pick<
  ReactFlowProps<Types.AnyNode, Types.AnyEdge>,
  | 'paneClickDistance'
  | 'nodeClickDistance'
  | 'selectionKeyCode'
  | 'panActivationKeyCode'
  | 'multiSelectionKeyCode'
  | 'zoomActivationKeyCode'
  | 'snapToGrid'
  | 'snapGrid'
  | 'onlyRenderVisibleElements'
  | 'nodesDraggable'
  | 'nodesFocusable'
  | 'elementsSelectable'
  | 'selectNodesOnDrag'
  | 'panOnDrag'
  | 'preventScrolling'
  | 'zoomOnScroll'
  | 'zoomOnPinch'
  | 'panOnScroll'
  | 'panOnScrollSpeed'
  | 'panOnScrollMode'
  | 'zoomOnDoubleClick'
  | 'nodeDragThreshold'
  | 'edgesFocusable'
>

export type PaddingUnit = 'px' | '%'
export type PaddingWithUnit = `${number}${PaddingUnit}` | number

export type ViewPaddings = {
  top?: PaddingWithUnit
  right?: PaddingWithUnit
  bottom?: PaddingWithUnit
  left?: PaddingWithUnit
  x?: PaddingWithUnit
  y?: PaddingWithUnit
}

/**
 * Padding around the diagram
 *
 * @example
 * {
 *   top: '8px',
 *   right: '8px',
 *   bottom: '8px',
 *   left: '8px',
 * }
 *
 * {
 *   x: '16px',
 *   y: '16px',
 * }
 */
export type ViewPadding = PaddingWithUnit | ViewPaddings

export interface LikeC4DiagramProperties<A extends Any = Unknown> {
  view: LayoutedView<A>

  /**
   * Project this view belongs to
   * @default 'default'
   */
  projectId?: t.ProjectId | undefined

  className?: string | undefined

  /**
   * Enable/disable panning
   * @default true
   */
  pannable?: boolean | undefined
  /**
   * Enable/disable zooming
   * @default true
   */
  zoomable?: boolean | undefined
  /**
   * Show/hide panel with top left controls
   *
   * @default true
   */
  controls?: boolean | undefined
  /**
   * If set, initial viewport will show all nodes & edges
   * @default true
   */
  fitView?: boolean | undefined

  /**
   * Initial centered zoom level. When set, it overrides automatic fit-to-view.
   */
  initialZoom?: number | undefined

  /**
   * Padding around the diagram (number - pixels)
   * @default 16 - 16px
   *
   * @see {@link ViewPadding}
   *
   * @example
   * ```tsx
   * <LikeC4Diagram
   *   fitViewPadding={{
   *     x: '16px',
   *     y: 16,
   *   }}
   * />
   *
   * <LikeC4Diagram
   *   fitViewPadding={{
   *     top: 8,
   *     right: '8px',
   *     bottom: '1px',
   *     left: '8px',
   *   }}
   * />
   * ```
   */
  fitViewPadding?: ViewPadding | undefined

  /**
   * If not readonly, or `enableFocusMode`, `onNavigateTo` or  `onNodeClick` are set - nodes will be selectable
   *
   * @default false
   */
  nodesSelectable?: boolean | undefined

  /**
   * Initial width of the diagram
   * (supposed to be used during SSR)
   */
  initialWidth?: number | undefined
  /**
   * Initial height of the diagram
   * (supposed to be used during SSR)
   */
  initialHeight?: number | undefined

  /**
   * Background pattern
   * @default 'dots'
   */
  background?: 'transparent' | 'solid' | 'dots' | 'lines' | 'cross' | undefined

  /**
   * Show back/forward history navigation buttons
   * @default true if `onNavigateTo` is set
   */
  showNavigationButtons?: undefined | boolean

  /**
   * Display notations in the bottom right corner
   * (Active if only notations are present)
   *
   * @default false
   */
  enableNotations?: boolean | undefined

  /**
   * Display dropdown with details on relationship's label click
   * @default false
   */
  enableRelationshipDetails?: boolean | undefined

  /**
   * If double click on a node should enable focus mode, i.e. highlight incoming/outgoing edges
   * @default false
   */
  enableFocusMode?: boolean | undefined

  /**
   * Enable search popup for elements and views
   * @default true
   */
  enableSearch?: boolean | undefined

  /**
   * Enable modal with logical element, deployment node, and deployed instance details.
   * @default false
   */
  enableElementDetails?: boolean | undefined

  /**
   * Experimental feature to browse relationships
   *
   * @default false
   */
  enableRelationshipBrowser?: boolean | undefined

  /**
   * Initial scope for the relationship browser
   *
   * @default 'view'
   */
  relationshipBrowserScope?: RelationshipBrowserScope | undefined

  /**
   * If Walkthrough for dynamic views should be enabled
   * @default false
   */
  enableDynamicViewWalkthrough?: boolean | undefined

  /**
   * Show the step outline docked inside the diagram while a walkthrough runs.
   * Turn it off to render `SequenceOutline` elsewhere, inside `LikeC4DiagramProvider`.
   * @default true
   */
  enableWalkthroughOutline?: boolean | undefined

  /**
   * Enable "Compare with auto layout" action when view was manually modified and out of sync with latest model
   * @default true if `onLayoutTypeChange` is set, false otherwise
   */
  enableCompareWithLatest?: boolean | undefined

  /**
   * Default dynamic view display variant
   * @default 'diagram'
   */
  dynamicViewVariant?: DynamicViewDisplayVariant | undefined

  /**
   * Display element tags in the bottom left corner
   * @default false
   */
  enableElementTags?: boolean | undefined

  /**
   * Keep the title and buttons of a compound in the view, when its top, left or right side is out of it.
   * Over the content they are one small bar, that does not grow when the user zooms in:
   * the title of a nested compound pushes out the title of its parent.
   * Applies to diagrams that can be panned, and to the relationship overlays opened from them.
   *
   * @default false
   */
  enableStickyCompoundHeaders?: boolean | undefined

  /**
   * Display element notes, if they are present in the view
   *
   * @default true
   */
  enableNotes?: boolean | undefined

  /**
   * Experimental: navigating between views, the camera goes through an element both views show,
   * or the views crossfade. Off under `prefers-reduced-motion`
   *
   * @default false
   */
  enableExperimentalViewTransitions?: boolean | undefined

  /**
   * Improve performance by hiding certain elements and reducing visual effects (disable mix-blend, shadows, animations)
   * Enable it if you have a large or static view
   * - `auto` - will be `true` if view has more then 3000 * 2000 pixels
   *
   * @default 'auto'
   */
  reduceGraphics?: 'auto' | boolean | undefined

  /**
   * Render icon for an element, bundled or remote
   * By default, if icon is http:// or https://, it will be rendered as an image
   *
   * Consider using `IconRendererProvider`
   */
  renderIcon?: ElementIconRenderer | undefined

  /**
   * Override node renderers
   */
  renderNodes?: NodeRenderers | undefined

  /**
   * Dynamic filter, applies both to nodes and edges
   */
  where?: WhereOperator<A> | undefined

  /**
   * Override ReactFlow props
   */
  reactFlowProps?: OverrideReactFlowProps | undefined

  /**
   * Minimum zoom level
   * @default 0.05
   */
  minZoom?: number | undefined

  /**
   * Maximum zoom level
   * @default 3
   */
  maxZoom?: number | undefined
}

export type OpenSourceParams<A extends Any = Unknown> =
  | {
    element: Fqn<A>
    property?: string
  }
  | {
    relation: RelationId
  }
  | {
    deployment: DeploymentFqn<A>
    property?: string
  }
  | {
    view: StrictViewId<A>
  }
  | { // Dynamic view step
    view: StrictViewId<A>
    astPath: string
  }

/**
 * "Go to source" action
 */
export type OnOpenSource<A extends Any = Unknown> = (params: OpenSourceParams<A>) => void

export type OnNavigateTo<A extends Any = Unknown> = (
  to: ViewId<A>,
  // These fields present if navigateTo triggered by a node click
  event?: ReactMouseEvent,
  element?: DiagramNodeWithNavigate<A>,
) => void

export type OnNodeClick<A extends Any = Unknown> = (
  node: DiagramNode<A>,
  event: ReactMouseEvent,
) => void

export type OnEdgeClick<A extends Any = Unknown> = (
  edge: DiagramEdge<A>,
  event: ReactMouseEvent,
) => void

/**
 * On pane/canvas click (not on any node or edge)
 */
export type OnCanvasClick = (event: ReactMouseEvent) => void

export type OnCanvasContextMenu = (event: ReactMouseEvent) => void

export type OnInitialized = (params: { diagram: DiagramApi; xyflow: XYFlowInstance }) => void

export type OnLayoutTypeChange = (layoutType: LayoutType) => void

export type OnRelationshipBrowserScopeChange = (scope: RelationshipBrowserScope) => void

export interface LikeC4DiagramEventHandlers<A extends Any = Unknown> {
  onNavigateTo?: OnNavigateTo<A> | null | undefined
  onNodeClick?: OnNodeClick<A> | null | undefined
  onNodeContextMenu?: OnNodeClick<A> | null | undefined
  onCanvasContextMenu?: OnCanvasContextMenu | null | undefined
  onEdgeClick?: OnEdgeClick<A> | null | undefined
  onEdgeContextMenu?: OnEdgeClick<A> | null | undefined
  onCanvasClick?: OnCanvasClick | null | undefined
  onCanvasDblClick?: OnCanvasClick | null | undefined

  // if set, will render a logo icon in the top left corner
  onLogoClick?: null | undefined | (() => void)

  onOpenSource?: OnOpenSource<A> | null | undefined

  onInitialized?: OnInitialized | null | undefined

  /**
   * Triggered when user changes layout type (e.g. from 'manual' to 'auto')
   * Expected another `view` to be passed to the diagram
   *
   * @param layoutType new layout type
   */
  onLayoutTypeChange?: OnLayoutTypeChange | null | undefined

  onRelationshipBrowserScopeChange?: OnRelationshipBrowserScopeChange | null | undefined
}

export type LikeC4DiagramProps<A extends t.Any = t.Any> = PropsWithChildren<
  & LikeC4DiagramProperties<A>
  & LikeC4DiagramEventHandlers<A>
>

/**
 * Normalizes diagram props by providing default values and reading current context
 */
export function useNormalizedDiagramProps(
  props: LikeC4DiagramProps<t.Any>,
) {
  let {
    onCanvasClick = null,
    onCanvasContextMenu = null,
    onCanvasDblClick = null,
    onEdgeClick = null,
    onEdgeContextMenu = null,
    onNavigateTo = null,
    onNodeClick = null,
    onNodeContextMenu = null,
    onOpenSource = null,
    onLogoClick = null,
    onLayoutTypeChange = null,
    onRelationshipBrowserScopeChange = null,
    onInitialized = null,
    view,
    projectId,
    className,
    controls = true,
    fitView = true,
    initialZoom,
    fitViewPadding: _fitViewPadding = controls ? FitViewPaddings.withControls : FitViewPaddings.default,
    pannable = true,
    zoomable = true,
    background = 'dots',
    enableElementTags = false,
    enableStickyCompoundHeaders = false,
    enableFocusMode = false,
    enableElementDetails = false,
    enableRelationshipDetails = false,
    enableRelationshipBrowser = false,
    relationshipBrowserScope = 'view',
    enableCompareWithLatest = !!onLayoutTypeChange,
    nodesSelectable,
    enableNotations = false,
    showNavigationButtons = !!onNavigateTo,
    enableDynamicViewWalkthrough = false,
    enableWalkthroughOutline = true,
    dynamicViewVariant,
    enableSearch = false,
    enableNotes = true,
    enableExperimentalViewTransitions = false,
    initialWidth,
    initialHeight,
    reduceGraphics = 'auto',
    renderIcon = null,
    where = null,
    reactFlowProps,
    renderNodes,
    minZoom = MinZoom,
    maxZoom = MaxZoom,
  } = props
  const id = useId()

  // Enable compare with latest if there are manual layouts
  const optionalLikeC4Model = useOptionalLikeC4Model()
  const hasLikeC4Model = !!optionalLikeC4Model

  enableCompareWithLatest = enableCompareWithLatest &&
    !!onLayoutTypeChange &&
    hasLikeC4Model &&
    !isEmptyish(optionalLikeC4Model.$data.manualLayouts)

  projectId ??= optionalLikeC4Model?.projectId ?? 'default' as t.ProjectId

  const editor = useOptionalLikeC4Editor()
  const hasEditor = !!editor && hasLikeC4Model

  // If there is no editor, assume it is readonly
  const readonly = hasEditor === false

  nodesSelectable ??= hasEditor || enableFocusMode || !!onNavigateTo || !!onNodeClick

  const bounds = pickViewBounds(view, dynamicViewVariant)
  const fitViewPadding = useNormalizedViewPadding(_fitViewPadding)
  const initialFitView = initialZoom === undefined && fitView

  const isReducedGraphicsMode = reduceGraphics === 'auto'
    // If view has more then 4000 * 4000 pixels - assume it is a big diagram
    // Enable reduced graphics mode if diagram is "big" and pannable, and has compounds
    ? pannable && ((view.bounds.width * view.bounds.height) > 16_000_000) &&
      view.nodes.some(n => n.children?.length > 0)
    : reduceGraphics

  return {
    handlers: {
      onCanvasClick,
      onCanvasContextMenu,
      onCanvasDblClick,
      onEdgeClick,
      onEdgeContextMenu,
      onNavigateTo,
      onNodeClick,
      onNodeContextMenu,
      onOpenSource,
      onLogoClick,
      onLayoutTypeChange,
      onRelationshipBrowserScopeChange,
      onInitialized,
    },
    features: {
      enableFitView: fitView,
      enableEditor: hasEditor,
      enableAISemanticLayout: hasEditor && !!editor.applySemanticLayout,
      enableReadOnly: readonly,
      enableFocusMode,
      enableNavigateTo: !!onNavigateTo,
      enableElementDetails: enableElementDetails && hasLikeC4Model,
      enableRelationshipDetails: enableRelationshipDetails && hasLikeC4Model,
      enableRelationshipBrowser: enableRelationshipBrowser && hasLikeC4Model,
      enableSearch: enableSearch && hasLikeC4Model,
      enableNavigationButtons: showNavigationButtons && !!onNavigateTo,
      // Not by the type of the view: the diagram may navigate to a dynamic view
      enableDynamicViewWalkthrough: enableDynamicViewWalkthrough && hasLikeC4Model,
      enableWalkthroughOutline: enableDynamicViewWalkthrough && hasLikeC4Model && enableWalkthroughOutline,
      enableNotations,
      enableVscode: !!onOpenSource,
      enableControls: controls,
      enableElementTags: enableElementTags && hasLikeC4Model,
      enableStickyCompoundHeaders,
      enableCompareWithLatest,
      enableNotes,
      enableEditNodeToolbar: hasEditor,
      enableExperimentalViewTransitions,
      // Embedded in a page, the diagram is shown whole
      enableFitSequenceByWidth: false,
    },
    dynamicViewVariant,
    relationshipBrowserScope,
    nodesSelectable,
    isReducedGraphicsMode,
    bounds,
    fitView,
    fitViewPadding,
    initialFitView,
    initialZoom,
    initialWidth,
    initialHeight,
    projectId,
    className,
    renderIcon,
    where,
    reactFlowProps,
    renderNodes,
    minZoom,
    maxZoom,
    zoomable,
    pannable,
    background,
    view,
    id,
  }
}
export type LikeC4DiagramPropsNormalized = ReturnType<typeof useNormalizedDiagramProps>

const toLiteralPaddingWithUnit = (value: PaddingWithUnit): PaddingWithUnit & string => {
  if (typeof value === 'number') {
    return `${value}px`
  }
  return value
}

/**
 * Converts number values to px and keep referential integrity
 */
export function useNormalizedViewPadding(raw: ViewPadding): ViewPaddings {
  return useCustomCompareMemo(
    () => {
      if (isPlainObject(raw)) {
        return mapValues(raw, toLiteralPaddingWithUnit)
      }
      const v = toLiteralPaddingWithUnit(raw)
      return {
        x: v,
        y: v,
      }
    },
    [raw],
    deepEqual,
  )
}
