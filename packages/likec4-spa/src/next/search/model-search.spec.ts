import { Builder } from '@likec4/core/builder'
import { describe, expect, it } from 'vitest'
import {
  type SearchFilter,
  ALL_SCOPE_LIMIT,
  countModel,
  createModelSearchIndex,
  queryFromRequest,
  searchModel as search,
  splitMatch,
  suggestFilters,
  typedFilterToken,
} from './model-search'

const model = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
    relationships: { async: {} },
    tags: { legacy: {}, api: {} },
    metadataKeys: ['owner', 'team'],
  })
  .model(({ actor, system, component, rel }, _) =>
    _(
      actor('customer', 'Customer'),
      system('shop', 'Shop'),
      component('shop.web', { title: 'Storefront', technology: 'React', tags: ['api'] }),
      component('shop.api', { title: 'Shop API', technology: 'Go', metadata: { owner: 'checkout' } }),
      component('shop.db', { title: 'Orders DB', tags: ['legacy'] }),
      system('billing', { title: 'Billing', metadata: { team: 'Team Billing' } }),
      rel('customer', 'shop.web', 'browses the catalog'),
      rel('shop.web', 'shop.api', { title: 'calls', technology: 'REST', kind: 'async' }),
      rel('shop.api', 'shop.db', { title: 'reads orders', tags: ['legacy'] }),
    )
  )
  .views(({ view, viewOf, $include, $rules }, _) =>
    _(
      view('index', 'Landscape', $rules($include('customer'), $include('shop'))),
      viewOf('shop', 'shop', 'Shop internals', $rules($include('shop.web'), $include('shop.api'))),
    )
  )
  .toLikeC4Model()

const index = createModelSearchIndex(model)

/** The search, with the counts of every scope: inside a scope they are counted apart, as the dialog does */
const searchModel = (
  idx: typeof index,
  text: string,
  scope: Parameters<typeof search>[2],
  filters: SearchFilter[] = [],
) => {
  const result = search(idx, { text, filters }, scope)
  return { ...result, counts: result.counts ?? countModel(idx, { text, filters }) }
}

const ids = (result: Pick<ReturnType<typeof search>, 'groups'>, scope: string) =>
  result.groups.find(g => g.scope === scope)?.hits.map(h => h.id) ?? []

