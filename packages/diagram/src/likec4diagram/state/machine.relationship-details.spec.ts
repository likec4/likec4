import type { RelationshipDetailsTypes } from '../../overlays/relationship-details/_types'
import type { RelationshipDetailsRequest } from '../../overlays/relationship-details/actor'
import { scalar } from '@likec4/core/types'
import { describe } from 'vitest'
import { createActor, setup } from 'xstate'
import { relationshipDetailsLogic } from '../../overlays/relationship-details/actor'
import { defaultBounds, it, mockCanvas } from './__tests__/fixtures'

const between = { source: scalar.Fqn('cloud'), target: scalar.Fqn('amazon') }

describe('relationship details shown by the host', () => {
  it('opens in the overlay by default, and emits as well', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ features: { enableRelationshipDetails: true } })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipDetails', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipDetails', params: between })

    expect(diagram.snapshot.children.overlays?.getSnapshot().context.overlays.map(o => o.type)).toEqual([
      'relationshipDetails',
    ])
    expect(emitted).toEqual([
      { type: 'openRelationshipDetails', params: between, viewId: diagram.context.view.id },
    ])
  })

  it('opens no overlay when the host overrides the guard', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      features: { enableRelationshipDetails: true },
      guards: { 'relationshipDetails: in overlay': () => false },
    })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipDetails', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipDetails', params: between })
    diagram.send({ type: 'open.relationshipDetails', params: { edgeId: scalar.EdgeId('e1') } })

    expect(emitted).toEqual([
      { type: 'openRelationshipDetails', params: between, viewId: diagram.context.view.id },
      { type: 'openRelationshipDetails', params: { edgeId: 'e1' }, viewId: diagram.context.view.id },
    ])
    expect(diagram.snapshot.children.overlays?.getSnapshot().context.overlays ?? []).toEqual([])
  })

  it('emits nothing while the feature is off', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      features: { enableRelationshipDetails: false },
      guards: { 'relationshipDetails: in overlay': () => false },
    })
    const emitted: unknown[] = []
    diagram.actor.on('openRelationshipDetails', e => emitted.push(e))

    diagram.send({ type: 'open.relationshipDetails', params: between })

    expect(emitted).toEqual([])
  })
})

describe('relationship details: requests to the parent', () => {
  it('asks its parent to open the source of a clicked relationship', ({ expect }) => {
    const requests: RelationshipDetailsRequest[] = []
    const parent = createActor(
      setup({
        types: { events: {} as RelationshipDetailsRequest },
        actors: { details: relationshipDetailsLogic },
      }).createMachine({
        invoke: {
          id: 'details',
          src: 'details',
          input: { ...between, viewId: scalar.ViewId('index') },
        },
        on: {
          'relationshipDetails.openSource': {
            actions: ({ event }) => requests.push(event),
          },
        },
      }),
    ).start()

    const details = parent.getSnapshot().children.details
    if (!details) {
      throw new Error('Relationship details actor was not created')
    }
    // ready: its canvas mounted and its layout there
    const canvas = mockCanvas<RelationshipDetailsTypes.AnyNode, RelationshipDetailsTypes.Edge>()
    details.send({ type: 'xyflow.init', instance: canvas.instance, store: canvas.xystore })
    details.send({ type: 'update.layoutData', data: { nodes: [], edges: [], bounds: defaultBounds } })

    // what an edge click on the canvas sends: only the relation of its data matters here
    const edge = { data: { relationId: scalar.RelationId('rel1') } } as unknown as RelationshipDetailsTypes.Edge
    details.send({ type: 'xyflow.edgeClick', edge })

    expect(requests).toEqual([{ type: 'relationshipDetails.openSource', relation: 'rel1' }])
    parent.stop()
  })
})
