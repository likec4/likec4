import type { ViewId } from '@likec4/core/types'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadModel } from 'likec4:model'
import { NotFound } from '../../components/NotFound'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import { EmbedPage } from '../../pages/EmbedPage'

export const Route = createFileRoute('/project/$projectId/embed/$viewId')({
  loader: async ({ params }) => {
    const projectId = params.projectId
    const { $likec4model } = await loadModel(projectId)
    const view = $likec4model.get().findView(params.viewId)
    if (!view) {
      throw notFound()
    }
  },
  component: EmbedRoute,
  notFoundComponent: NotFound,
})

function EmbedRoute() {
  const { viewId } = Route.useParams()
  return (
    <LikeC4ViewContext viewId={viewId as ViewId}>
      <EmbedPage />
    </LikeC4ViewContext>
  )
}
