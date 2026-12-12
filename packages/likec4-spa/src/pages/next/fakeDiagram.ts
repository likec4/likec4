import type { DiagramActorRef } from '@likec4/diagram'
import { type Actor, type AnyEventObject, createActor, emit, setup } from 'xstate'

/**
 * Stands in for a diagram actor: emits whatever it is told to, as a diagram emits its events
 */
export const fakeDiagramMachine = setup({
  types: {
    events: {} as { type: 'emit'; event: AnyEventObject },
    emitted: {} as AnyEventObject,
  },
}).createMachine({
  on: {
    emit: {
      actions: emit(({ event }) => event.event),
    },
  },
})

export type FakeDiagram = Actor<typeof fakeDiagramMachine>

export function fakeDiagrams() {
  const diagrams: FakeDiagram[] = []
  const createDiagram = () => {
    const diagram = createActor(fakeDiagramMachine).start()
    diagrams.push(diagram)
    // A partial stand-in: the tab only listens to it and stops it
    return diagram as unknown as DiagramActorRef
  }
  return { diagrams, createDiagram }
}

export const startWalkthrough = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'walkthroughStarted' } })
export const stopWalkthrough = (diagram: FakeDiagram) =>
  diagram.send({ type: 'emit', event: { type: 'walkthroughStopped' } })
