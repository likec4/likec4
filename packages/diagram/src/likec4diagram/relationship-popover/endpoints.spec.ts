import { scalar } from '@likec4/core'
import { Builder } from '@likec4/core/builder'
import { LikeC4Model } from '@likec4/core/model'
import { describe, expect, it } from 'vitest'
import { endpointFqn, getEndpointId } from './endpoints'

const parsed = Builder
  .specification({
    elements: ['system', 'component'],
    deployments: ['env', 'vm'],
  })
  .model(({ system, component, rel }, _) =>
    _(
      system('source'),
      system('two').with(
        component('params').with(
          component('counter'),
        ),
      ),
      rel('source', 'two'),
    )
  )
  .deployment(({ env, vm, instanceOf }, _) =>
    _(
      env('prod').with(
        vm('vm').with(
          instanceOf('source'),
          instanceOf('two1', 'two'),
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

  it('shortens an element inside an instance from the node it is drawn on', () => {
    expect(getEndpointId(toInside, 'target', { id: 'prod.vm.two1' as scalar.NodeId })).toEqual({
      full: 'prod.vm.two1.params.counter',
      short: 'two1.params.counter',
    })
    expect(getEndpointId(toInside, 'target', { id: 'prod.vm' as scalar.NodeId })).toEqual({
      full: 'prod.vm.two1.params.counter',
      short: 'vm.two1.params.counter',
    })
  })

  it('shortens model relationships from the element of the node', () => {
    const relation = [...model.relationships()][0]!
    expect(getEndpointId(relation, 'target', { id: 'whatever' as scalar.NodeId, modelRef: scalar.Fqn('two') }))
      .toEqual({ full: 'two', short: 'two' })
  })
})
