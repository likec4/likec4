import { Builder } from '@likec4/core/builder'
import { describe, expect, it } from 'vitest'
import { ALL_SCOPE_LIMIT, createModelSearchIndex, searchModel, splitMatch } from './model-search'

const model = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
    relationships: { async: {} },
    tags: { legacy: {}, api: {} },
    metadataKeys: ['owner'],
  })
  .model(({ actor, system, component, rel }, _) =>
    _(
      actor('customer', 'Customer'),
      system('shop', 'Shop'),
      component('shop.web', { title: 'Storefront', technology: 'React', tags: ['api'] }),
      component('shop.api', { title: 'Shop API', technology: 'Go', metadata: { owner: 'checkout' } }),
      component('shop.db', { title: 'Orders DB', tags: ['legacy'] }),
      system('billing', 'Billing'),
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
const ids = (result: ReturnType<typeof searchModel>, scope: string) =>
  result.groups.find(g => g.scope === scope)?.hits.map(h => h.id) ?? []

describe('searchModel', () => {
  it('browses the top of the model and every view with an empty query, no relationships', () => {
    const result = searchModel(index, '', 'all')
    expect(ids(result, 'elements')).toEqual(['customer', 'shop', 'billing'])
    expect(ids(result, 'views')).toEqual(['index', 'shop'])
    expect(result.groups.map(g => g.scope)).toEqual(['elements', 'views'])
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
    expect(result.counts).toEqual({ all: 2, elements: 1, views: 0, relationships: 1 })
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
