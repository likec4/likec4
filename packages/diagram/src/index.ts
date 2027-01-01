// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

export { DefaultIconRenderer, IconRenderer, IconRendererProvider } from './context/IconRenderer'

export { MaxZoom, MinZoom } from './base/const'

export { DefaultFeatures, DiagramFeatures, type EnabledFeatures } from './context/DiagramFeatures'
export {
  LikeC4Diagram,
  LikeC4DiagramCanvas,
  type LikeC4DiagramCanvasProps,
  LikeC4DiagramContainer,
  type LikeC4DiagramContainerProps,
  type LikeC4DiagramProps,
  LikeC4DiagramProvider,
  type LikeC4DiagramProviderProps,
} from './LikeC4Diagram'
export { LikeC4DiagramUI } from './likec4diagram/DiagramUI'

export { LikeC4ViewThumbnail } from './LikeC4ViewThumbnail'

export {
  type DiagramActorInput,
  DiagramActorProvider,
} from './likec4diagram/state/DiagramActorProvider'

export {
  extendDiagramActorLogic,
  startDiagramActor,
  useDiagramActorLogic,
} from './likec4diagram/state/useDiagramActorLogic'

export { createHotkeyActorLogic, type ListenToEscape } from './likec4diagram/state/hotkeyActor'
export { selectEditToggle } from './likec4diagram/state/machine.setup'
export type { DiagramActorRef } from './likec4diagram/state/types'
export type { OutlineSteps } from './likec4diagram/ui'
export { SequenceOutline } from './likec4diagram/ui'
export { LazyEditorPanel as EditorPanel } from './navigationpanel/editorpanel'
export {
  type RelationshipDetailsActorRef,
  type RelationshipDetailsInput,
  type RelationshipDetailsLogic,
  relationshipDetailsLogic,
  type RelationshipDetailsRequest,
} from './overlays/relationship-details/actor'
export { LazyRelationshipDetails as RelationshipDetails } from './overlays/relationship-details/LazyRelationshipDetails'
export {
  type RelationshipsBrowserActorRef,
  type RelationshipsBrowserInput,
  type RelationshipsBrowserLogic,
  relationshipsBrowserLogic,
  type RelationshipsBrowserRequest,
} from './overlays/relationships-browser/actor'
export { LazyRelationshipsBrowser as RelationshipsBrowser } from './overlays/relationships-browser/LazyRelationshipsBrowser'

export type {
  ElementIconRenderer,
  ElementIconRendererProps,
  LikeC4ColorScheme,
  NodeRenderers,
  OnCanvasClick,
  OnEdgeClick,
  OnInitialized,
  OnNavigateTo,
  OnNodeClick,
  OnOpenSource,
  PaddingWithUnit,
  ViewPadding,
  ViewPaddings,
  WhereOperator,
} from './LikeC4Diagram.props'

export {
  LikeC4ModelProvider,
  type LikeC4ModelProviderProps,
  LikeC4StylesProvider,
} from './LikeC4ModelProvider'

export {
  LikeC4EditorProvider,
  type LikeC4EditorProviderProps,
  useOptionalLikeC4Editor,
} from './editor/LikeC4EditorProvider'

export {
  createLikeC4Editor,
  type LikeC4EditorCallbacks,
  type LikeC4EditorChangeResult,
} from './editor/LikeC4EditorCallbacks'

export {
  useEditorActorLogic,
} from './editor/useEditorActorLogic'

export {
  LikeC4ProjectsProvider,
  type LikeC4ProjectsProviderProps,
} from './LikeC4ProjectsProvider'

export {
  type DiagramApi,
  type DiagramContext,
  selectDiagramContext,
  selectDiagramSnapshot,
  useDiagram,
  useDiagramActorRef,
  useDiagramSelector,
  useOnDiagramEvent,
} from './hooks/useDiagram'

export {
  type DiagramCompareLayoutOps,
  type DiagramCompareLayoutState,
  useDiagramCompareLayout,
} from './hooks/useDiagramCompareLayout'

export { type DriftKind, driftKind, driftReasonKind } from './utils/drift-kind'

export {
  useLikeC4Model,
  useLikeC4Specification,
  useLikeC4ViewModel,
  useOptionalLikeC4Model,
} from './hooks/useLikeC4Model'

export {
  type CurrentViewModel,
  useCurrentViewModel,
  useOptionalCurrentViewModel,
} from './hooks/useCurrentViewModel'

export {
  useChangeLikeC4Project,
  useHasProjects,
  useLikeC4Project,
  useLikeC4ProjectId,
  useLikeC4Projects,
  useLikeC4ProjectsContext,
} from './hooks/useLikeC4Project'

export { useLikeC4Styles } from './hooks/useLikeC4Styles'

export { filterProjects, projectSearchHighlights } from './utils/filterProjects'

export { useUpdateEffect } from './hooks/useUpdateEffect'

export { useCallbackRef } from './hooks/useCallbackRef'

export type { Types } from './likec4diagram/types'

export { StaticLikeC4Diagram } from './StaticLikeC4Diagram'

export { LikeC4View } from './LikeC4View'

export type { LikeC4BrowserProps, LikeC4ViewProps } from './LikeC4View'

export { ReactLikeC4, type ReactLikeC4Props } from './ReactLikeC4'

export {
  useCurrentView,
  useCurrentViewId,
} from './hooks/useCurrentView'

export { pickViewBounds } from './utils/view-bounds'

export {
  LikeC4ProjectsOverview,
  type LikeC4ProjectsOverviewProps,
} from './LikeC4ProjectsOverview'

export {
  normalizeSearch,
  SearchContext,
  type SearchContextValue,
  useSearchContext,
} from './search/SearchContext'

export { SearchPanelContent } from './search/Search'

export { SearchControl } from './components/SearchControl'

export { createFuzzySearch, createRankedSearch, type SearchExpression } from './search/fuzzy'
export { matchesMetadataSearch, METADATA_SEARCH_PREFIX } from './search/metadata-search'
export { createViewSearch, viewTitleWithFolder } from './search/view-search'

export { DefaultMantineProvider, LikeC4MantineProvider } from './LikeC4MantineProvider'

export { FramerMotionConfig } from './context/FramerMotionConfig'

export {
  Logo,
  LogoIcon,
} from './components/Logo'

export { defineLikeC4Webcomponent } from './webcomponent/defineWebcomponent'

export { LikeC4Tag } from './components/LikeC4Tag'
export { MarkdownWithRefs } from './components/markdown'
export { ViewIcon } from './components/ViewIcon'
export type { MarkdownRefActions } from './hooks/useDiagramMarkdownRefActions'
