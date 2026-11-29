import { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { projects } from 'likec4:projects'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    if (projects.length > 1) {
      throw redirect({
        to: '/projects/',
        mask: {
          to: '/',
          unmaskOnReload: true,
        },
      })
    }

    if (projects[0].landingPage && 'redirect' in projects[0].landingPage) {
      throw redirect({
        to: '/project/$projectId/view/$viewId/',
        params: { projectId: context.projectId, viewId: ViewId('index') },
        mask: {
          to: '/',
          unmaskOnReload: true,
        },
      })
    }

    throw redirect({
      to: '/single-index/',
      search: true,
      mask: {
        to: '/',
        search: true,
        unmaskOnReload: true,
      },
    })
  },
})
