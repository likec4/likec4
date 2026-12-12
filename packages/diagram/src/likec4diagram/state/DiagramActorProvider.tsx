// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { DiagramView, DynamicViewDisplayVariant, ProjectId, WhereOperator } from '@likec4/core/types'
import type { RelationshipBrowserScope, ViewPaddings } from '../../LikeC4Diagram.props'
import type { DiagramActorRef } from './types'
import { shallowEqual } from 'fast-equals'
import { type PropsWithChildren, memo, useEffect, useMemo } from 'react'
import { createActor } from 'xstate'
import { FitViewPaddings, MaxZoom, MinZoom } from '../../base/const'
import { ComparingLayoutsProvider } from '../../context/ComparingLayoutsContext'
import { CurrentViewModelProvider } from '../../context/CurrentViewModelProvider'
import { useDiagramEventHandlers } from '../../context/DiagramEventHandlers'
import { DefaultFeatures, DiagramFeatures, useEnabledFeatures } from '../../context/DiagramFeatures'
import { useEditorActorLogic } from '../../editor/useEditorActorLogic'
import {
  DiagramActorContextProvider,
  DiagramApiContextProvider,
  selectDiagramSnapshot,
  useDiagramSelector,
} from '../../hooks/safeContext'
import {
  useDiagram,
  useOnDiagramEvent,
} from '../../hooks/useDiagram'
import { useUpdateEffect } from '../../hooks/useUpdateEffect'
import { DiagramApi } from './diagram-api'
import { type DiagramMachineLogic, diagramMachine } from './machine'
import { deriveToggledFeatures, isComparingLayouts } from './machine.setup'
import { DiagramToggledFeaturesPersistence } from './persistence'

export type DiagramActorProviderProps = {
  projectId?: ProjectId | undefined
  view: DiagramView
  zoomable: boolean
  pannable: boolean
  fitView: boolean
  initialZoom?: number | undefined
  minZoom?: number | undefined
  maxZoom?: number | undefined
  nodesDraggable?: boolean
  nodesSelectable?: boolean
  fitViewPadding: ViewPaddings
  where?: WhereOperator | null
  dynamicViewVariant?: DynamicViewDisplayVariant | undefined
  relationshipBrowserScope: RelationshipBrowserScope
  /**
   * The diagram actor. The provider feeds it the props (on mount too) and never stops it:
   * whoever created it owns it. Must not change between renders.
   */
  actorRef: DiagramActorRef
}

/**
 * Logic of the diagram actor, with the editor wired to the `LikeC4EditorProvider` above, if any.
 * Pass it to {@link createDiagramActor} to create an actor that outlives the diagram components.
 */
export function useDiagramActorLogic(): DiagramMachineLogic {
  const editor = useEditorActorLogic()
  return useMemo(() => diagramMachine.provide({ actors: { editor } }), [editor])
}

/**
 * Creates a diagram actor owned by the host, started and waiting for its canvas.
 * Pass it to `LikeC4DiagramProvider` as `actorRef`; the provider sends it the props on mount.
 * Stop it when it is no longer needed.
 */
export function createDiagramActor({ logic, view, projectId = 'default' as ProjectId }: {
  logic: DiagramMachineLogic
  view: DiagramView
  projectId?: ProjectId | undefined
}): DiagramActorRef {
  const actor = createActor(logic, {
    systemId: 'diagram',
    input: {
      view,
      projectId,
      zoomable: true,
      pannable: true,
      fitView: true,
      nodesDraggable: false,
      nodesSelectable: true,
      fitViewPadding: { x: FitViewPaddings.default, y: FitViewPaddings.default },
      where: null,
      relationshipBrowserScope: 'view',
      features: DefaultFeatures,
    },
  })
  actor.start()
  // The system typed with the diagram's actors, as `useActorRef` gives it
  return actor as DiagramActorRef
}

/**
 * Provides the diagram actor to the children and feeds it the props.
 * Creates no actor: `LikeC4DiagramProvider` creates the default one, a host may pass its own.
 */
