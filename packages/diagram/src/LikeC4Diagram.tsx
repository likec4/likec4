// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as t from '@likec4/core/types'
import type { EnabledFeatures } from './context/DiagramFeatures'
import type { DiagramActorRef } from './likec4diagram/state/types'
import { useActorRef } from '@xstate/react'
import { type FitViewOptions, ReactFlowProvider as XYFlowProvider } from '@xyflow/react'
import { type PropsWithChildren, Profiler, useState } from 'react'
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
  type ElementIconRenderer,
  type LikeC4DiagramEventHandlers,
  type LikeC4DiagramProps,
  type LikeC4DiagramPropsNormalized,
  useNormalizedDiagramProps,
} from './LikeC4Diagram.props'
import { LikeC4DiagramCanvasLayer, LikeC4DiagramUI } from './likec4diagram/DiagramUI'
import { type LikeC4DiagramXYFlowProps, LikeC4DiagramXYFlow } from './likec4diagram/DiagramXYFlow'
import {
  DiagramActorProvider,
  DiagramActorSync,
} from './likec4diagram/state/DiagramActorProvider'
import { useDiagramActorLogic } from './likec4diagram/state/useDiagramActorLogic'
import { LikeC4Styles } from './LikeC4Styles'
import { pickViewBounds } from './utils/view-bounds'

export type { LikeC4DiagramProps } from './LikeC4Diagram.props'

const noop = () => {}

/**
 * Low-level component to display LikeC4 view
 * Expects CSS to be injected
 *
 * Use {@link ReactLikeC4} or {@link LikeC4View} for ready-to-use component
 */
