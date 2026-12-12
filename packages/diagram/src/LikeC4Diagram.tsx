// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as t from '@likec4/core/types'
import { type FitViewOptions, ReactFlowProvider as XYFlowProvider } from '@xyflow/react'
import { type PropsWithChildren, Profiler, useMemo } from 'react'
import { RootContainer } from './components/RootContainer'
import {
  DiagramEventHandlers,
  DiagramFeatures,
  EnsureMantine,
  FramerMotionConfig,
  IconRendererProvider,
} from './context'
import { TagStylesProvider } from './context/TagStylesContext'
import { customizable } from './customization/customizable'
import {
  type LikeC4DiagramProps,
  type LikeC4DiagramPropsNormalized,
  useNormalizedDiagramProps,
} from './LikeC4Diagram.props'
import { convertToXYFlow } from './likec4diagram/convert-to-xyflow'
import { LikeC4DiagramUI } from './likec4diagram/DiagramUI'
import { type LikeC4DiagramXYFlowProps, LikeC4DiagramXYFlow } from './likec4diagram/DiagramXYFlow'
import { DiagramActorProvider } from './likec4diagram/state/DiagramActorProvider'
import { LikeC4Styles } from './LikeC4Styles'

export type { LikeC4DiagramProps } from './LikeC4Diagram.props'

const noop = () => {}

/**
 * Low-level component to display LikeC4 view
 * Expects CSS to be injected
 *
 * Use {@link ReactLikeC4} or {@link LikeC4View} for ready-to-use component
 */
export const LikeC4Diagram = customizable('LikeC4Diagram')(
  <A extends t.Any = t.Any>({ children, background, reactFlowProps, renderNodes, ...props }: LikeC4DiagramProps<A>) => {
    return (
      <Profiler id="LikeC4Diagram" onRender={noop}>
        <LikeC4DiagramProvider {...props}>
          <LikeC4DiagramCanvas
            background={background}
            reactFlowProps={reactFlowProps}
            renderNodes={renderNodes}
          >
            {children}
          </LikeC4DiagramCanvas>
        </LikeC4DiagramProvider>
      </Profiler>
    )
  },
)

/**
 * The diagram's root container, xyflow store and diagram actor, without the canvas.
 * Lets a host lay out its own UI around {@link LikeC4DiagramCanvas} and still use
 * the diagram hooks (`useDiagram`, `useDiagramSelector`) anywhere inside.
 *
 * The root container fills its parent: everything inside shares the diagram styles and portals.
 */
export function LikeC4DiagramProvider<A extends t.Any = t.Any>(
  { children, ...props }: Omit<LikeC4DiagramProps<A>, 'background' | 'reactFlowProps' | 'renderNodes'>,
) {
  const normalized = useNormalizedDiagramProps(props)
  return (
    <LikeC4DiagramContainer props={normalized}>
      <LikeC4DiagramXYFlowProvider props={normalized}>
        <LikeC4DiagramActorProvider props={normalized}>
          {children}
        </LikeC4DiagramActorProvider>
      </LikeC4DiagramXYFlowProvider>
    </LikeC4DiagramContainer>
  )
}

/**
 * The canvas and the UI over it (controls, overlays, search, walkthrough outline).
 * Must be rendered inside {@link LikeC4DiagramProvider}, fills the root container.
 */
export function LikeC4DiagramCanvas({ children, ...props }: LikeC4DiagramXYFlowProps) {
  return (
    <>
      <LikeC4DiagramXYFlow {...props}>
        {children}
      </LikeC4DiagramXYFlow>
      <LikeC4DiagramUI />
    </>
  )
}
type NormalizedProps = PropsWithChildren<{ props: LikeC4DiagramPropsNormalized }>
export function LikeC4DiagramContainer({ props, children }: NormalizedProps) {
  let {
    id,
    className,
    renderIcon,
    isReducedGraphicsMode,
    features,
    handlers,
  } = props

  return (
    <DiagramFeatures features={features}>
      <DiagramEventHandlers handlers={handlers}>
        <EnsureMantine>
          <FramerMotionConfig reducedMotion={isReducedGraphicsMode ? 'always' : undefined}>
            <IconRendererProvider value={renderIcon}>
              <LikeC4Styles rootSelector={`#${id}`} />
              <TagStylesProvider rootSelector={`#${id}`}>
                <RootContainer id={id} className={className} reduceGraphics={isReducedGraphicsMode}>
                  {children}
                </RootContainer>
              </TagStylesProvider>
            </IconRendererProvider>
          </FramerMotionConfig>
        </EnsureMantine>
      </DiagramEventHandlers>
    </DiagramFeatures>
  )
}

export function LikeC4DiagramXYFlowProvider({ props, children }: NormalizedProps) {
  let {
    fitViewPadding,
    view,
    dynamicViewVariant,
    initialFitView,
    initialZoom,
    initialWidth,
    initialHeight,
    bounds,
    where,
    minZoom,
    maxZoom,
  } = props
  const initials = useMemo(() => {
    const { xynodes, xyedges } = convertToXYFlow({
      view,
      dynamicViewVariant: dynamicViewVariant ?? (view._type === 'dynamic' ? view.variant : 'diagram'),
      elementViewVariant: 'diagram',
      where,
      currentViewId: view.id,
      collapsedSequenceFlows: {},
    })
    return ({
      initialNodes: xynodes,
      initialEdges: xyedges,
      initialWidth: initialWidth ?? bounds.width,
      initialHeight: initialHeight ?? bounds.height,
      initialFitViewOptions: {
        maxZoom,
        minZoom,
        padding: fitViewPadding,
      } satisfies FitViewOptions,
      initialMaxZoom: initialZoom ?? maxZoom,
      initialMinZoom: initialZoom ?? minZoom,
    })
  }, [])

  return (
    <XYFlowProvider fitView={initialFitView} {...initials}>
      {children}
    </XYFlowProvider>
  )
}

export function LikeC4DiagramActorProvider({ props, children }: NormalizedProps) {
  let {
    id,
    view,
    projectId,
    zoomable,
    pannable,
    fitView,
    initialZoom,
    fitViewPadding,
    nodesSelectable,
    where,
    dynamicViewVariant,
    relationshipBrowserScope,
    minZoom,
    maxZoom,
  } = props

  return (
    <DiagramActorProvider
      id={id}
      view={view}
      projectId={projectId}
      zoomable={zoomable}
      pannable={pannable}
      fitView={fitView}
      initialZoom={initialZoom}
      fitViewPadding={fitViewPadding}
      nodesSelectable={nodesSelectable}
      where={where}
      dynamicViewVariant={dynamicViewVariant}
      relationshipBrowserScope={relationshipBrowserScope}
      minZoom={minZoom}
      maxZoom={maxZoom}
    >
      {children}
    </DiagramActorProvider>
  )
}