describe('searchModel', () => {
  it('browses every element in the order of the tree and every view with an empty query, no relationships', () => {
    const result = searchModel(index, '', 'elements')
    expect(ids(result, 'elements')).toEqual(['customer', 'shop', 'shop.web', 'shop.api', 'shop.db', 'billing'])
    expect(ids(searchModel(index, '', 'views'), 'views')).toEqual(['index', 'shop'])
    expect(searchModel(index, '', 'all').groups.map(g => g.scope)).toEqual(['elements', 'views'])
  })

  it('browses every relationship in their own scope, and counts what each scope shows', () => {
    const relationships = index.relationships.length
    expect(relationships).toBeGreaterThan(0)
    const result = searchModel(index, '', 'relationships')
    expect(ids(result, 'relationships')).toHaveLength(relationships)
    expect(result.counts).toEqual({ all: 8, elements: 6, views: 2, relationships, deployment: 0 })
    expect(searchModel(index, '', 'all').counts).toEqual(result.counts)
  })

  it('only narrows the elements as the text grows', () => {
    const counts = ['', 's', 'sh', 'sho', 'shop'].map(text => searchModel(index, text, 'elements').counts.elements)
    counts.forEach((count, i) => expect(count).toBeLessThanOrEqual(counts[i - 1] ?? Infinity))
  })

  it('matches a letter or two at the start of a word, not anywhere', () => {
    // "o" is in Storefront, Shop and Orders DB, but starts only "Orders"
    expect(ids(searchModel(index, 'o', 'elements'), 'elements')).toEqual(['shop.db'])
    // "sh" starts Shop: the elements inside it have it in their path and their identifier, after it
    expect(ids(searchModel(index, 'sh', 'elements'), 'elements')).toEqual(['shop', 'shop.api', 'shop.web', 'shop.db'])
    expect(ids(searchModel(index, 'sh a', 'elements'), 'elements')[0]).toBe('shop.api')
  })

  it('matches a longer word anywhere in a word, and with a typo', () => {
    expect(ids(searchModel(index, 'front', 'elements'), 'elements')).toEqual(['shop.web'])
    // a typo
    expect(ids(searchModel(index, 'storfront', 'elements'), 'elements')).toContain('shop.web')
  })

  it('puts titles that start with the text first', () => {
    const result = searchModel(index, 'shop', 'elements')
    expect(ids(result, 'elements').slice(0, 2)).toEqual(['shop', 'shop.api'])
  })

  it('finds relationships by what they say and what they connect', () => {
    expect(ids(searchModel(index, 'reads', 'relationships'), 'relationships')).toHaveLength(1)
    const byTarget = searchModel(index, 'orders db', 'relationships')
    expect(byTarget.groups[0]?.hits[0]).toMatchObject({ source: { title: 'Shop API' }, target: { title: 'Orders DB' } })
  })

  it('finds by tag, kind and metadata', () => {
    const legacy = searchModel(index, '#legacy', 'all')
    expect(ids(legacy, 'elements')).toEqual(['shop.db'])
    expect(ids(legacy, 'relationships')).toHaveLength(1)
    expect(ids(searchModel(index, 'kind:actor', 'elements'), 'elements')).toEqual(['customer'])
    expect(ids(searchModel(index, 'kind:async', 'relationships'), 'relationships')).toHaveLength(1)
    expect(ids(searchModel(index, 'meta:owner=checkout', 'elements'), 'elements')).toEqual(['shop.api'])
  })

  it('counts every scope, whatever the scope shown', () => {
    const result = searchModel(index, '#legacy', 'views')
    expect(result.groups).toEqual([])
    expect(result.counts).toEqual({ all: 2, elements: 1, views: 0, relationships: 1, deployment: 0 })
  })

  it('keeps the path of an element and the folder of a view', () => {
    const web = index.elements.find(e => e.id === 'shop.web')
    expect(web?.path).toEqual(['Shop'])
  })

  it('shows a few of each group in the scope of all, every match in one scope', () => {
    const many = createModelSearchIndex(
      Builder
        .specification({ elements: { component: {} } })
        .model(({ component }, _) =>
          _(
            component('c0', 'Card 0'),
            component('c1', 'Card 1'),
            component('c2', 'Card 2'),
            component('c3', 'Card 3'),
            component('c4', 'Card 4'),
            component('c5', 'Card 5'),
            component('c6', 'Card 6'),
            component('c7', 'Card 7'),
            component('c8', 'Card 8'),
            component('c9', 'Card 9'),
            component('c10', 'Card 10'),
            component('c11', 'Card 11'),
          )
        )
        .toLikeC4Model(),
    )
    const all = searchModel(many, 'card', 'all').groups[0]
    expect(all).toMatchObject({ total: ALL_SCOPE_LIMIT + 4 })
    expect(all?.hits).toHaveLength(ALL_SCOPE_LIMIT)
    expect(searchModel(many, 'card', 'elements').groups[0]?.hits).toHaveLength(ALL_SCOPE_LIMIT + 4)
  })
})

