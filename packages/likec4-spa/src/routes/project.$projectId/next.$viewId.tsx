import type { ViewId } from '@likec4/core/types'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import { isLoadedViewContext, useViewContext } from '../../hooks'
import { DockShell } from '../../pages/next/DockShell'
import { DEFAULT_TAB_ID } from '../../pages/next/shell.machine'
import { ViewNotFoundOrDiffPanel } from '../../pages/ViewReact'

/**
 * Prototype of the docking shell (see the "LikeC4 shell prototype" artifact).
 * Lives next to the regular view route and does not change it.
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  validateSearch: z.object({
    /**
     * The tab of the shell shown, created if there is none with this id
     */
    tab: z.string().min(1).default(DEFAULT_TAB_ID).catch(DEFAULT_TAB_ID),
  }),
  search: {
    middlewares: [
      stripSearchParams({ tab: DEFAULT_TAB_ID }),
    ],
  },
  component: NextViewPage,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function NextViewPage() {
  const { viewId } = Route.useParams()
  return (
    <LikeC4ViewContext viewId={viewId}>
      <LoadedView />
    </LikeC4ViewContext>
  )
}

/**
 * The shell, once the view of the URL is there
 */
function LoadedView() {
  const viewctx = useViewContext()
  if (!isLoadedViewContext(viewctx)) {
    return <ViewNotFoundOrDiffPanel viewId={viewctx.viewId} />
  }
  return <DockShell viewctx={viewctx} />
}
