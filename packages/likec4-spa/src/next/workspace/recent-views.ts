import type { ProjectId } from '@likec4/core'
import { deepEqual } from 'fast-equals'
import { $projectIds } from 'likec4:projects'
import { useEffect, useState } from 'react'
import { type RecentView, RecentViewsStorage } from '../state/recent'

/**
 * Read after mount, as the saved tabs: the shell records the view it leaves
 */
export function useRecentViews(): ReadonlyArray<RecentView>
/**
 * @param projectId - Optional project ID. If provided, returns recent views for that project. If omitted, returns global recent views.
 * @param limit - Optional limit for the number of views to return. Defaults to 5 if projectId is provided, 50 otherwise.
 */
export function useRecentViews(projectId: ProjectId, limit?: number): ReadonlyArray<RecentView>
export function useRecentViews(projectId?: ProjectId, limit?: number): ReadonlyArray<RecentView> {
  limit ??= projectId ? 5 : 10
  const [views, setViews] = useState(() => RecentViewsStorage.read(projectId).slice(0, limit))
  useEffect(() => {
    // the local storage is shared by every workspace served from this origin
    const projectIds = new Set<string>([...$projectIds.get()])
    if (projectId && !projectIds.has(projectId)) {
      setViews(current => current.length > 0 ? [] : current)
      return
    }
    setViews(current => {
      const newViews = RecentViewsStorage.read(projectId).slice(0, limit)
      return deepEqual(current, newViews) ? current : newViews
    })
  }, [projectId ?? null, limit])
  return views
}
