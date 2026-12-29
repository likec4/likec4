import { type ProjectId, DefaultMap } from '@likec4/core'
import { useStore } from '@nanostores/react'
import { deepEqual, shallowEqual } from 'fast-equals'
import { $projectIds } from 'likec4:projects'
import { computed } from 'nanostores'
import { type RecentView, $recentViews } from '../state/recent'

/**
 * Only of the projects of this workspace: the storage is shared by every workspace served from this origin
 */
const $workspaceRecentViews = computed([$recentViews, $projectIds], (views, projectIds) => {
  const known = new Set<ProjectId>(projectIds)
  return views.filter(v => known.has(v.projectId))
})
$workspaceRecentViews.eq = deepEqual

const byProject = new DefaultMap((projectId: ProjectId) => {
  const $views = computed($workspaceRecentViews, views => views.filter(v => v.projectId === projectId))
  $views.eq = shallowEqual
  return $views
})

/**
 * Views opened lately in the docking shell, most recent first
 *
 * @param projectId only of this project, else of the whole workspace
 */
export function useRecentViews(projectId?: ProjectId): ReadonlyArray<RecentView> {
  return useStore(projectId ? byProject.get(projectId) : $workspaceRecentViews)
}
