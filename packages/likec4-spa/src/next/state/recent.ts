import type { ProjectId, ViewId } from '@likec4/core/types'
import { z } from 'zod'

/**
 * A non-empty string, typed as the id it stands for
 */
const id = <T extends string>() => z.custom<T>(v => typeof v === 'string' && v.length > 0)

const RecentViewSchema = z.object({
  projectId: id<ProjectId>(),
  viewId: id<ViewId>(),
  /**
   * Title and type of the view when it was shown: the view may be gone since
   */
  title: z.string(),
  viewType: z.enum(['element', 'deployment', 'dynamic']),
})

/**
 * A view shown in the docking shell, for the workspace overview
 */
export type RecentView = z.infer<typeof RecentViewSchema>

const RecentViewsSchema = z.object({
  version: z.literal(1),
  views: z.array(RecentViewSchema),
})

const STORAGE_KEY = 'likec4:next:recent'

/** How many views are kept */
const MAX_RECENT = 10

/**
 * Puts the view first, without its earlier entry, and keeps the {@link MAX_RECENT} latest
 */
export function pushRecent(views: ReadonlyArray<RecentView>, view: RecentView): RecentView[] {
  return [
    view,
    ...views.filter(v => v.projectId !== view.projectId || v.viewId !== view.viewId),
  ].slice(0, MAX_RECENT)
}

/**
 * Views shown in the docking shell, most recent first, in the local storage:
 * unlike the tabs (session storage), they are kept between visits
 */
export const RecentViewsStorage = {
  read(projectId?: ProjectId): ReadonlyArray<RecentView> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        return []
      }
      const parsed = RecentViewsSchema.safeParse(JSON.parse(raw))
      if (parsed.success) {
        if (!!projectId) {
          return parsed.data.views.filter(v => v.projectId === projectId)
        }
        return parsed.data.views
      }
      return []
    } catch {
      return []
    }
  },
  push(view: RecentView): void {
    try {
      const views = pushRecent(RecentViewsStorage.read(), view)
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, views }))
    } catch {
      // storage is full or not available: the view is not kept
    }
  },
}