export function DiagramActorProvider({
  actorRef: actor,
  projectId = 'default' as ProjectId,
  view,
  zoomable,
  pannable,
  fitView,
  initialZoom,
  nodesDraggable = true,
  nodesSelectable: _nodesSelectable,
  fitViewPadding,
  where = null,
  minZoom = MinZoom,
  maxZoom = MaxZoom,
  children,
  dynamicViewVariant: _defaultVariant,
  relationshipBrowserScope,
}: PropsWithChildren<DiagramActorProviderProps>) {
  const features = useEnabledFeatures()
  const nodesSelectable = _nodesSelectable ?? (features.enableEditor || features.enableFocusMode)
  useEffect(() => {
    actor.send({ type: 'update.features', features })
  }, [features])

  useEffect(
    () =>
      actor.send({
        type: 'update.inputs',
        inputs: {
          zoomable,
          where,
          pannable,
          fitView,
          initialZoom,
          minZoom,
          maxZoom,
          fitViewPadding,
          nodesDraggable,
          nodesSelectable,
          relationshipBrowserScope,
        },
      }),
    [
      zoomable,
      where,
      pannable,
      fitView,
      initialZoom,
      minZoom,
      maxZoom,
      fitViewPadding,
      nodesDraggable,
      nodesSelectable,
      relationshipBrowserScope,
    ],
  )

  useEffect(() => {
    if (!_defaultVariant) return
    actor.send({ type: 'switch.dynamicViewVariant', variant: _defaultVariant })
  }, [_defaultVariant])

  useEffect(
    () => actor.send({ type: 'update.view', view, source: 'external', projectId }),
    [view, projectId],
  )

  const api = useMemo(() => DiagramApi.withActor(actor), [actor])

  return (
    <DiagramActorContextProvider value={actor}>
      <DiagramApiContextProvider value={api}>
        <CurrentViewModelProvider>
          <ToggledFeatures>
            {children}
          </ToggledFeatures>
          <PropagateDiagramActorEvents />
        </CurrentViewModelProvider>
      </DiagramApiContextProvider>
    </DiagramActorContextProvider>
  )
}

const selectToggledFeatures = selectDiagramSnapshot((snapshot) => ({
  toggledFeatures: deriveToggledFeatures(snapshot),
  isComparing: isComparingLayouts(snapshot),
}), (a, b) => a.isComparing === b.isComparing && shallowEqual(a.toggledFeatures, b.toggledFeatures))

function ToggledFeatures({ children }: PropsWithChildren) {
  const { toggledFeatures, isComparing } = useDiagramSelector(selectToggledFeatures)
  useUpdateEffect(() => {
    DiagramToggledFeaturesPersistence.write(toggledFeatures)
  }, [toggledFeatures])
  return (
    <DiagramFeatures overrides={toggledFeatures}>
      <ComparingLayoutsProvider value={isComparing}>
        {children}
      </ComparingLayoutsProvider>
    </DiagramFeatures>
  )
}

const PropagateDiagramActorEvents = memo(() => {
  const diagram = useDiagram()

  const handlers = useDiagramEventHandlers()

  useOnDiagramEvent('openSource', ({ params }) => {
    return handlers.onOpenSource?.(params)
  })
  useOnDiagramEvent('navigateTo', ({ viewId }) => handlers.onNavigateTo?.(viewId))
  // useOnDiagramEvent('onChange', ({ change }) => handlers.onChange?.({ change }))
  useOnDiagramEvent('onLayoutTypeChange', ({ layoutType }) => {
    handlers.onLayoutTypeChange?.(layoutType)
  })
  useOnDiagramEvent(
    'initialized',
    ({ instance: xyflow }) => {
      try {
        handlers.onInitialized?.({ diagram, xyflow })
      } catch (error) {
        console.error(error)
      }
    },
    { once: true },
  )

  return null
})
PropagateDiagramActorEvents.displayName = 'PropagateDiagramActorEvents'
