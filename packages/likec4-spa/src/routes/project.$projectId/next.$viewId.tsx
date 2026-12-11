import type { ViewId } from '@likec4/core/types'
import { createFileRoute } from '@tanstack/react-router'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import { DockShell } from '../../pages/next/DockShell'

/**
 * Prototype of the docking shell (see the "LikeC4 shell prototype" artifact).
 * Lives next to the regular view route and does not change it.
 */
export const Route = createFileRoute('/project/$projectId/next/$viewId')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  component: NextViewPage,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function NextViewPage() {
  const { viewId } = Route.useParams()
  return (
    <LikeC4ViewContext viewId={viewId}>
      <DockShell />
    </LikeC4ViewContext>
  )
}
