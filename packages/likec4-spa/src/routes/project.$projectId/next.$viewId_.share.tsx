import type { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { expandedSearch, newTabId } from '../../next/state/navigation'
import { $savedTabs, saveTabs } from '../../next/state/saved-tabs'
import { SharedTabCodec } from '../../next/state/shared-tab'

/**
 * A shared link: saves its tab under a new id and goes to it, the shell restores it as any tab after a reload.
 * Beside the route of the shell, not under it, so that nothing of the shell starts here
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId_/share')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  validateSearch: z.object({
    state: z.string().default(''),
  }),
  beforeLoad: ({ context: { projectId }, params: { viewId }, search: { state, diff } }) => {
    // one that cannot be read throws: `errorComponent` shows the error
    const { version: _, ...tab } = SharedTabCodec.decode(state)
    const id = newTabId()
    saveTabs([...$savedTabs.get(), { ...tab, id }])
    throw redirect({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId },
      search: {
        tab: id,
        dynamic: tab.diagram.dynamicViewVariant,
        diff,
        ...expandedSearch(tab.expandedElement),
        doc: tab.doc?.id,
      },
      replace: true,
    })
  },
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})
