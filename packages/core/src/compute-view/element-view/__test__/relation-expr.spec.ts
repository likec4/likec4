import { pick } from 'remeda'
import { describe, expect, it } from 'vitest'
import { Builder } from '../../../builder'
import { $exclude, $include, $participant, $where, computeView } from './fixture'
import { TestHelper } from './TestHelper'

describe('relation-expr', () => {
  it('should be empty if no relations', () => {
    const { nodeIds, edgeIds } = computeView([$include('customer -> support')])
    expect(nodeIds).toEqual([])
    expect(edgeIds).toEqual([])
  })

  it('* -> *', () => {
    const { nodeIds, edgeIds } = computeView([$include('* -> *')])
    expect(nodeIds).toEqual([
      'customer',
      'support',
      'cloud',
      'email',
      'amazon',
    ])
    expect(edgeIds).toEqual([
      'customer:cloud',
      'support:cloud',
      'cloud:email',
      'cloud:amazon',
      'email:cloud',
    ])
  })

  it('* -> * where', () => {
    const test1 = computeView([
      $include('* -> *', {
        where: {
          or: [
            { tag: { eq: 'next' } },
            { tag: { eq: 'aws' } },
            { tag: { eq: 'storage' } },
          ],
        },
      }),
    ])
    expect(pick(test1, ['edgeIds', 'nodeIds'])).toEqual({
      'edgeIds': [
        'cloud.backend.storage:amazon.s3',
        'cloud.backend.graphql:cloud.backend.storage',
        'cloud.frontend.dashboard:cloud.backend.graphql',
      ],
      'nodeIds': [
        'cloud',
        'cloud.frontend.dashboard',
        'cloud.backend.graphql',
        'cloud.backend.storage',
        'amazon',
        'amazon.s3',
      ],
    })

    const test2 = computeView([
      $include('* -> *', {
        where: {
          or: [
            { tag: { eq: 'next' } },
            { tag: { eq: 'aws' } },
            { tag: { eq: 'storage' } },
          ],
        },
      }),
      $exclude('* -> *', {
        tag: { eq: 'storage' },
      }),
    ])
    expect(pick(test2, ['edgeIds', 'nodeIds'])).toEqual({
      'edgeIds': [
        'cloud.frontend.dashboard:cloud.backend.graphql',
        'cloud:amazon',
      ],
      'nodeIds': [
        'cloud',
        'cloud.frontend.dashboard',
        'amazon',
        'cloud.backend.graphql',
      ],
    })
  })

  it('* -> cloud.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('* -> cloud.*')])
    expect(nodeIds).toEqual(['customer', 'support', 'cloud.frontend'])
    expect(edgeIds).toEqual(['customer:cloud.frontend', 'support:cloud.frontend'])
  })

  it('* -> cloud.backend.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('* -> cloud.backend.*')])
    expect(nodeIds).toEqual(['cloud.frontend', 'cloud.backend.graphql'])
    expect(edgeIds).toEqual(['cloud.frontend:cloud.backend.graphql'])
  })

  it('* -> amazon.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('* -> amazon.*')])
    expect(nodeIds).toEqual(['cloud', 'amazon.s3'])
    expect(edgeIds).toEqual(['cloud:amazon.s3'])
  })

  it('support -> cloud', () => {
    const { nodeIds, edgeIds } = computeView([$include('customer -> cloud')])
    expect(nodeIds).toEqual(['customer', 'cloud'])
    expect(edgeIds).toEqual(['customer:cloud'])
  })

  it('customer -> cloud.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('customer -> cloud.*')])
    expect(nodeIds).toEqual(['customer', 'cloud.frontend'])
    expect(edgeIds).toEqual(['customer:cloud.frontend'])
  })

  it('cloud.* -> amazon.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('cloud.* -> amazon.*')])
    expect(nodeIds).toEqual(['cloud.backend', 'amazon.s3'])
    expect(edgeIds).toEqual(['cloud.backend:amazon.s3'])
  })

  it('* -> cloud.frontend.*', () => {
    const { nodeIds, edgeIds } = computeView([$include('* -> cloud.frontend.*')])
    expect(nodeIds).toEqual([
      'customer',
      'support',
      'cloud.frontend.dashboard',
      'cloud.frontend.supportPanel',
    ])
    expect(edgeIds).toEqual([
      'customer:cloud.frontend.dashboard',
      'support:cloud.frontend.supportPanel',
    ])
  })

  it('* -> cloud.frontend.*, exclude support', () => {
    const { nodeIds, edgeIds } = computeView([
      $include('* -> cloud.frontend.*'),
      $exclude('support'),
    ])
    expect(nodeIds).toEqual(['customer', 'cloud.frontend.dashboard'])
    expect(edgeIds).to.have.same.members(['customer:cloud.frontend.dashboard'])
  })

  it('* -> cloud.frontend.*, exclude support -> *', () => {
    const { nodeIds, edgeIds } = computeView([
      $include('* -> cloud.frontend.*'),
      $exclude('support -> *'),
    ])
    expect(nodeIds).toEqual(['customer', 'cloud.frontend.dashboard'])
    expect(edgeIds).toEqual(['customer:cloud.frontend.dashboard'])
  })

  it('cloud -> email', () => {
    const { nodeIds, edgeIds } = computeView([
      $include('cloud -> email'),
    ])
    expect(nodeIds).toEqual([
      'cloud',
      'email',
    ])
    expect(edgeIds).toEqual([
      'cloud:email',
    ])
  })

  it('cloud <-> email', () => {
    const { nodeIds, edgeIds } = computeView([
      $include('cloud <-> email'),
    ])
    expect(nodeIds).toEqual([
      'cloud',
      'email',
    ])
    expect(edgeIds).toEqual([
      'cloud:email',
      'email:cloud',
    ])
  })

  it('includes by matching participant predicate', () => {
    const { nodeIds, edgeIds } = computeView([
      $include($where('cloud -> email', $participant('source', { tag: { eq: 'next' } }))),
    ])
    expect(nodeIds).toEqual([
      'cloud',
      'email',
    ])
    expect(edgeIds).toEqual([
      'cloud:email',
    ])
  })

  it('does not include if participant predicate does not match', () => {
    const { nodeIds, edgeIds } = computeView([
      $include($where('cloud -> email', $participant('source', { tag: { eq: 'aws' } }))),
    ])
    expect(nodeIds.length).toEqual(0)
    expect(edgeIds.length).toEqual(0)
  })

  // Issue #2117
  describe('does not produce self-relations from descendants wildcards', () => {
    it('cloud.** <-> *', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('cloud.** <-> *', {
          where: {
            and: [
              { tag: { eq: 'next' } },
              { kind: { eq: 'graphlql' } },
            ],
          },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend.dashboard:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend.dashboard', 'cloud.backend.graphql'])
    })
    it('* <-> cloud.**', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('* <-> cloud.**', {
          where: {
            and: [
              { tag: { eq: 'next' } },
              { kind: { eq: 'graphlql' } },
            ],
          },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend.dashboard:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend.dashboard', 'cloud.backend.graphql'])
    })
    it('* -> cloud.**', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('* -> cloud.**', {
          where: {
            and: [
              { tag: { eq: 'next' } },
              { kind: { eq: 'graphlql' } },
            ],
          },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend.dashboard:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend.dashboard', 'cloud.backend.graphql'])
    })
    it('cloud.** -> *', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('cloud.** -> *', {
          where: {
            and: [
              { tag: { eq: 'next' } },
              { kind: { eq: 'graphlql' } },
            ],
          },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend.dashboard:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend.dashboard', 'cloud.backend.graphql'])
    })
  })

  // Issue #2033
  describe('where keeps relations of nested elements', () => {
    it('* -> cloud.backend', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('* -> cloud.backend', {
          where: { tag: { eq: 'next' } },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend.dashboard:cloud.backend'])
      expect(nodeIds).toEqual(['cloud.frontend.dashboard', 'cloud.backend'])
    })
    it('cloud.frontend -> *', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('cloud.frontend -> *', {
          where: { tag: { eq: 'next' } },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend', 'cloud.backend.graphql'])
    })
    it('cloud.backend <-> *', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('cloud.backend <-> *', {
          where: { tag: { eq: 'aws' } },
        }),
      ])
      expect(edgeIds).toEqual(['cloud.backend:amazon.s3'])
      expect(nodeIds).toEqual(['cloud.backend', 'amazon.s3'])
    })
  })

  describe('where draws relations between nested elements at the selected level', () => {
    const where = { tag: { neq: 'old' } } as const

    it('cloud.* -> *', () => {
      const { nodeIds, edgeIds } = computeView([$include('cloud.* -> *', { where })])
      expect(edgeIds).toEqual([
        'cloud.backend:amazon.s3',
        'cloud.backend:email',
        'cloud.frontend:cloud.backend',
      ])
      expect(nodeIds).toEqual(['cloud.frontend', 'cloud.backend', 'amazon.s3', 'email'])
    })
    it('* -> cloud.*', () => {
      const { nodeIds, edgeIds } = computeView([$include('* -> cloud.*', { where })])
      expect(edgeIds).toEqual([
        'cloud.frontend:cloud.backend',
        'customer:cloud.frontend',
        'support:cloud.frontend',
      ])
      expect(nodeIds).toEqual(['customer', 'support', 'cloud.frontend', 'cloud.backend'])
    })
    it.each(['cloud.* <-> *', '* <-> cloud.*'] as const)('%s', expr => {
      const { nodeIds, edgeIds } = computeView([$include(expr, { where })])
      expect(edgeIds).toEqual([
        'cloud.backend:amazon.s3',
        'cloud.backend:email',
        'cloud.frontend:cloud.backend',
        'customer:cloud.frontend',
        'support:cloud.frontend',
      ])
      expect(nodeIds).toEqual(['customer', 'support', 'cloud.frontend', 'cloud.backend', 'amazon.s3', 'email'])
    })
    it('cloud.* -> * after a nested element', () => {
      const { nodeIds, edgeIds } = computeView([
        $include('cloud.backend.graphql'),
        $include('cloud.* -> *', { where: { tag: { eq: 'next' } } }),
      ])
      expect(edgeIds).toEqual(['cloud.frontend:cloud.backend.graphql'])
      expect(nodeIds).toEqual(['cloud.frontend', 'cloud.backend.graphql'])
    })
    it('selected element that contains another selected one', () => {
      const { $include } = TestHelper
      const builder = Builder
        .specification({
          elements: { system: {}, component: {} },
        })
        .model(({ system, component, rel }, _) =>
          _(
            system('shop'),
            system('cloud').with(
              component('store'),
              system('billing').with(
                component('invoices'),
              ),
            ),
            rel('shop', 'cloud.store'),
            rel('shop', 'cloud.billing.invoices'),
          )
        )
      const { edges } = TestHelper.from(builder).computeView(
        $include({
          where: {
            expr: {
              source: { elementKind: 'system', isEqual: true },
              target: { wildcard: true },
            },
            condition: { participant: 'source', operator: { kind: { eq: 'system' } } },
          },
        }),
      )
      expect(edges.map(edge => edge.id)).toEqual(['shop -> cloud.store', 'shop -> cloud.billing'])
    })
  })
})
