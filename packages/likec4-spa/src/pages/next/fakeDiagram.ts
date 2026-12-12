import type { DiagramActorRef } from '@likec4/diagram'
import type { DiagramLogic } from './shell.machine'
import { type Actor, type AnyEventObject, createActor, emit, setup } from 'xstate'

/**
 * Stands in for a diagram actor: emits whatever it is told to, as a diagram emits its events
 */
export const fakeDiagramMachine = setup({
  types: {
    input: {} as Record<string, unknown>,
    context: {} as { input: Record<string, unknown> },
    events: {} as { type: 'emit'; event: AnyEventObject },
    emitted: {} as AnyEventObject,
  },
}).createMachine({
  // what it was created with, for the tests to check
  context: ({ input }) => ({ input }),
  on: {
    emit: {
      actions: emit(({ event }) => event.event),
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
