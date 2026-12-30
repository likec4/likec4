import type { DiagramActorRef } from '@likec4/diagram'
import type { DiagramLogic } from './shell.machine'
import { type Actor, type AnyEventObject, assign, createActor, emit, setup } from 'xstate'

/**
 * What the shell saves of a diagram and asks it for, as a fresh one has it
 */
const diagramState = {
  viewport: { x: 0, y: 0, zoom: 1 },
  viewportChangedManually: false,
  viewportBefore: null as null | { wasChangedManually: boolean; value: { x: number; y: number; zoom: number } },
  dynamicViewVariant: 'diagram' as 'diagram' | 'sequence',
  activeWalkthrough: null as null | { stepId: string },
  focusedNode: null as string | null,
  collapsedSequenceFlows: {} as Record<string, boolean>,
  /**
   * The last navigation, for the tab to keep the element navigated from
   */
  lastOnNavigate: null as null | { fromView: string; toView: string; fromNode: string | null },
  /**
   * For the edit toggle (`selectEditToggle`): no editor, read-only
   */
  view: { _type: 'element' } as object,
  /**
   * What is selected on the canvas, for a shared link
   */
  xynodes: [] as Array<{ selected: boolean; data: { id: string } }>,
  xyedges: [] as Array<{ selected: boolean; data: { id: string } }>,
  /**
   * The size of the canvas
   */
  xystore: { getState: () => ({ width: 1000, height: 800 }) },
  projectId: undefined as unknown,
  features: { enableEditor: false },
  toggledFeatures: { enableReadOnly: true },
}

type FakeDiagramContext = typeof diagramState & {
  /**
   * What it was created with, for the tests to check
   */
  input: Record<string, unknown>
}

/**
 * Stands in for a diagram actor: emits whatever it is told to, as a diagram emits its events,
 * and has what it is told to (`set`) in its context
 */
export const fakeDiagramMachine = setup({
  types: {
    input: {} as Record<string, unknown>,
    context: {} as FakeDiagramContext,
    events: {} as
      | { type: 'emit'; event: AnyEventObject }
      | { type: 'set'; context: Partial<typeof diagramState> }
      | { type: 'update.view'; view: object },
    emitted: {} as AnyEventObject,
  },
}).createMachine({
  context: ({ input }) => ({
    ...diagramState,
    view: { ...diagramState.view, ...input['view'] as object | undefined },
    projectId: input['projectId'],
    input,
  }),
  on: {
    emit: {
      actions: emit(({ event }) => event.event),
    },
    'update.view': {
      actions: assign(({ event }) => ({ view: { ...diagramState.view, ...event.view } })),
    },
    set: {
      actions: assign(({ event }) => event.context),
    },
  },
})

export type FakeDiagram = Actor<typeof fakeDiagramMachine>

/**
 * Logic standing in for the diagram's, for the shell to create diagrams with
 */
// A partial stand-in: the tab only listens to the diagram and stops it
export const fakeDiagramLogic = fakeDiagramMachine as unknown as DiagramLogic

/**
 * A fake diagram, as the shell or a test created it
 */
export function asFake(diagram: DiagramActorRef): FakeDiagram {
  return diagram as unknown as FakeDiagram
}

/**
 * A started fake diagram, as a diagram actor
 */
export function createFakeDiagram(): DiagramActorRef {
  return createActor(fakeDiagramMachine, { input: {} }).start() as unknown as DiagramActorRef
}

export const startWalkthrough = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'walkthroughStarted' } })

export const stopWalkthrough = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'walkthroughStopped' } })

export const startComparing = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'comparingStarted' } })

export const stopComparing = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'comparingStopped' } })
