import { Builder } from '@likec4/core/builder'
import { describe, expect, it } from 'vitest'
import { normalizeSearch } from '../SearchContext'
import { type LikeC4ModelTreeNodeData, createElementsSearch } from './useElementsColumnData'

const model = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
    deployments: {
      env: {},
      zone: {},
    },
    tags: {
      critical: {},
    },
    metadataKeys: ['region'],
  })
  .model(({ actor, system, component, rel }, _) =>
    _(
      actor('customer', 'Customer'),
      system('cloud', 'Cloud Platform'),
      component('cloud.api', 'API'),
      rel('customer', 'cloud.api'),
    )
  )
  .deployment(({ env, zone, instanceOf }, _) =>
    _(
      env('customer', 'Customer devices'),
      env('prod', 'Production'),
      zone('prod.eu', { title: 'Europe', tags: ['critical'], metadata: { region: 'eu-west-1' } }),
      instanceOf('prod.eu.api', 'cloud.api'),
      zone('prod.us', 'America'),
    )
  )
  .views(({ view, deploymentView, $include }, _) =>
    _(
      view('index', $include('*')),
      deploymentView('europe', $include('prod.eu.**')),
      deploymentView('all', $include('*')),
    )
  )
  .toLikeC4Model()

const search = createElementsSearch(model)

const flatten = (nodes: LikeC4ModelTreeNodeData[]): string[] =>
  nodes.flatMap(node => [node.value, ...flatten(node.children)])
const found = (text: string) => flatten(search(normalizeSearch(text)).treeData)

describe('createElementsSearch', () => {
  it('returns model elements, then deployment nodes for an empty search', () => {
    expect(found('')).toEqual([
      'customer',
      'cloud',
      'cloud.api',
      'deployment:customer',
      'deployment:prod',
      'deployment:prod.eu',
      'deployment:prod.us',
    ])
  })

  it('finds deployment nodes with their parents', () => {
    expect(found('europe')).toEqual(['deployment:prod', 'deployment:prod.eu'])
    expect(found('prod.us')).toEqual(['deployment:prod', 'deployment:prod.us'])
    expect(search('europe').expanded).toEqual(['deployment:prod'])
  })

  it('keeps element and deployment node with the same id apart', () => {
    expect(found('customer')).toEqual(['customer', 'deployment:customer'])
  })

  it('filters deployment nodes by kind, tag and metadata', () => {
    expect(found('kind:zone')).toEqual(['deployment:prod', 'deployment:prod.eu', 'deployment:prod.us'])
    expect(found('#critical')).toEqual(['deployment:prod', 'deployment:prod.eu'])
    expect(found('meta:region=eu')).toEqual(['deployment:prod', 'deployment:prod.eu'])
  })

  it('does not return deployed instances', () => {
    expect(found('api')).toEqual(['cloud', 'cloud.api'])
  })
})