export const LikeC4Diagram = /* @__PURE__ */ customizable('LikeC4Diagram')(
  <A extends t.Any = t.Any>({ children, background, reactFlowProps, renderNodes, ...props }: LikeC4DiagramProps<A>) => {
    return (
      <Profiler id="LikeC4Diagram" onRender={noop}>
        <LikeC4DiagramProvider {...props}>
          <LikeC4DiagramCanvas
            background={background}
            reactFlowProps={reactFlowProps}
            renderNodes={renderNodes}
            initialWidth={props.initialWidth}
            initialHeight={props.initialHeight}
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
     * Diagram actor owned by the host, from `startDiagramActor`.
     * Then the props only set the container (features, handlers, icons...): the host feeds the actor.
     * It may change to another one: the canvas stays and shows it.
     * Without it the provider creates its own from the props, feeds it the props, and stops it on unmount.
     */
    actorRef?: DiagramActorRef | undefined
  }

/**
 * The diagram's root container and diagram actor, without the canvas.
 * Lets a host lay out its own UI around {@link LikeC4DiagramCanvas} and still use
 * the diagram hooks (`useDiagram`, `useDiagramSelector`) anywhere inside.
 * The xyflow store belongs to the canvas: outside of it there are no xyflow hooks.
 *
 * Made of {@link LikeC4DiagramContainer} and {@link DiagramActorProvider}: a host owning its actor
 * may use these two directly.
 */
export function LikeC4DiagramProvider<A extends t.Any = t.Any>(
  { children, actorRef, ...props }: LikeC4DiagramProviderProps<A>,
) {
  const normalized = useNormalizedDiagramProps(props)
  return (
    <LikeC4DiagramContainer
      id={normalized.id}
      className={normalized.className}
      renderIcon={normalized.renderIcon}
      isReducedGraphicsMode={normalized.isReducedGraphicsMode}
      features={normalized.features}
      handlers={normalized.handlers}
    >
      {actorRef
        ? <DiagramActorProvider actorRef={actorRef}>{children}</DiagramActorProvider>
        : <LikeC4DefaultDiagramActor props={normalized}>{children}</LikeC4DefaultDiagramActor>}
    </LikeC4DiagramContainer>
  )
}

export type LikeC4DiagramCanvasProps = LikeC4DiagramXYFlowProps & {
  /**
   * Size of the canvas before it is measured (server rendering), the view bounds if not set
   */
  initialWidth?: number | undefined
  initialHeight?: number | undefined
  /**
   * The popover of the relationships of an edge, on hover or selection. A host that shows them itself
   * (listening to `edgeClick`) leaves it out.
   * @default true
   */
  relationshipPopover?: boolean | undefined
}

/**
 * The canvas with its own xyflow store, and what lives on it in its coordinates
 * (sticky sequence actors, relationship popover). The standard UI around it is {@link LikeC4DiagramUI}.
 * Must be rendered inside {@link DiagramActorProvider}, fills the root container.
 * Starts from the diagram actor; it may unmount and mount again while the actor lives on.
 */
export function LikeC4DiagramCanvas(
  { children, initialWidth, initialHeight, relationshipPopover, ...props }: LikeC4DiagramCanvasProps,
) {
  return (
    <LikeC4DiagramXYFlowProvider initialWidth={initialWidth} initialHeight={initialHeight}>
      <LikeC4DiagramXYFlow {...props}>
        {children}
      </LikeC4DiagramXYFlow>
      <LikeC4DiagramCanvasLayer relationshipPopover={relationshipPopover} />
    </LikeC4DiagramXYFlowProvider>
  )
}

export type LikeC4DiagramContainerProps = PropsWithChildren<{
  /**
   * Id of the root element: the diagram styles are scoped to it
   */
  id: string
  className?: string | undefined
  renderIcon?: ElementIconRenderer | null | undefined
  isReducedGraphicsMode?: boolean | undefined
  /**
   * The features the UI offers. Those the diagram actor checks too are its own: give the actor the same.
   */
  features: EnabledFeatures
  /**
   * The handlers the diagram calls; one left out is not handled
   */
  handlers: LikeC4DiagramEventHandlers
}>

/**
 * The root of a diagram: its DOM element (`id`, styles, portals) and what its UI reads from React context,
 * the features enabled and the event handlers. Holds no diagram actor: put {@link DiagramActorProvider} inside.
 */
export function LikeC4DiagramContainer({
  id,
  className,
  renderIcon,
  isReducedGraphicsMode = false,
  features,
  handlers,
  children,
}: LikeC4DiagramContainerProps) {
  return (
    <DiagramFeatures features={features}>
      <DiagramEventHandlers handlers={handlers}>
        <EnsureMantine>
          <FramerMotionConfig reducedMotion={isReducedGraphicsMode ? 'always' : undefined}>
            <IconRendererProvider value={renderIcon ?? null}>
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
 * The xyflow store of the canvas, from the nodes the diagram actor has. The first canvas fits the view;
 * a canvas mounted again leaves it to the actor, which puts the viewport back when the canvas attaches.
 */
function LikeC4DiagramXYFlowProvider(
  { initialWidth, initialHeight, children }: PropsWithChildren<
    Pick<LikeC4DiagramCanvasProps, 'initialWidth' | 'initialHeight'>
  >,
) {
  const actorRef = useDiagramActorRef()
  const [{ remount, initialFitView, ...initials }] = useState(() => {
    const { context } = actorRef.getSnapshot()
    const { view, dynamicViewVariant, fitView, fitViewPadding, initialZoom, minZoom, maxZoom, xynodes, xyedges } =
      context
    // The actor already had a canvas
    const remount = context.initialized.xyflow
    const bounds = pickViewBounds(view, dynamicViewVariant)
    return ({
      remount,
      initialFitView: initialZoom === undefined && fitView === true,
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

type NormalizedProps = PropsWithChildren<{ props: LikeC4DiagramPropsNormalized }>

/**
 * The diagram actor created from the props, which lives as long as this component, and fed the props
 */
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
  return (
    <>
      <DiagramActorProvider actorRef={actorRef}>{children}</DiagramActorProvider>
      {/* After the children: its effects run after theirs, as they did from the parent */}
      <DiagramActorSync
        actorRef={actorRef}
        view={view}
        projectId={projectId}
        zoomable={zoomable}
        pannable={pannable}
        fitView={fitView}
        initialZoom={initialZoom}
        fitViewPadding={fitViewPadding}
        nodesSelectable={props.nodesSelectable}
        where={where}
        dynamicViewVariant={dynamicViewVariant}
        relationshipBrowserScope={relationshipBrowserScope}
        minZoom={minZoom}
        maxZoom={maxZoom}
      />
    </>
  )
}
