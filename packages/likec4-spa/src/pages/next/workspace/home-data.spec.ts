import type { LayoutedProjectsView } from '@likec4/core'
import type { ProjectId } from '@likec4/core/types'
import type { CatalogProject } from '../../../components/workspace-overview/catalog'
import type { RecentView } from '../recent'
import type { SavedTab } from '../tab.state'
import { ViewId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { pushRecent } from '../recent'
import {
  buildHomeFacets,
  buildHomeProjects,
  filterProjects,
  NoHomeFilter,
  projectTab,
  sectionsByArea,
} from './home-data'

const project = (id: string, title: string, deps: string[] = []): CatalogProject => ({
  id: id as ProjectId,
  title,
  path: `ws/${id}`,
  contactPerson: null,
  elements: 3,
  relationships: 2,
  views: 1,
  dependsOn: deps.map(d => ({ projectId: d as ProjectId, title: d, relationships: 1 })),
  usedBy: [],
})

// Only the fields the workspace overview reads
const view = {
  nodes: [
    { kind: '@group', id: 'g-sales', title: 'Sales', parent: null, color: 'blue' },
    { kind: '@group', id: 'g-data', title: 'Data', parent: null, color: 'indigo' },
    { kind: '@project', id: 'n-cart', projectId: 'cart', title: 'Cart', parent: 'g-sales', color: 'green' },
    { kind: '@project', id: 'n-lake', projectId: 'lake', title: 'Data lake', parent: 'g-data', color: 'amber' },
    { kind: '@project', id: 'n-misc', projectId: 'misc', title: 'Misc', parent: null, color: 'gray' },
  ],
  edges: [],
  legend: {
    colorBy: {
      title: 'lifecycle',
      entries: [
        { value: 'live', color: 'green', count: 1 },
        { value: 'beta', color: 'amber', count: 1 },
      ],
    },
  },
} as unknown as LayoutedProjectsView

const catalog = [project('cart', 'Cart', ['lake']), project('lake', 'Data lake'), project('misc', 'Misc')]

describe('workspace overview data', () => {
  const projects = buildHomeProjects(view, catalog)

  it('takes the area from the frame and the value from the legend', () => {
    expect(projects.map(p => [p.id, p.area, p.colorValue?.value ?? null])).toEqual([
      ['cart', 'Sales', 'live'],
      ['lake', 'Data', 'beta'],
      ['misc', null, null],
    ])
  })

  it('counts the facets', () => {
    expect(buildHomeFacets(view, projects)).toEqual({
      colorBy: {
        title: 'lifecycle',
        entries: [
          { value: 'live', color: 'green', count: 1 },
          { value: 'beta', color: 'amber', count: 1 },
        ],
      },
      areas: [{ name: 'Sales', count: 1 }, { name: 'Data', count: 1 }],
    })
  })

  it('filters by words, values and areas', () => {
    const ids = (filter: Partial<typeof NoHomeFilter>) =>
      filterProjects(projects, { ...NoHomeFilter, ...filter }).map(p => p.id)
    expect(ids({ query: 'data' })).toEqual(['lake'])
    // a project it depends on
    expect(ids({ query: 'lake' })).toEqual(['cart', 'lake'])
    expect(ids({ query: 'cart live' })).toEqual(['cart'])
    expect(ids({ colorValues: ['beta'] })).toEqual(['lake'])
    expect(ids({ areas: ['Sales', 'Data'], query: 'cart' })).toEqual(['cart'])
  })

  it('sections by area, projects without one last', () => {
    expect(sectionsByArea(projects, buildHomeFacets(view, projects).areas).map(s => s.name)).toEqual([
      'Sales',
      'Data',
      null,
    ])
    expect(sectionsByArea(projects.filter(p => p.area === null), [])).toEqual([
      { name: null, projects: [projects[2]] },
    ])
  })
})

describe('pushRecent', () => {
  const recent = (viewId: string): RecentView => ({
    projectId: 'p' as ProjectId,
    viewId: ViewId(viewId),
    title: viewId,
    viewType: 'element',
  })

  it('moves a view first, once, and keeps eight', () => {
    let views = ['a', 'b', 'c'].map(recent)
    views = pushRecent(views, recent('b'))
    expect(views.map(v => v.viewId)).toEqual(['b', 'a', 'c'])
    for (const id of ['d', 'e', 'f', 'g', 'h', 'i']) {
      views = pushRecent(views, recent(id))
    }
    expect(views.map(v => v.viewId)).toEqual(['i', 'h', 'g', 'f', 'e', 'd', 'b', 'a'])
  })
})

describe('projectTab', () => {
  const tab = (id: string, projectId: string, viewId: string): SavedTab => ({
    id,
    projectId: projectId as ProjectId,
    viewId: ViewId(viewId),
    title: viewId,
    viewType: 'element',
    leftOpen: false,
    diagram: {
      viewport: { x: 0, y: 0, zoom: 1 },
      viewportChangedManually: false,
      dynamicViewVariant: 'diagram',
      walkthroughStepId: null,
      focusedNode: null,
      collapsedFlows: [],
    },
    inspector: { type: 'view' },
    relationships: null,
    relationshipDetails: null,
  })

  it('prefers the tab on the index view', () => {
    const tabs = [tab('a', 'p1', 'context'), tab('b', 'p1', 'index'), tab('c', 'p2', 'index')]
    expect(projectTab(tabs, 'p1' as ProjectId)?.id).toBe('b')
  })

  it('takes the first tab of the project if none is on index', () => {
    const tabs = [tab('a', 'p2', 'index'), tab('b', 'p1', 'context'), tab('c', 'p1', 'landscape')]
    expect(projectTab(tabs, 'p1' as ProjectId)?.id).toBe('b')
  })

  it('is null if no tab shows the project', () => {
    expect(projectTab([tab('a', 'p2', 'index')], 'p1' as ProjectId)).toBeNull()
  })
})
