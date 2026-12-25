import type { DeploymentFqn, Fqn, NodeId, ViewId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type AnyEventObject, createActor, createMachine, fromTransition } from 'xstate'
import { type SearchActorRef, searchActorLogic } from './searchActor'

const openView = 'prod' as ViewId
const otherView = 'other' as ViewId
const api = 'cloud.api' as Fqn
const apiInstance = 'prod.zone.api' as DeploymentFqn as string as NodeId

const diagram = fromTransition(
  (context, event: AnyEventObject) => ({ ...context, received: [...context.received, event] }),
  {
    view: { id: openView },
    xynodes: [
      { id: 'prod.zone', data: {} },
      { id: apiInstance, data: { modelFqn: api } },
    ],
    received: [] as AnyEventObject[],
  },
)

/** Picks a result in the search and returns the events that the diagram receives */
function pickResult(result: { viewId: ViewId; focusOnElement?: Fqn; focusOnNode?: NodeId }) {
  const { system } = createActor(createMachine({
    invoke: [
      { src: diagram, systemId: 'diagram' },
      { src: searchActorLogic, systemId: 'search' },
    ],
  })).start()
  const search = system.get('search') as SearchActorRef
  search.send({ type: 'open' })
  search.send({ type: 'navigate.to', ...result })
  search.send({ type: 'animation.presence.end' })
  return system.get('diagram').getSnapshot().context.received
}

describe('searchActor', () => {
  it('focuses the node of a deployment node in the open view', () => {
    expect(pickResult({ viewId: openView, focusOnNode: 'prod.zone' as NodeId })).toEqual([
      { type: 'focus.node', nodeId: 'prod.zone', autoUnfocus: true },
    ])
  })

  it('focuses the instance of a model element in the open deployment view', () => {
    expect(pickResult({ viewId: openView, focusOnElement: api })).toEqual([
      { type: 'focus.node', nodeId: apiInstance, autoUnfocus: true },
    ])
  })

  it('navigates to another view with the node to focus', () => {
    expect(pickResult({ viewId: otherView, focusOnNode: 'prod.zone' as NodeId })).toEqual([
      expect.objectContaining({ type: 'navigate.to', viewId: otherView, focusOnNode: 'prod.zone' }),
    ])
  })
})
