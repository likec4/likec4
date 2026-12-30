import type { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { expandedSearch } from '../../next/state/navigation'
import { $sharedLinkIssue, prepareSharedTab } from '../../next/state/open-shared-tab'
import { decodeSharedTab } from '../../next/state/shared-tab'

/**
 * A shared link: opens the docking shell on a tab as it was on the screen of who shared it (see `SharedTab`).
 *
 * Beside the route of the shell, not under it: the loader prepares the tab and goes to the shell before anything
 * of the shell starts. A link that cannot be read opens the view.
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId_/share')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  validateSearch: z.object({
    state: z.string().optional().catch(undefined),
  }),
  loaderDeps: ({ search: { state } }) => ({ state }),
  loader: async ({ params: { projectId, viewId }, deps: { state }, parentMatchPromise, preload }) => {
    const { loaderData } = await parentMatchPromise
    const link = state ? decodeSharedTab(state) : null
    if (state && !link && !preload) {
      $sharedLinkIssue.set('unreadable')
    }
    const url = link && loaderData && !preload
      ? prepareSharedTab(link, { projectId, viewId, $model: loaderData.$model, $diffs: loaderData.$diffs })
      : null
    throw redirect({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: url
        ? { tab: url.tab, dynamic: url.dynamic, diff: url.diff, ...expandedSearch(url.expanded) }
        : {},
      replace: true,
    })
  },
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})
