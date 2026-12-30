import type { Facet, SearchFilter } from './model-search'
import { describe, expect, it } from 'vitest'
import { QUICK_FILTERS_LIMIT, quickFilterGroups } from './quick-filters'

const facet = (filter: SearchFilter, count: number): Facet => ({ filter, count })

describe('quickFilterGroups', () => {
  const facets = [
    facet({ type: 'kind', kind: 'component' }, 9),
    facet({ type: 'tag', tag: 'api' }, 5),
    facet({ type: 'metadata', key: 'owner', value: 'checkout' }, 3),
    facet({ type: 'kind', kind: 'system' }, 2),
    facet({ type: 'tag', tag: 'deprecated' }, 1),
  ]

  it('groups the filters of the model by their type, each in the order of the facets', () => {
    const groups = quickFilterGroups(facets, [])
    expect(groups.map(g => [g.label, g.chips.map(c => c.token)])).toEqual([
      ['Tags', ['#api', '#deprecated']],
      ['Kind', ['kind:component', 'kind:system']],
      ['Metadata', ['meta:owner=checkout']],
    ])
    expect(groups.map(g => g.pinned)).toEqual([[], [], []])
    expect(groups.flatMap(g => g.chips.map(c => c.facet.count))).toEqual([5, 1, 9, 2, 3])
  })

  it('leaves out a type the model has nothing of', () => {
    const groups = quickFilterGroups(facets.filter(f => f.filter.type !== 'metadata'), [])
    expect(groups.map(g => g.type)).toEqual(['tag', 'kind'])
    expect(quickFilterGroups([], [])).toEqual([])
  })

  it('marks the picked filters, whatever object says them', () => {
    const groups = quickFilterGroups(facets, [{ type: 'tag', tag: 'deprecated' }, { type: 'kind', kind: 'system' }])
    expect(groups.map(g => g.pinned.map(c => c.token))).toEqual([['#deprecated'], ['kind:system'], []])
    expect(groups.flatMap(g => g.chips.filter(c => c.applied).map(c => c.token))).toEqual([
      '#deprecated',
      'kind:system',
    ])
  })

  it('pins the applied ones out of the row, which has the most used of the rest', () => {
    const tags = Array.from(
      { length: QUICK_FILTERS_LIMIT + 5 },
      (_, i) => facet({ type: 'tag', tag: `t${i}` }, 100 - i),
    )
    const last = `t${QUICK_FILTERS_LIMIT + 4}`
    const [group] = quickFilterGroups(tags, [{ type: 'tag', tag: last }, { type: 'tag', tag: 't1' }])
    expect(group?.chips).toHaveLength(QUICK_FILTERS_LIMIT + 5)
    // in the order of the group, not in the order they were picked
    expect(group?.pinned.map(c => c.token)).toEqual(['#t1', `#${last}`])
    expect(group?.shown).toHaveLength(QUICK_FILTERS_LIMIT)
    expect(group?.shown.map(c => c.token).slice(0, 3)).toEqual(['#t0', '#t2', '#t3'])
    expect(group?.shown.some(c => c.applied)).toBe(false)
  })
})
