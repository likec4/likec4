import { type ProjectId, DefaultMap } from '@likec4/core'
import { useStore } from '@nanostores/react'
import { deepEqual, shallowEqual } from 'fast-equals'
import { $projects } from 'likec4:projects'
import { $viewdata } from 'likec4:projects-overview'
import { computed, onMount, readonlyType } from 'nanostores'
import { atom } from 'nanostores'
import { use } from 'react'
import { hasSubObject, once } from 'remeda'
import { createWorkspaceCatalog } from '../../components/workspace-overview/catalog'
import { type HomeFacets, type HomeProject, buildHomeFacets, buildHomeProjects, filterProjects } from './home-data'
import { type HomeFilter, NoHomeFilter } from './home-data'

export const workspaceData = once(() => {
  const $filter = atom<HomeFilter>(NoHomeFilter)
  $filter.eq = shallowEqual

  onMount($filter, () => {
    // Reset filter when store is disposed
    return () => {
      $filter.set(NoHomeFilter)
    }
  })

  const { $catalog } = createWorkspaceCatalog($projects, $viewdata)

  const $workspaceProjects = computed([$viewdata, $catalog], (view, catalog) => {
    return buildHomeProjects(view, catalog.projects)

  })
  const $facets = computed([$viewdata, $workspaceProjects], (view, projects) => {
    return buildHomeFacets(view, projects)
  })
  $facets.eq = deepEqual

  const byId = new DefaultMap((projectId: ProjectId) => {
    const $atom = computed($workspaceProjects, (projects) => {
      const p = projects.find(p => p.id === projectId)
      if (!p) {
        throw new Error(`Project ${projectId} not found`)
      }
      return p
    })
    $atom.eq = deepEqual
    return $atom
  })

  const $filteredArr = computed([$workspaceProjects, $filter], (projects, filter) => {
    return filterProjects(projects, filter)
  })
  $filteredArr.eq = shallowEqual

  const $filtered = computed([$workspaceProjects, $filteredArr], (projects, filtered) => {
    return {
      filtered,
      isFiltered: filtered.length !== projects.length,
      notFound: filtered.length === 0 && projects.length > 0,
      totalProjects: projects.length,
    }
  })
  $filtered.eq = shallowEqual

  return {
    $workspaceProjects,
    $facets,
    $filter: readonlyType($filter),
    setFilter: (updater: Partial<HomeFilter> | ((current: HomeFilter) => HomeFilter)) => {
      const current = $filter.get()
      if (typeof updater === 'function') {
        $filter.set(updater(current))
        return
      }
      $filter.set({ ...current, ...updater })
    },
    $filtered,
    $projectById: (projectId: ProjectId) => byId.get(projectId),
  }
})

export function useWorkspaceProjects(): HomeProject[] {
  return useStore(workspaceData().$workspaceProjects)
}

export function useWorkspaceFiltered() {
  return useStore(workspaceData().$filtered)
}

export function useWorkspaceFacets(): HomeFacets {
  return useStore(workspaceData().$facets)
}

export function useWorkspaceFilter(): [
  HomeFilter,
  (updater: Partial<HomeFilter> | ((current: HomeFilter) => HomeFilter)) => void,
] {
  const { $filter, setFilter } = workspaceData()
  return [useStore($filter), setFilter]
}

export function useWorkspaceProject(projectId: ProjectId): HomeProject {
  return useStore(workspaceData().$projectById(projectId))
}
