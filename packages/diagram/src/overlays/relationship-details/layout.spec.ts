import { Builder } from '@likec4/core/builder'
import { nonNullable } from '@likec4/core/utils'
import { describe, expect, it } from 'vitest'
import { computeEdgeDetailsViewData } from './compute'
import { layoutRelationshipDetails } from './layout'

describe('layoutRelationshipDetails', () => {
  it('does not stack the elements inside a container with `multiple true`', () => {
    const model = Builder
      .specification({
        elements: {
          system: {},
        },
      })
      .model(({ system, rel }, _) =>
        _(
          system('client'),
          system('cluster', { style: { multiple: true, opacity: 20 } }),
          system('cluster.node'),
          system('cluster.node.api'),
          system('cluster.node.worker', { style: { multiple: true } }),
          rel('client', 'cluster.node.api'),
          rel('client', 'cluster.node.worker'),
        )
      )
      .views(({ view, $include }, _) => _(view('index').with($include('client'), $include('cluster'))))
      .toLikeC4Model()

    const scope = model.view('index')
    const edge = nonNullable([...scope.edges()][0])
    const { nodes } = layoutRelationshipDetails(computeEdgeDetailsViewData([edge.id], scope), scope)
    const styleOf = (fqn: string) => nodes.find(n => n.modelRef === fqn)?.style

    expect(styleOf('cluster')).toMatchObject({ multiple: true, opacity: 20 })
    expect(styleOf('cluster.node')).toMatchObject({ opacity: 20 })
    expect(styleOf('cluster.node')).not.toHaveProperty('multiple')
    expect(styleOf('cluster.node.api')).not.toHaveProperty('multiple')
    expect(styleOf('cluster.node.worker')).toMatchObject({ multiple: true })
  })
})
