import type { LayoutedView as DiagramView, ProjectId } from '@likec4/core'
import type { DiagramActorInput } from './DiagramActorProvider'
import type { DiagramActorRef } from './types'
import { useMemo } from 'react'
import { createActor } from 'xstate'
import { FitViewPaddings } from '../../base'
import { DefaultFeatures } from '../../context'
import { useEditorActorLogic } from '../../editor/useEditorActorLogic'
import { type DiagramMachineLogic, diagramMachine } from './machine'

/**
 * Creates a diagram actor owned by the host, started and waiting for its canvas.
 * Pass it to {@link DiagramActorProvider}: nothing feeds it then, the host sends it what changes
 * (`update.view`, `update.inputs`, `update.features`). Stop it when it is no longer needed.
 *
 * @param input what differs from the defaults: features, padding, zoom...
 */
export function startDiagramActor({ logic, view, projectId = 'default' as ProjectId, input }: {
  logic?: DiagramMachineLogic
  view: DiagramView
  projectId?: ProjectId | undefined
  input?: DiagramActorInput | undefined
}): DiagramActorRef {
  const resolvedLogic = logic ?? diagramMachine
  const actor = createActor(resolvedLogic, {
    systemId: 'diagram',
    input: {
      zoomable: true,
      pannable: true,
      fitView: true,
      nodesDraggable: false,
      nodesSelectable: true,
      fitViewPadding: { x: FitViewPaddings.default, y: FitViewPaddings.default },
      where: null,
      relationshipBrowserScope: 'view',
      features: DefaultFeatures,
      ...input,
      view,
      projectId,
    },
  })
  actor.start()
  // The system typed with the diagram's actors, as `useActorRef` gives it
  return actor as DiagramActorRef
}

export function extendDiagramActorLogic(
  logic: (logic: DiagramMachineLogic) => DiagramMachineLogic,
): DiagramMachineLogic {
  return logic(diagramMachine)
}

/**
 * Logic of the diagram actor, with the editor wired to the `LikeC4EditorProvider` above, if any.
 * Pass it to {@link startDiagramActor} to create an actor that outlives the diagram components.
 */
export function useDiagramActorLogic(): DiagramMachineLogic {
  const editor = useEditorActorLogic()
  return useMemo(() => diagramMachine.provide({ actors: { editor } }), [editor])
}
