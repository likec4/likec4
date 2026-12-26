import type { ProjectsOverviewProject } from './_types'
import { describe, it } from 'vitest'
import { groupProjectsByOverview } from './groups'

const project = (id: string, area?: string): ProjectsOverviewProject => ({
  id,
  title: id,
  metadata: area === undefined ? undefined : { area },
})

const projects = [project('cart', 'Sales'), project('spec'), project('lake', 'Data'), project('orders', ' Sales ')]

describe('groupProjectsByOverview', () => {
  it('when there is no groupBy then there are no groups', ({ expect }) => {
    expect(groupProjectsByOverview(projects, undefined)).toEqual([])
    expect(groupProjectsByOverview(projects, {})).toEqual([])
  })

  it('groups by a metadata key, alphabetically, without the projects that have no value', ({ expect }) => {
    expect(groupProjectsByOverview(projects, { groupBy: 'area' })).toEqual([
      { title: 'Data', projects: ['lake'] },
      { title: 'Sales', projects: ['cart', 'orders'] },
    ])
  })

  it('takes the first level of groupBy and its order', ({ expect }) => {
    const groups = groupProjectsByOverview(projects, {
      groupBy: { by: p => p.metadata?.['area'] as string | undefined, thenBy: 'lifecycle' },
      order: ['Sales'],
    })
    expect(groups.map(g => g.title)).toEqual(['Sales', 'Data'])
  })
})
