import { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { tryNext } from 'likec4:app-config'

export const Route = createFileRoute('/project/$projectId/')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: tryNext ? '/project/$projectId/next/$viewId/' : '/project/$projectId/view/$viewId/',
      replace: true,
      params: {
        projectId: params.projectId,
        viewId: ViewId('index'),
      },
    })
  },
})