describe('deployment model', () => {
  const deployed = createModelSearchIndex(
    Builder
      .specification({
        elements: { system: {}, component: {} },
        deployments: { environment: {}, zone: { tags: ['managed'] } },
        tags: { legacy: {}, managed: {} },
        metadataKeys: ['owner', 'region'],
      })
      .model(({ system, component }, _) =>
        _(
          system('shop', 'Shop'),
          component('shop.api', { title: 'Shop API', technology: 'Go', metadata: { owner: 'checkout' } }),
          component('shop.db', { title: 'Orders DB', tags: ['legacy'] }),
        )
      )
      .deployment(({ environment, zone, instanceOf }, _) =>
        _(
          environment('prod', 'Production').with(
            zone('eu', { title: 'Europe', technology: 'AWS', metadata: { region: 'eu-west-1' } }).with(
              instanceOf('shop.api'),
              instanceOf('primary', 'shop.db', { title: 'Primary' }),
            ),
          ),
          environment('staging', 'Staging').with(
            instanceOf('shop.api'),
          ),
        )
      )
      .views(({ deploymentView, $include }, _) => _(deploymentView('production', $include('prod.**'))))
      .toLikeC4Model(),
  )

  it('browses deployment nodes and deployed instances in the order of their tree, as a group of their own', () => {
    const all = searchModel(deployed, '', 'all')
    expect(all.groups.map(g => g.scope)).toEqual(['elements', 'views', 'deployment'])
    expect(ids(all, 'deployment')).toEqual([
      'prod',
      'prod.eu',
      'prod.eu.api',
      'prod.eu.primary',
      'staging',
      'staging.api',
    ])
    expect(all.counts).toEqual({ all: 10, elements: 3, views: 1, relationships: 0, deployment: 6 })
    // only them in their scope
    const scoped = searchModel(deployed, '', 'deployment')
    expect(scoped.groups.map(g => g.scope)).toEqual(['deployment'])
    expect(scoped.counts).toEqual(all.counts)
  })

  it('finds them by title and by id', () => {
    // the zone by its title, then what is in it (the title is in their path)
    expect(ids(searchModel(deployed, 'europe', 'deployment'), 'deployment')).toEqual([
      'prod.eu',
      'prod.eu.api',
      'prod.eu.primary',
    ])
    // the last part of the id, as an element; and what is in it has it in its identifier
    expect(ids(searchModel(deployed, 'eu', 'deployment'), 'deployment')).toEqual([
      'prod.eu',
      'prod.eu.api',
      'prod.eu.primary',
    ])
    // the whole id is no title: the fuzzy search has it
    expect(ids(searchModel(deployed, 'prod.eu.primary', 'deployment'), 'deployment')[0]).toBe('prod.eu.primary')
  })

  it('tells a deployed instance from a deployment node, its element and the nodes it is in', () => {
    const hit = (id: string) => deployed.deployment.find(d => d.id === id)
    expect(hit('prod.eu')).toMatchObject({ is: 'deploymentNode', kind: 'zone', element: null, path: ['Production'] })
    expect(hit('prod.eu.primary')).toMatchObject({
      is: 'instance',
      title: 'Primary',
      kind: 'component',
      element: { id: 'shop.db', title: 'Orders DB' },
      path: ['Production', 'Europe'],
    })
    // an instance has the title of its element, unless it has its own
    expect(hit('staging.api')).toMatchObject({ title: 'Shop API', technology: 'Go', path: ['Staging'] })
  })

  it('finds a deployed instance by its element, whatever its own title', () => {
    expect(ids(searchModel(deployed, 'orders', 'deployment'), 'deployment')).toEqual(['prod.eu.primary'])
    expect(ids(searchModel(deployed, 'shop api', 'deployment'), 'deployment')).toEqual(['prod.eu.api', 'staging.api'])
    // the element is a hit of its own group
    expect(ids(searchModel(deployed, 'orders', 'all'), 'elements')).toEqual(['shop.db'])
  })

  it('applies the filters: tags, kinds and metadata, of a deployed instance those of its element too', () => {
    // the tag of the element, and of the kind of a deployment node
    expect(ids(searchModel(deployed, '#legacy', 'deployment'), 'deployment')).toEqual(['prod.eu.primary'])
    expect(ids(searchModel(deployed, '', 'deployment', [{ type: 'tag', tag: 'managed' }]), 'deployment'))
      .toEqual(['prod.eu'])
    expect(ids(searchModel(deployed, 'kind:environment', 'deployment'), 'deployment')).toEqual(['prod', 'staging'])
    expect(ids(searchModel(deployed, '', 'all', [{ type: 'kind', kind: 'component' }]), 'deployment'))
      .toEqual(['prod.eu.api', 'prod.eu.primary', 'staging.api'])
    expect(ids(searchModel(deployed, 'meta:region=eu-west', 'deployment'), 'deployment')).toEqual(['prod.eu'])
    expect(ids(searchModel(deployed, 'meta:owner=checkout', 'deployment'), 'deployment'))
      .toEqual(['prod.eu.api', 'staging.api'])
    // words and a filter: both
    expect(ids(searchModel(deployed, 'api #legacy', 'deployment'), 'deployment')).toEqual([])
  })

  it('counts them in the facets', () => {
    const count = (token: string) => suggestFilters(deployed.facets, token, []).map(f => [f.filter, f.count])
    expect(count('kind:env')).toEqual([[{ type: 'kind', kind: 'environment' }, 2]])
    // the element and its two instances
    expect(count('meta:owner')).toEqual([[{ type: 'metadata', key: 'owner', value: 'checkout' }, 3]])
    expect(count('#man')).toEqual([[{ type: 'tag', tag: 'managed' }, 1]])
  })

  it('shows a few of them in the scope of all, every match in their scope', () => {
    const many = createModelSearchIndex(
      Builder
        .specification({ elements: { component: {} }, deployments: { vm: {} } })
        .deployment(({ vm }, _) =>
          _(
            vm('vm0', 'Machine 0'),
            vm('vm1', 'Machine 1'),
            vm('vm2', 'Machine 2'),
            vm('vm3', 'Machine 3'),
            vm('vm4', 'Machine 4'),
            vm('vm5', 'Machine 5'),
            vm('vm6', 'Machine 6'),
            vm('vm7', 'Machine 7'),
            vm('vm8', 'Machine 8'),
            vm('vm9', 'Machine 9'),
          )
        )
        .toLikeC4Model(),
    )
    const all = searchModel(many, 'machine', 'all').groups[0]
    expect(all).toMatchObject({ scope: 'deployment', total: ALL_SCOPE_LIMIT + 2 })
    expect(all?.hits).toHaveLength(ALL_SCOPE_LIMIT)
    expect(searchModel(many, 'machine', 'deployment').groups[0]?.hits).toHaveLength(ALL_SCOPE_LIMIT + 2)
  })
})

