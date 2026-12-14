import { describe, expect, it } from 'vitest'
import { $include, computeView, computeViewWithRules } from './fixture'

function edge(view: ReturnType<typeof computeView>, id: string) {
  const found = view.edges.find(e => e.id === id)
  expect(found, `edge ${id}`).toBeDefined()
  return found!
}

describe('custom relation predicate (with) in deployment views', () => {
  it('includes the relation and applies the custom properties', () => {
    const view = computeView(
      $include('prod.eu.zone1.ui -> prod.eu.zone1.api', {
        with: {
          title: 'HTTPS',
          color: 'red',
          line: 'dotted',
          technology: 'TLS',
        },
      }),
    )
    expect(view.edgeIds).toEqual(['prod.eu.zone1.ui:prod.eu.zone1.api'])
    expect(edge(view, 'prod.eu.zone1.ui:prod.eu.zone1.api')).toMatchObject({
      label: 'HTTPS',
      color: 'red',
      line: 'dotted',
      technology: 'TLS',
      isCustomized: true,
    })
  })

  it('customizes a relation that is already included by another predicate', () => {
    const view = computeView(
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone2.*'),
      $include('prod.eu.zone1.ui -> prod.eu.zone1.api', {
        with: { title: 'HTTPS' },
      }),
    )
    expect(edge(view, 'prod.eu.zone1.ui:prod.eu.zone1.api')).toMatchObject({
      label: 'HTTPS',
      isCustomized: true,
    })
    const other = edge(view, 'prod.eu.zone2.ui:prod.eu.zone2.api')
    expect(other.label).toBe('fetches data')
    expect(other).not.toHaveProperty('isCustomized')
  })

  it('customizes edges between deployment nodes', () => {
    const view = computeView(
      $include('customer'),
      $include('prod.eu'),
      $include('customer -> prod.eu', {
        with: { title: 'visits', color: 'red' },
      }),
    )
    expect(edge(view, 'customer:prod.eu')).toMatchObject({
      label: 'visits',
      color: 'red',
    })
  })

  it('only customizes relations that satisfy the where condition', () => {
    const view = computeView(
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone1.ui -> *', {
        where: 'tag is #temp',
        with: { title: 'temporary' },
      }),
    )
    expect(edge(view, 'prod.eu.zone1.ui:prod.eu.media').label).toBe('temporary')
    expect(edge(view, 'prod.eu.zone1.ui:prod.eu.zone1.api').label).toBe('fetches data')
  })

  it('customizes relations matching logical endpoint kinds', () => {
    const view = computeView(
      $include('prod.eu.zone1.ui -> *', {
        where: { and: ['source.kind is webapp', 'target.kind is component'] },
        with: { title: 'component call' },
      }),
    )
    for (const id of ['prod.eu.zone1.ui:prod.eu.zone1.api', 'prod.eu.zone1.ui:prod.eu.media']) {
      expect(edge(view, id)).toMatchObject({ label: 'component call', isCustomized: true })
    }
    expect(view.nodes.find(n => n.id === 'prod.eu.zone1.ui')?.kind).toBe('instance')
  })

  it('does not customize relations with a nonmatching endpoint kind', () => {
    const view = computeView(
      $include('prod.eu.zone1.*'),
      $include('prod.eu.zone1.ui -> *', {
        where: 'target.kind is person',
        with: { title: 'person call' },
      }),
    )
    expect(edge(view, 'prod.eu.zone1.ui:prod.eu.zone1.api').label).toBe('fetches data')
    expect(view.edges.every(e => !e.isCustomized)).toBe(true)
  })

  it('customizes relations matching deployment node kinds', () => {
    // The builder's where helper only accepts logical kinds, so use a parsed rule.
    const view = computeViewWithRules(
      [{
        include: [{
          customRelation: {
            expr: {
              where: {
                expr: { source: { wildcard: true }, target: { wildcard: true } },
                condition: {
                  and: [
                    { participant: 'source', operator: { kind: { eq: 'node' } } },
                    { participant: 'target', operator: { kind: { eq: 'zone' } } },
                  ],
                },
              },
            },
            title: 'visits zone',
          },
        }],
      }],
      $include('customer'),
      $include('prod.eu'),
    )
    expect(edge(view, 'customer:prod.eu')).toMatchObject({ label: 'visits zone', isCustomized: true })
  })
})
