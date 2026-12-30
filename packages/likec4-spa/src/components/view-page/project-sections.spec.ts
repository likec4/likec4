import type { ProjectId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { projectSections } from './project-sections'

const project = (id: string) => ({ id: id as ProjectId, title: id, path: `ws/${id}` })

const projects = [project('cart'), project('spec'), project('lake'), project('orders')]
const groups = [
  { title: 'Sales', projects: ['cart', 'orders'] },
  { title: 'Data', projects: ['lake'] },
]

const ids = (...args: Parameters<typeof projectSections>) =>
  projectSections(...args).map(s => [s.title, s.projects.map(p => p.id)])

describe('projectSections', () => {
  it('lists the projects by group, the rest under "Other"', () => {
    expect(ids(projects, groups, '')).toEqual([
      ['Sales', ['cart', 'orders']],
      ['Data', ['lake']],
      ['Other', ['spec']],
    ])
  })

  it('has one section without a title when there are no groups', () => {
    expect(ids(projects, [], '')).toEqual([[null, ['cart', 'spec', 'lake', 'orders']]])
  })

  it('searches in the projects and in the titles of the groups, without empty sections', () => {
    expect(ids(projects, groups, 'lake')).toEqual([['Data', ['lake']]])
    expect(ids(projects, groups, 'sales ord')).toEqual([['Sales', ['orders']]])
    expect(ids(projects, groups, 'nothing')).toEqual([])
  })
})