describe('filters', () => {
  it('match exactly when picked, as typed when written in the text, together with the words', () => {
    const picked = searchModel(index, '', 'elements', [{ type: 'tag', tag: 'legacy' }])
    expect(ids(picked, 'elements')).toEqual(['shop.db'])
    expect(ids(searchModel(index, '', 'elements', [{ type: 'tag', tag: 'leg' }]), 'elements')).toEqual([])
    expect(ids(searchModel(index, '#leg', 'elements'), 'elements')).toEqual(['shop.db'])
    // words and a filter: both
    expect(ids(searchModel(index, 'orders', 'all', [{ type: 'kind', kind: 'component' }]), 'elements'))
      .toEqual(['shop.db'])
    expect(ids(searchModel(index, '', 'elements', [{ type: 'metadata', key: 'owner', value: 'checkout' }]), 'elements'))
      .toEqual(['shop.api'])
  })

  it('with filters only, every element that has them, not only the top ones', () => {
    expect(ids(searchModel(index, '', 'elements', [{ type: 'kind', kind: 'component' }]), 'elements'))
      .toEqual(['shop.web', 'shop.api', 'shop.db'])
  })
})

describe('queryFromRequest', () => {
  it('makes a chip of a filter of the model written alone, keeps the rest as text', () => {
    expect(queryFromRequest(index.facets, '#Legacy')).toEqual({ text: '', filters: [{ type: 'tag', tag: 'legacy' }] })
    expect(queryFromRequest(index.facets, 'kind:actor')).toEqual({
      text: '',
      filters: [{ type: 'kind', kind: 'actor' }],
    })
    expect(queryFromRequest(index.facets, 'meta:owner=checkout')).toEqual({
      text: '',
      filters: [{ type: 'metadata', key: 'owner', value: 'checkout' }],
    })
    // a metadata value with a space is still one filter
    expect(queryFromRequest(index.facets, 'meta:team=Team Billing')).toEqual({
      text: '',
      filters: [{ type: 'metadata', key: 'team', value: 'Team Billing' }],
    })
    expect(queryFromRequest(index.facets, '#unknown')).toEqual({ text: '#unknown', filters: [] })
    expect(queryFromRequest(index.facets, ' orders ')).toEqual({ text: 'orders', filters: [] })
  })
})

describe('suggestions', () => {
  it('know the filter typed at the end of the text', () => {
    expect(typedFilterToken('orders #le')).toBe('#le')
    expect(typedFilterToken('kind:')).toBe('kind:')
    expect(typedFilterToken('orders ')).toBeNull()
    expect(typedFilterToken('orders')).toBeNull()
    // the start of a prefix, from the second letter, until a letter does not fit
    expect(typedFilterToken('orders ki')).toBe('ki')
    expect(typedFilterToken('Me')).toBe('Me')
    expect(typedFilterToken('k')).toBeNull()
    expect(typedFilterToken('kid')).toBeNull()
  })

  it('suggest the tags, kinds and metadata of the model that contain it, the most used first', () => {
    const tokens = (token: string, applied: SearchFilter[] = []) =>
      suggestFilters(index.facets, token, applied).map(f => [f.filter, f.count])
    // legacy: an element and a relationship
    expect(tokens('#')).toEqual([[{ type: 'tag', tag: 'legacy' }, 2], [{ type: 'tag', tag: 'api' }, 1]])
    expect(tokens('#ap')).toEqual([[{ type: 'tag', tag: 'api' }, 1]])
    expect(tokens('kind:ac')).toEqual([[{ type: 'kind', kind: 'actor' }, 1]])
    // the start of the prefix suggests all of its type
    expect(tokens('ki')).toEqual(tokens('kind:'))
    expect(tokens('me')).toEqual(tokens('meta:'))
    expect(tokens('meta:own')).toEqual([[{ type: 'metadata', key: 'owner', value: 'checkout' }, 1]])
    // not the applied ones
    expect(tokens('#', [{ type: 'tag', tag: 'legacy' }])).toEqual([[{ type: 'tag', tag: 'api' }, 1]])
  })
})

describe('splitMatch', () => {
  it('splits a title around the text, whatever its case', () => {
    expect(splitMatch('Shop API', 'api')).toEqual(['Shop ', 'API', ''])
  })
  it('has nothing to mark for a tag, a filter or a fuzzy match', () => {
    expect(splitMatch('Shop API', '#api')).toBeNull()
    expect(splitMatch('Shop API', 'kind:x')).toBeNull()
    expect(splitMatch('Shop API', 'shp')).toBeNull()
  })
})
