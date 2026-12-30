import { scalar } from '@likec4/core'
import { Builder } from '@likec4/core/builder'
import { LikeC4Model } from '@likec4/core/model'
import { describe, expect, it } from 'vitest'
import { endpointFqn, getEndpoint } from './endpoints'

const parsed = Builder
  .specification({
    elements: ['system', 'component'],
    deployments: ['env', 'vm'],
  })
  .model(({ system, component, rel }, _) =>
    _(
      system('source', 'Ordering'),
      system('two', 'Inventory').with(
        component('params').with(
          component('counter', 'Stock counter'),
        ),
      ),
      rel('source', 'two'),
    )
  )
  .deployment(({ env, vm, instanceOf }, _) =>
    _(
      env('prod').with(
        vm('vm').with(
          instanceOf('source', 'source', { title: '   ' }),
          instanceOf('two1', 'two', { title: 'Production inventory' }),
        ),
      ),
    )
  )
  .build()

const model = LikeC4Model.create({
  ...parsed,
  deployments: {
    ...parsed.deployments,
    relations: {
      ...parsed.deployments.relations,
      [scalar.RelationId('to-inside')]: {
        id: scalar.RelationId('to-inside'),
        source: { deployment: scalar.DeploymentFqn('prod.vm.source') },
        target: { deployment: scalar.DeploymentFqn('prod.vm.two1'), element: scalar.Fqn('two.params.counter') },
      },
      [scalar.RelationId('to-instance')]: {
        id: scalar.RelationId('to-instance'),
        source: { deployment: scalar.DeploymentFqn('prod.vm.source') },
        target: { deployment: scalar.DeploymentFqn('prod.vm.two1') },
      },
    },
  },
})

const toInside = model.deployment.relationship('to-inside')
const toInstance = model.deployment.relationship('to-instance')

describe('relationship popover endpoints', () => {
  it('appends the path of an element inside a deployed instance', () => {
    expect(endpointFqn(toInside.target)).toBe('prod.vm.two1.params.counter')
    expect(endpointFqn(toInside.source)).toBe('prod.vm.source')
  })

  it('keeps the instance id when the endpoint is the instance', () => {
    expect(endpointFqn(toInstance.target)).toBe('prod.vm.two1')
  })

  it('uses the title of the nested element or the instance itself', () => {
    const node = { id: scalar.NodeId('prod.vm.two1') }
    expect(getEndpoint(toInside, 'target', node)).toEqual({
      id: 'prod.vm.two1.params.counter',
      label: 'Stock counter',
    })
    expect(getEndpoint(toInstance, 'target', node)).toEqual({
      id: 'prod.vm.two1',
      label: 'Production inventory',
    })
  })

  it('falls back to the path from the diagram node for a blank title', () => {
    expect(getEndpoint(toInside, 'source', { id: scalar.NodeId('prod.vm') })).toEqual({
      id: 'prod.vm.source',
      label: 'vm.source',
    })
  })

  it('uses the titles of the model relationship endpoints', () => {
    const relation = [...model.relationships()][0]!
    expect(getEndpoint(relation, 'source', { id: scalar.NodeId('source'), modelRef: scalar.Fqn('source') }))
      .toEqual({ id: 'source', label: 'Ordering' })
    expect(getEndpoint(relation, 'target', { id: scalar.NodeId('two'), modelRef: scalar.Fqn('two') }))
      .toEqual({ id: 'two', label: 'Inventory' })
  })
})
