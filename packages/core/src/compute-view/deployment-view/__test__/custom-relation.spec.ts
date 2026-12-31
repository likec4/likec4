import { describe, expect, it } from 'vitest'
import { Builder } from '../../../builder'
import { $include, computeView, computeViewWithRules } from './fixture'
import { TestHelper } from './TestHelper'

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

describe('custom relation predicate (with) and where conditions', () => {
  // The model from issue #3661
  const t = TestHelper.from(
    Builder
      .specification({
        elements: { actor: {}, container: {}, database: {} },
        deployments: {
          environment: {},
          region: {},
          network: {},
          nodegroup: {},
          dbserver: {},
          gateway: {},
          external: {},
        },
        tags: { workload: {}, client: {} },
      })
      .model(({ actor, container, database, rel }, _) =>
        _(
          actor('user'),
          container('gw'),
          container('backend'),
          database('db'),
          rel('user', 'backend', 'calls'),
          rel('user', 'gw', 'requests'),
          rel('gw', 'backend', 'forwards'),
          rel('backend', 'db', 'reads'),
        )
      )
      .deployment((_, deploymentModel) =>
        deploymentModel(
          _.environment('prod'),
          _.external('prod.ext').with(_.instanceOf('user', 'user', { tags: ['client'] })),
          _.region('prod.r1'),
          _.gateway('prod.r1.apigw').with(_.instanceOf('gw')),
          _.network('prod.r1.net'),
          _.nodegroup('prod.r1.net.ng').with(_.instanceOf('backend', 'backend', { tags: ['workload'] })),
          _.dbserver('prod.r1.net.rds').with(_.instanceOf('db')),
        )
      ),
  )

  function labels(view: ReturnType<typeof t.computeView>) {
    return Object.fromEntries(view.edges.map(e => [e.id, e.label]))
  }

  it('applies with when where checks the kind of the logical element (#3661)', () => {
    const view = t.computeView(
      t.$include('prod.ext.*'),
      t.$include('prod.r1.net.*'),
      t.$include('prod.r1.net.ng.*'),
      t.$include('prod.r1.net.rds.*'),
      t.$include('* -> *', { where: 'target.kind is database', with: { title: 'JDBC' } }),
    )
    expect(labels(view)).toEqual({
      'prod.ext.user -> prod.r1.net.ng.backend': 'calls',
      'prod.r1.net.ng.backend -> prod.r1.net.rds.db': 'JDBC',
    })
  })

  it('applies with when where checks an endpoint drawn to a deployment node', () => {
    const view = t.computeView(
      t.$include('prod.ext.*'),
      t.$include('prod.r1.net.*'),
      t.$include('prod.r1.net.ng -> prod.r1.net.rds', { where: 'target.kind is database', with: { title: 'JDBC' } }),
    )
    expect(labels(view)).toEqual({
      'prod.ext.user -> prod.r1.net.ng': 'calls',
      'prod.r1.net.ng -> prod.r1.net.rds': 'JDBC',
    })
  })

  it('applies with to instances pulled in by the rule (#3661)', () => {
    const view = t.computeView(
      t.$include('prod.ext.*'),
      t.$include('prod.r1.net.*'),
      t.$include('* -> *', { where: 'source.kind is container', with: { title: 'JDBC' } }),
    )
    expect(labels(view)).toEqual({
      'prod.ext.user -> prod.r1.net.ng': 'calls',
      'prod.r1.apigw.gw -> prod.r1.net.ng.backend': 'JDBC',
      'prod.r1.net.ng.backend -> prod.r1.net.rds.db': 'JDBC',
    })
  })

  it('checks where only on relationships in the direction of the edge', () => {
    const t = TestHelper.from(
      Builder
        .specification({
          elements: { client: {}, server: {} },
          deployments: { cloud: {} },
        })
        .model(({ client, server, rel }, _) =>
          _(
            client('c'),
            server('s'),
            rel('c', 's', 'sync'),
            rel('s', 'c', 'sync'),
          )
        )
        .deployment((_, deploymentModel) =>
          deploymentModel(
            _.cloud('aws').with(_.instanceOf('c'), _.instanceOf('s')),
          )
        ),
    )
    const view = t.computeView(
      t.$include('aws.*'),
      t.$include('aws.c -> aws.s', { where: 'source.kind is server', with: { title: 'X' } }),
    )
    expect(view.edges.map(e => [e.source, e.target, e.dir, e.label])).toEqual([
      ['aws.c', 'aws.s', 'both', 'sync'],
    ])
  })
})
