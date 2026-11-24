// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as t from '@likec4/core/types'
import type {
  LikeC4DiagramEventHandlers,
  LikeC4DiagramProperties,
  PaddingWithUnit,
  ViewPadding,
  ViewPaddings,
} from './LikeC4Diagram.props'
import type { Types } from './likec4diagram/types'
import { useCustomCompareMemo } from '@react-hookz/web'
import { type FitViewOptions, ReactFlowProvider as XYFlowProvider } from '@xyflow/react'
import { deepEqual } from 'fast-equals'
import { type PropsWithChildren, Profiler, useRef } from 'react'
import { isEmptyish, isPlainObject, mapValues } from 'remeda'
import { FitViewPaddings, LARGE_VIEW_AREA, MaxZoom, MinZoom } from './base'
import { RootContainer } from './components/RootContainer'
import {
  DiagramEventHandlers,
  DiagramFeatures,
  EnsureMantine,
  FramerMotionConfig,
  IconRendererProvider,
} from './context'
import { CurrentViewModelProvider } from './context/CurrentViewModelProvider'
import { TagStylesProvider } from './context/TagStylesContext'
import { customizable } from './customization/customizable'
import { useOptionalLikeC4Editor } from './editor'
import { useId } from './hooks/useId'
import { useOptionalLikeC4Model } from './hooks/useLikeC4Model'
import { convertToXYFlow } from './likec4diagram/convert-to-xyflow'
import { LikeC4DiagramUI } from './likec4diagram/DiagramUI'
import { LikeC4DiagramXYFlow } from './likec4diagram/DiagramXYFlow'
import { DiagramActorProvider } from './likec4diagram/state/DiagramActorProvider'
import { LikeC4Styles } from './LikeC4Styles'
import { pickViewBounds } from './utils/view-bounds'

export type LikeC4DiagramProps<A extends t.Any = t.Any> = PropsWithChildren<
  & LikeC4DiagramProperties<A>
  & LikeC4DiagramEventHandlers<A>
>

const noop = () => {}

/**
 * Low-level component to display LikeC4 view
 * Expects CSS to be injected
 *
 * Use {@link ReactLikeC4} or {@link LikeC4View} for ready-to-use component
 */
