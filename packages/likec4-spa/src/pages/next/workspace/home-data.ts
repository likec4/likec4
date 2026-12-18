import type { LayoutedProjectsView } from '@likec4/core'
import type { ProjectId, ThemeColor, ViewId } from '@likec4/core/types'
import type { CatalogProject } from '../../../components/workspace-overview/catalog'
import { useStore } from '@nanostores/react'
import { useNavigate } from '@tanstack/react-router'
import { $projects } from 'likec4:projects'
import { atom, onMount } from 'nanostores'
import { useCallback } from 'react'
import { newTabId } from '../hooks'
import { type SavedTab, SavedTabsStorage } from '../tab.state'

/**
 * The `colorBy` value of a project, as the projects overview colors it
 */
export interface ProjectColorValue {
  readonly value: string
  readonly color: ThemeColor
}

/**
 * A project of the workspace overview: the catalog project, with its area and its `colorBy` value
 */
export interface HomeProject extends CatalogProject {
  /**
   * Title of the frame the project is in (`groupBy` of the projects overview), `null` without one
   */
  readonly area: string | null
  readonly colorValue: ProjectColorValue | null
}

export interface HomeFacets {
  /**
   * Values of `colorBy`, with the title of the legend, `null` without `colorBy`
   */
  readonly colorBy: {
    readonly title: string
    readonly entries: ReadonlyArray<ProjectColorValue & { readonly count: number }>
  } | null
  /**
   * Frames in the order of the overview, with the number of projects in each
   */
  readonly areas: ReadonlyArray<{ readonly name: string; readonly count: number }>
}

/**
 * Adds the area and the `colorBy` value to the catalog projects.
 * The area is the frame of the project node; the value is the legend entry of the node color,
 * if only one entry has that color.
 */
export function buildHomeProjects(
  view: LayoutedProjectsView,
  projects: ReadonlyArray<CatalogProject>,
): HomeProject[] {
  const groupTitles = new Map<string, string>()
  const nodes = new Map<ProjectId, LayoutedProjectsView['nodes'][number]>()
  for (const node of view.nodes) {
    if (node.kind === '@group') {
      groupTitles.set(node.id, node.title)
    } else {
      nodes.set(node.projectId, node)
    }
  }
  const entries = view.legend?.colorBy.entries ?? []
  const valueOf = (color: string): ProjectColorValue | null => {
    const matching = entries.filter(e => e.color === color)
    const [entry] = matching
    return entry && matching.length === 1 ? { value: entry.value, color: entry.color } : null
  }
  return projects.map(project => {
    const node = nodes.get(project.id)
    return {
      ...project,
      area: (node?.parent && groupTitles.get(node.parent)) || null,
      colorValue: node ? valueOf(node.color) : null,
    }
  })
}

export function buildHomeFacets(view: LayoutedProjectsView, projects: ReadonlyArray<HomeProject>): HomeFacets {
  const legend = view.legend?.colorBy
  const areas: Array<{ name: string; count: number }> = []
  for (const node of view.nodes) {
    if (node.kind === '@group' && !areas.some(a => a.name === node.title)) {
      areas.push({ name: node.title, count: projects.filter(p => p.area === node.title).length })
    }
  }
  return {
    colorBy: legend
      ? {
        title: legend.title,
        entries: legend.entries.map(e => ({
          value: e.value,
          color: e.color,
          count: projects.filter(p => p.colorValue?.value === e.value).length,
        })),
      }
      : null,
    areas: areas.filter(a => a.count > 0),
  }
}

export interface HomeFilter {
  readonly query: string
  /** `colorBy` values: a project with one of them, any project when empty */
  readonly colorValues: ReadonlyArray<string>
  /** Areas: a project in one of them, any project when empty */
  readonly areas: ReadonlyArray<string>
}

export const NoHomeFilter: HomeFilter = { query: '', colorValues: [], areas: [] }

export function isFiltered(filter: HomeFilter): boolean {
  return filter.colorValues.length > 0 || filter.areas.length > 0
}

/**
 * Projects that match the query (title, id, folder, area, value, the projects they depend on)
 * and the picked values and areas
 */
export function filterProjects(projects: ReadonlyArray<HomeProject>, filter: HomeFilter): HomeProject[] {
  const words = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return projects.filter(project => {
    switch (true) {
      case filter.colorValues.length > 0 && !filter.colorValues.includes(project.colorValue?.value ?? ''):
      case filter.areas.length > 0 && !filter.areas.includes(project.area ?? ''):
        return false
      case words.length === 0:
        return true
    }
    const text = [
      project.title,
      project.id,
      project.path ?? '',
      project.area ?? '',
      project.colorValue?.value ?? '',
      ...project.dependsOn.map(l => l.title),
    ].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/**
 * Projects by area, in the order of the areas; projects without an area last.
 * One section without a name when no project has an area.
 */
export function sectionsByArea(
  projects: ReadonlyArray<HomeProject>,
  areas: ReadonlyArray<{ readonly name: string }>,
): Array<{ name: string | null; projects: HomeProject[] }> {
  if (projects.every(p => p.area === null)) {
    return projects.length > 0 ? [{ name: null, projects: [...projects] }] : []
  }
  const sections: Array<{ name: string | null; projects: HomeProject[] }> = areas
    .map(({ name }) => ({ name, projects: projects.filter(p => p.area === name) }))
  const rest = projects.filter(p => p.area === null || !areas.some(a => a.name === p.area))
  if (rest.length > 0) {
    sections.push({ name: null, projects: rest })
  }
  return sections.filter(s => s.projects.length > 0)
}

/**
 * The saved tab a project opens in: the one on its index view, else its first tab.
 * Null if no tab shows the project (it opens in a new tab).
 */
export function projectTab(tabs: ReadonlyArray<SavedTab>, projectId: ProjectId): SavedTab | null {
  const ofProject = tabs.filter(t => t.projectId === projectId)
  return ofProject.find(t => t.viewId === 'index') ?? ofProject[0] ?? null
}

const $savedTabs = atom<ReadonlyArray<SavedTab>>([])
onMount($savedTabs, () => {
  $savedTabs.set([])
  requestAnimationFrame(() => {
    // tabs of projects of this workspace (another one may have been served from this origin)
    const projectIds = new Set<string>($projects.get().map(p => p.id))
    $savedTabs.set(SavedTabsStorage.read().filter(t => projectIds.has(t.projectId)))
  })
})

/**
 * Opens a view in the docking shell: in the saved tab with this id, or in a new tab
 */

export function useOpenInShell(): (
  target: { projectId: ProjectId; viewId: ViewId; tabId?: string | undefined },
) => void {
  const navigate = useNavigate()
  return useCallback(({ projectId, viewId, tabId }) => {
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: { tab: tabId ?? newTabId() },
    })
  }, [navigate])
} /**
 * The tabs of the docking shell, as it saved them. Read after mount:
 * the shell saves its tabs when it unmounts, after the overview renders.
 */

export function useSavedTabs(): ReadonlyArray<SavedTab> {
  return useStore($savedTabs)
}
