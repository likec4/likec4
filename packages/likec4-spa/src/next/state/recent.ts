import type { ProjectId, ViewId } from '@likec4/core/types'
import { deepEqual } from 'fast-equals'
import { atom, onMount, onSet } from 'nanostores'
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

function readStorage(): ReadonlyArray<RecentView> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed = RecentViewsSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data.views : []
  } catch {
    return []
  }
}

function writeStorage(views: ReadonlyArray<RecentView>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, views }))
  } catch {
    // storage is full or not available: the views are kept until the page goes away
  }
}

/**
 * Views shown in the docking shell, most recent first. Read from the local storage on the first use
 * and written to it when set: unlike the tabs (session storage), they are kept between visits.
 *
 * The storage is shared by every workspace served from this origin: see `useRecentViews` for the views of this one.
 */
export const $recentViews = atom<ReadonlyArray<RecentView>>([])
$recentViews.eq = deepEqual

/** What was read last, not to be written back: `onSet` is called for it too */
let fromStorage: ReadonlyArray<RecentView> | null = null

function readFromStorage(): void {
  fromStorage = readStorage()
  $recentViews.set(fromStorage)
}

onSet($recentViews, ({ newValue }) => {
  if (newValue !== fromStorage) {
    writeStorage(newValue)
  }
})

onMount($recentViews, () => {
  readFromStorage()
  // changed in another browser tab (the key is null when the storage is cleared)
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      readFromStorage()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
})

/**
 * Records a view shown in the docking shell
 */
export function pushRecentView(view: RecentView): void {
  $recentViews.set(pushRecent($recentViews.get(), view))
}
