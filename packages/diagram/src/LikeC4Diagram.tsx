// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as t from '@likec4/core/types'
import type { DiagramActorRef } from './likec4diagram/state/types'
import { invariant } from '@likec4/core'
import { useActorRef } from '@xstate/react'
import { type FitViewOptions, ReactFlowProvider as XYFlowProvider } from '@xyflow/react'
import { type PropsWithChildren, createContext, Profiler, use, useState } from 'react'
import { RootContainer } from './components/RootContainer'
import {
  DiagramEventHandlers,
  DiagramFeatures,
  EnsureMantine,
  FramerMotionConfig,
  IconRendererProvider,
  useEnabledFeatures,
} from './context'
import { TagStylesProvider } from './context/TagStylesContext'
import { customizable } from './customization/customizable'
import { useDiagramActorRef } from './hooks/safeContext'
import {
  type LikeC4DiagramProps,
  type LikeC4DiagramPropsNormalized,
  useNormalizedDiagramProps,
} from './LikeC4Diagram.props'
import { convertToXYFlow } from './likec4diagram/convert-to-xyflow'
import { LikeC4DiagramCanvasLayer, LikeC4DiagramUI } from './likec4diagram/DiagramUI'
import { type LikeC4DiagramXYFlowProps, LikeC4DiagramXYFlow } from './likec4diagram/DiagramXYFlow'
import { DiagramActorProvider, useDiagramActorLogic } from './likec4diagram/state/DiagramActorProvider'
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
          <LikeC4DiagramUI />
        </LikeC4DiagramProvider>
      </Profiler>
    )
  },
)

export type LikeC4DiagramProviderProps<A extends t.Any = t.Any> =
  & Omit<LikeC4DiagramProps<A>, 'background' | 'reactFlowProps' | 'renderNodes'>
  & {
    /**
     * Diagram actor owned by the host, from `createDiagramActor`.
     * Without it the provider creates its own and stops it on unmount.
     */
    actorRef?: DiagramActorRef | undefined
  }

/**
 * The diagram's root container and diagram actor, without the canvas.
 * Lets a host lay out its own UI around {@link LikeC4DiagramCanvas} and still use
 * the diagram hooks (`useDiagram`, `useDiagramSelector`) anywhere inside.
 * The xyflow store belongs to the canvas: outside of it there are no xyflow hooks.
 *
 * The root container fills its parent: everything inside shares the diagram styles and portals.
 */
export function LikeC4DiagramProvider<A extends t.Any = t.Any>(
  { children, actorRef, ...props }: LikeC4DiagramProviderProps<A>,
) {
  const normalized = useNormalizedDiagramProps(props)
  return (
    <LikeC4DiagramContainer props={normalized}>
      <LikeC4DiagramActorProvider props={normalized} actorRef={actorRef}>
        <NormalizedPropsContext value={normalized}>
          {children}
        </NormalizedPropsContext>
      </LikeC4DiagramActorProvider>
    </LikeC4DiagramContainer>
  )
}

const NormalizedPropsContext = createContext<LikeC4DiagramPropsNormalized | null>(null)

/**
 * The canvas with its own xyflow store, and what lives on it in its coordinates
 * (sticky sequence actors, relationship popover). The standard UI around it is {@link LikeC4DiagramUI}.
 * Must be rendered inside {@link LikeC4DiagramProvider}, fills the root container.
 * It may unmount and mount again while the diagram actor lives on.
 */
export function LikeC4DiagramCanvas({ children, ...props }: LikeC4DiagramXYFlowProps) {
  const normalized = use(NormalizedPropsContext)
  invariant(normalized, 'LikeC4DiagramCanvas must be rendered inside LikeC4DiagramProvider')
  return (
    <LikeC4DiagramXYFlowProvider props={normalized}>
      <LikeC4DiagramXYFlow {...props}>
        {children}
      </LikeC4DiagramXYFlow>
      <LikeC4DiagramCanvasLayer />
    </LikeC4DiagramXYFlowProvider>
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

/**
 * The xyflow store of the canvas. The first canvas starts from the view and fits it;
 * a canvas mounted again starts from the nodes the actor already has, and the actor
 * puts the viewport back when the canvas attaches.
 */
export function LikeC4DiagramXYFlowProvider({ props, children }: NormalizedProps) {
  const actorRef = useDiagramActorRef()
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
  const [{ remount, ...initials }] = useState(() => {
    const { context } = actorRef.getSnapshot()
    // The actor already had a canvas: continue from its nodes
    const remount = context.initialized.xyflow && context.initialized.xydata
    const { xynodes, xyedges } = remount ? context : convertToXYFlow({
      view,
      dynamicViewVariant: dynamicViewVariant ?? (view._type === 'dynamic' ? view.variant : 'diagram'),
      elementViewVariant: 'diagram',
      where,
      currentViewId: view.id,
      collapsedSequenceFlows: {},
    })
    return ({
      remount,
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
  })

  return (
    <XYFlowProvider fitView={initialFitView && !remount} {...initials}>
      {children}
    </XYFlowProvider>
  )
}

/**
 * The diagram actor: the one passed by the host, or the default one created here,
 * which lives as long as this component.
 */
export function LikeC4DiagramActorProvider(
  { props, actorRef, children }: NormalizedProps & { actorRef?: DiagramActorRef | undefined },
) {
  return actorRef
    ? <LikeC4DiagramActorSync props={props} actorRef={actorRef}>{children}</LikeC4DiagramActorSync>
    : <LikeC4DefaultDiagramActor props={props}>{children}</LikeC4DefaultDiagramActor>
}

function LikeC4DefaultDiagramActor({ props, children }: NormalizedProps) {
  const logic = useDiagramActorLogic()
  const features = useEnabledFeatures()
  const {
    id,
    view,
    projectId,
    zoomable,
    pannable,
    fitView,
    initialZoom,
    fitViewPadding,
    where,
    dynamicViewVariant,
    relationshipBrowserScope,
    minZoom,
    maxZoom,
  } = props
  const actorRef = useActorRef(logic, {
    id: `diagram-${id}`,
    systemId: 'diagram',
    input: {
      view,
      projectId,
      zoomable,
      pannable,
      fitView,
      initialZoom,
      minZoom,
      maxZoom,
      fitViewPadding,
      nodesDraggable: true,
      nodesSelectable: props.nodesSelectable ?? (features.enableEditor || features.enableFocusMode),
      where,
      features,
      dynamicViewVariant,
      relationshipBrowserScope,
    },
  })
  return <LikeC4DiagramActorSync props={props} actorRef={actorRef}>{children}</LikeC4DiagramActorSync>
}

function LikeC4DiagramActorSync(
  { props, actorRef, children }: NormalizedProps & { actorRef: DiagramActorRef },
) {
  const {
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
      actorRef={actorRef}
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
