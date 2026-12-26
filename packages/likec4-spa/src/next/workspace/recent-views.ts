import { $projects } from 'likec4:projects'
import { useEffect, useState } from 'react'
import { type RecentView, RecentViewsStorage } from '../state/recent'

/**
 * Read after mount, as the saved tabs: the shell records the view it leaves
 */
export function useRecentViews(): ReadonlyArray<RecentView> {
  const [views, setViews] = useState<ReadonlyArray<RecentView>>([])
  useEffect(() => {
    // the local storage is shared by every workspace served from this origin
    const projectIds = new Set<string>($projects.get().map(p => p.id))
    setViews(RecentViewsStorage.read().filter(v => projectIds.has(v.projectId)))
  }, [])
  return views
}
