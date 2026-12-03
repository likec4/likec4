import type { ViewId } from '@likec4/core/types'
import { createFileRoute, Outlet } from '@tanstack/react-router'
import { pageTitle } from 'likec4:app-config'
import { useEffect } from 'react'
import z from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { Header } from '../../components/view-page/Header'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import { useLikeC4ProjectContext } from '../../context/safeCtx'

export const Route = createFileRoute('/project/$projectId/view/$viewId')({
  params: z.object({
    viewId: z.string().transform((v) => v as ViewId),
  }),
  component: ViewLayout,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function ViewLayout() {
  const { viewId } = Route.useParams()
  const { $viewmodel, $project } = useLikeC4ProjectContext()

  const viewmodel = $viewmodel(viewId)

  useEffect(() => {
    const title = `${$project.get().title} - ${pageTitle}`
    let lastTitle = title
    const unsubscribe = viewmodel.subscribe((v) => {
      const newTitle = `${v?.titleOrId ?? 'Not found'} - ${title}`
      if (newTitle !== lastTitle) {
        lastTitle = newTitle
        document.title = newTitle
      }
    })
    return () => {
      unsubscribe()
      document.title = title
    }
  }, [viewmodel])

  return (
    <LikeC4ViewContext viewId={viewId}>
      <Outlet />
      <Header />
    </LikeC4ViewContext>
  )
}
