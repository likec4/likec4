import type { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { SharedLinkError } from '../../next/SharedLinkError'
import { expandedSearch, newTabId } from '../../next/state/navigation'
import { saveSharedTab } from '../../next/state/open-shared-tab'
import { decodeSharedTab } from '../../next/state/shared-tab'

/**
 * A shared link: opens the docking shell on a tab as it was on the screen of who shared it (see `SharedTab`).
 *
 * Beside the route of the shell, not under it, so that nothing of the shell starts here. It only saves the tab
 * and goes to the shell, which restores it as after a reload, and checks what the model still has of it.
 * It has a page of its own only for a link that cannot be read.
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId_/share')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  validateSearch: z.object({
    state: z.string().default('').catch(''),
  }),
  beforeLoad: ({ context: { projectId }, params: { viewId }, search: { state }, preload }) => {
    const link = decodeSharedTab(state)
    if ('problem' in link) {
      return { problem: link.problem }
    }
    const { tab } = link
    const id = newTabId()
    if (!preload) {
      saveSharedTab(tab, { id, projectId, viewId })
    }
    throw redirect({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: {
        tab: id,
        dynamic: tab.diagram.dynamicViewVariant,
        diff: tab.link.diff?.id,
        ...expandedSearch(tab.expandedElement),
      },
      replace: true,
    })
  },
  component: SharePage,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function SharePage() {
  const { problem, projectId } = Route.useRouteContext()
  const { viewId } = Route.useParams()
  return <SharedLinkError problem={problem} projectId={projectId} viewId={viewId} />
}
