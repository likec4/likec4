// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

export * from './builtins'
export * from './customNodes'
export * from './primitives'

export type {
  BaseEdge,
  BaseEdgeData,
  BaseEdgeProps,
  BaseEdgePropsWithData,
  BaseNode,
  BaseNodeData,
  BaseNodeProps,
  BaseNodePropsWithData,
} from '../base/types'

export type {
  DiagramNodeWithNavigate,
  ElementIconRenderer,
  ElementIconRendererProps,
  LikeC4ColorScheme,
  LikeC4DiagramEventHandlers,
  LikeC4DiagramProperties,
  NodeRenderers,
  OnCanvasClick,
  OnEdgeClick,
  OnNavigateTo,
  OnNodeClick,
  OpenSourceParams,
  PaddingUnit,
  PaddingWithUnit,
  ViewPadding,
  WhereOperator,
} from '../LikeC4Diagram.props'

export { Base } from '../base/Base'

export type { XYFlowInstance, XYStoreApi, XYStoreState } from '../hooks/useXYFlow'
export type { Types } from '../likec4diagram/types'

export {
  type EnabledFeatures,
  IfEnabled,
  IfNotEnabled,
  IfNotReadOnly,
  IfReadOnly,
  useEnabledFeatures,
} from '../context/DiagramFeatures'

export { Overlay } from '../overlays/overlay/Overlay'
export type { OverlayProps } from '../overlays/overlay/Overlay'

export { PortalToContainer } from '../components/PortalToContainer'

export { createSafeContextForActor } from '../hooks/safeContext'

export { preloadCodeHighlighter } from '../hooks/useRichTextHtml'

export { FramerMotionConfig } from '../context/FramerMotionConfig'

export { ErrorBoundary, ErrorFallback } from '../components/ErrorFallback'

export { isEscapeForPopover, isEventFromSearch } from '../utils/search-event'

export { LikeC4MantineProvider } from '../LikeC4MantineProvider'

export { LikeC4Styles } from '../LikeC4Styles'

export { TagStylesProvider } from '../context/TagStylesContext'

export { createCustomization, customizeComponents } from '../customization/createCustomization'

export type {
  CustomComponent,
  CustomComponents,
  Customizables,
} from '../customization/customization-types'

export { BaseXYFlow } from '../base/BaseXYFlow'

// The SPA and diagram are bundled separately. These must share BaseXYFlow's store context.
export {
  applyEdgeChanges,
  applyNodeChanges,
  getViewportForBounds,
  ReactFlowProvider,
  useReactFlow,
  useStore as useReactFlowStore,
  useStoreApi as useReactFlowStoreApi,
  ViewportPortal,
} from '@xyflow/react'

export {
  useXYFlow,
  useXYStore,
  useXYStoreApi,
} from '../hooks/useXYFlow'

export { ZIndexes } from '../base/const'

export { memoEdge } from '../base-primitives/memoEdge'

export { edgeEndFromNode } from '../utils/edge-endpoints'

export { layoutedEdgePath } from '../utils/edge-path'

export { isWebUrl } from '../utils/web-url'

export { bezierPath } from '../utils/xyflow'

export { RootContainer } from '../components/RootContainer'
export { useId } from '../hooks/useId'
