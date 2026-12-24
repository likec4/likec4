import { describe, expect, it } from 'vitest'
import { Builder } from '../../../builder'
import { $exclude, $include, computeView } from './fixture'
import { TestHelper } from './TestHelper'

describe('cleanCrossBoundaryConnections', () => {
  it('should keep relations inside boundary', () => {
    const { nodeIds, edgeIds } = computeView(
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone2.*'),
    )
    expect.soft(nodeIds).toEqual([
      'prod.eu.zone1',
      'prod.eu.zone2',
      'prod.eu.zone1.ui',
      'prod.eu.zone2.ui',
      'prod.eu.zone1.api',
      'prod.eu.zone2.api',
    ])
    expect(edgeIds).toEqual([
      'prod.eu.zone1.ui:prod.eu.zone1.api',
      'prod.eu.zone2.ui:prod.eu.zone2.api',
    ])
  })

  it('should keep relations inside boundary (2)', () => {
    const { nodeIds, edgeIds } = computeView(
      $include('customer'),
      $include('acc.testCustomer'),
      $include('prod._'),
      $include('acc._'),
    )
    expect(nodeIds).toEqual([
      'customer',
      'acc',
      'prod',
      'acc.testCustomer',
      'prod.eu',
      'acc.eu',
      'prod.us',
    ])
    expect(edgeIds).toEqual([
      'customer:prod.eu',
      'customer:prod.us',
      'prod.eu:prod.us',
      'acc.testCustomer:acc.eu',
    ])
  })

  it('should keep relations inside boundary and remove redundant edges', () => {
    const { nodeIds, edgeIds } = computeView(
      $include('prod.eu.zone1'),
      $include('prod.eu.zone2'),
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone2.*'),
    )
    expect.soft(nodeIds).toEqual([
      'prod.eu.zone1',
      'prod.eu.zone2',
      'prod.eu.zone1.ui',
      'prod.eu.zone2.ui',
      'prod.eu.zone1.api',
      'prod.eu.zone2.api',
    ])
    expect(edgeIds).toEqual([
      'prod.eu.zone1.ui:prod.eu.zone1.api',
      'prod.eu.zone2.ui:prod.eu.zone2.api',
    ])
  })

  it('should exclude same-targeted relations from outer scope', () => {
    const { nodeIds, edgeIds } = computeView(
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone2'),
    )
    expect.soft(nodeIds).toEqual([
      'prod.eu.zone1',
      'prod.eu.zone1.ui',
      'prod.eu.zone1.api',
      'prod.eu.zone2',
    ])
    expect(edgeIds).toEqual([
      'prod.eu.zone1.ui:prod.eu.zone1.api',
    ])
  })

  it('should remove redundant edges based on deployment relations', () => {
    const { nodeIds, edgeIds, edges } = computeView(
      $include('prod.*'),
      $include('prod.eu.db'),
      $include('prod.us.db'),
    )
    expect.soft(nodeIds).toEqual([
      'prod.eu',
      'prod.eu.db',
      'prod.us',
      'prod.us.db',
    ])
    expect(edgeIds).toEqual([
      'prod.eu.db:prod.us.db',
    ])
    const [edge] = edges
    expect(edge).toMatchObject({
      label: 'replicates',
      color: 'green',
    })
  })

  describe('relations included by their exact endpoints', () => {
    const insideZone1 = 'prod.eu.zone1.ui -> prod.eu.zone1.api'
    const acrossZones = 'prod.eu.zone2.ui -> prod.eu.zone1.api'

    it('should keep relation next to the same relation inside boundary', () => {
      const expected = [
        'prod.eu.zone1.ui:prod.eu.zone1.api',
        'prod.eu.zone2.ui:prod.eu.zone1.api',
      ]
      expect.soft(computeView($include(insideZone1), $include(acrossZones)).edgeIds.sort()).toEqual(expected)
      expect.soft(computeView($include(acrossZones), $include(insideZone1)).edgeIds.sort()).toEqual(expected)
      expect.soft(computeView($include(acrossZones), $include('prod.eu.zone1.*')).edgeIds.sort()).toEqual(expected)
      expect(computeView($include('prod.eu.zone1.*'), $include(acrossZones)).edgeIds.sort()).toEqual(expected)
    })

    it('should keep relation to a node that has the same relation inside', () => {
      const { edgeIds } = computeView(
        $include('prod.eu.zone1.*'),
        $include('prod.eu.zone2.ui -> prod.eu.zone1'),
      )
      expect(edgeIds.sort()).toEqual([
        'prod.eu.zone1.ui:prod.eu.zone1.api',
        'prod.eu.zone2.ui:prod.eu.zone1',
      ])
    })

    it('should not add internal relations to a relation between nodes', () => {
      const { edges } = computeView(
        $include('prod.eu'),
        $include('prod.us'),
        $include('prod.us -> prod.eu'),
      )
      expect(edges.map(e => e.label)).toEqual(['replicates'])
    })

    it('should still remove other relations across boundaries', () => {
      const { edgeIds } = computeView(
        $include('prod.eu.zone1.*'),
        $include('prod.eu.zone2.*'),
        $include(acrossZones),
      )
      expect(edgeIds.sort()).toEqual([
        'prod.eu.zone1.ui:prod.eu.zone1.api',
        'prod.eu.zone2.ui:prod.eu.zone1.api',
        'prod.eu.zone2.ui:prod.eu.zone2.api',
      ])
    })

    it('should not keep relation matched by a selector', () => {
      const { edgeIds } = computeView(
        $include(insideZone1),
        $include('prod.eu.zone2.* -> prod.eu.zone1.api'),
      )
      expect(edgeIds).toEqual([
        'prod.eu.zone1.ui:prod.eu.zone1.api',
      ])
    })

    it('should forget excluded relation', () => {
      const { edgeIds } = computeView(
        $include(insideZone1),
        $include(acrossZones),
        $exclude(acrossZones),
        $include('prod.eu.zone2.*'),
      )
      expect(edgeIds.sort()).toEqual([
        'prod.eu.zone1.ui:prod.eu.zone1.api',
        'prod.eu.zone2.ui:prod.eu.zone2.api',
      ])
    })

    describe('with a condition', () => {
      const t = TestHelper.from(
        Builder
          .specification({
            elements: { app: {} },
            deployments: { region: {} },
            tags: { sync: {}, async: {} },
          })
          .model(({ app, rel }, _) =>
            _(
              app('ui'),
              app('api'),
              rel('ui', 'api', { title: 'calls', tags: ['sync'] }),
              rel('ui', 'api', { title: 'notifies', tags: ['async'] }),
            )
          )
          .deployment(({ region, instanceOf }, _) =>
            _(
              region('eu').with(instanceOf('ui'), instanceOf('api')),
              region('us').with(instanceOf('ui')),
            )
          ),
      )
      const { $include, $exclude } = t
      const acrossRegions = 'us.ui -> eu.api'

      const labelAcrossRegions = (...rules: Parameters<typeof t.computeView>) =>
        t.computeView(...rules).edges.find(e => e.id === acrossRegions)?.label

      it('should keep only relations that satisfy the condition', () => {
        const onlySync = { where: 'tag is #sync' } as const
        expect.soft(labelAcrossRegions($include('eu.*'), $include(acrossRegions, onlySync))).toBe('calls')
        expect.soft(labelAcrossRegions($include('eu.*'), $include(acrossRegions, onlySync), $include('us.*'))).toBe(
          'calls',
        )
        expect(labelAcrossRegions($include('us.*'), $include(acrossRegions, onlySync), $include('eu.*'))).toBe('calls')
      })

      it('should forget relations that satisfy the excluded condition', () => {
        const label = labelAcrossRegions(
          $include('eu.*'),
          $include(acrossRegions),
          $exclude(acrossRegions, { where: 'tag is #async' }),
          $include('us.*'),
        )
        expect(label).toBe('calls')
      })
    })
  })
})