export const LikeC4Diagram = customizable('LikeC4Diagram')(<A extends t.Any = t.Any>(props: LikeC4DiagramProps<A>) => {
  let {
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
    dynamicViewVariant,
    enableSearch = false,
    enableNotes = true,
    initialWidth,
    initialHeight,
    reduceGraphics = 'auto',
    renderIcon,
    where,
    reactFlowProps,
    renderNodes,
    minZoom = MinZoom,
    maxZoom = MaxZoom,
    children,
  } = props
  const id = useId()
  const initialRef = useRef<{
    initialNodes: Types.Node[]
    initialEdges: Types.Edge[]
    initialWidth: number
    initialHeight: number
    initialFitViewOptions?: FitViewOptions
    initialMinZoom: number
    initialMaxZoom: number
  }>(null)

  // Enable compare with latest if there are manual layouts
  const optionalLikeC4Model = useOptionalLikeC4Model()
  enableCompareWithLatest = enableCompareWithLatest &&
    !!onLayoutTypeChange &&
    !!optionalLikeC4Model &&
    !isEmptyish(optionalLikeC4Model.$data.manualLayouts)

  projectId ??= optionalLikeC4Model?.projectId ?? 'default' as t.ProjectId

  const hasLikeC4Model = !!optionalLikeC4Model
  const editor = useOptionalLikeC4Editor()
  const hasEditor = !!editor && hasLikeC4Model

  const readonly = !hasEditor

  nodesSelectable ??= hasEditor || enableFocusMode || !!onNavigateTo || !!onNodeClick

  const bounds = pickViewBounds(view, dynamicViewVariant)
  const fitViewPadding = useNormalizedViewPadding(_fitViewPadding)
  const initialFitView = initialZoom === undefined && fitView

  if (initialRef.current == null) {
    const { xynodes, xyedges } = convertToXYFlow({
      view,
      dynamicViewVariant: dynamicViewVariant ?? (view._type === 'dynamic' ? view.variant : 'diagram'),
      elementViewVariant: 'diagram',
      where: where ?? null,
      currentViewId: view.id,
      collapsedSequenceFlows: {},
    })
    initialRef.current = {
      initialNodes: xynodes,
      initialEdges: xyedges,
      initialWidth: initialWidth ?? bounds.width,
      initialHeight: initialHeight ?? bounds.height,
      initialFitViewOptions: {
        maxZoom,
        minZoom,
        padding: fitViewPadding,
      },
      initialMaxZoom: initialZoom ?? maxZoom,
      initialMinZoom: initialZoom ?? minZoom,
    }
  }

  const isReducedGraphicsMode = reduceGraphics === 'auto'
    // A view above LARGE_VIEW_AREA (4000 * 4000 pixels) is a big diagram
    // Enable reduced graphics mode if diagram is "big" and pannable, and has compounds
    ? pannable && ((view.bounds.width * view.bounds.height) > LARGE_VIEW_AREA) &&
      view.nodes.some(n => n.children?.length > 0)
    : reduceGraphics

  return (
    <Profiler id="LikeC4Diagram" onRender={noop}>
      <EnsureMantine>
        <FramerMotionConfig reducedMotion={isReducedGraphicsMode ? 'always' : undefined}>
          <IconRendererProvider value={renderIcon ?? null}>
            <DiagramFeatures
              features={{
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
                enableDynamicViewWalkthrough: view._type === 'dynamic' && enableDynamicViewWalkthrough &&
                  hasLikeC4Model,
                enableNotations,
                enableVscode: !!onOpenSource,
                enableControls: controls,
                enableElementTags: enableElementTags && hasLikeC4Model,
                enableCompareWithLatest: enableCompareWithLatest,
                enableNotes,
              }}
            >
              <DiagramEventHandlers
                handlers={{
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
                  onInitialized,
                  onLayoutTypeChange,
                  onRelationshipBrowserScopeChange,
                }}>
                <LikeC4Styles rootSelector={`#${id}`} />
                <TagStylesProvider rootSelector={`#${id}`}>
                  <RootContainer id={id} className={className} reduceGraphics={isReducedGraphicsMode}>
                    <XYFlowProvider
                      fitView={initialFitView}
                      {...initialRef.current}
                    >
                      <DiagramActorProvider
                        id={id}
                        view={view}
                        projectId={projectId}
                        zoomable={zoomable}
                        pannable={pannable}
                        fitView={fitView}
                        initialZoom={initialZoom}
                        fitViewPadding={fitViewPadding}
                        nodesDraggable
                        nodesSelectable={nodesSelectable}
                        where={where ?? null}
                        dynamicViewVariant={dynamicViewVariant}
                        relationshipBrowserScope={relationshipBrowserScope}
                      >
                        <CurrentViewModelProvider>
                          <LikeC4DiagramXYFlow
                            background={background}
                            reactFlowProps={reactFlowProps}
                            renderNodes={renderNodes}
                          >
                            {children}
                          </LikeC4DiagramXYFlow>
                          <LikeC4DiagramUI />
                        </CurrentViewModelProvider>
                      </DiagramActorProvider>
                    </XYFlowProvider>
                  </RootContainer>
                </TagStylesProvider>
              </DiagramEventHandlers>
            </DiagramFeatures>
          </IconRendererProvider>
        </FramerMotionConfig>
      </EnsureMantine>
    </Profiler>
  )
})

const toLiteralPaddingWithUnit = (value: PaddingWithUnit): PaddingWithUnit & string => {
  if (typeof value === 'number') {
    return `${value}px`
  }
  return value
}

/**
 * Converts number values to px and keep referential integrity
 */
function useNormalizedViewPadding(raw: ViewPadding): ViewPaddings {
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
