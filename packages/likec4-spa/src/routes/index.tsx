import { ViewId } from '@likec4/core/types'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { tryNext } from 'likec4:app-config'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    const projects = context.$projects.get()
    if (!context.isSingleProject) {
      throw redirect({
        to: tryNext ? '/next/' : '/projects/',
        mask: {
          to: '/',
          unmaskOnReload: true,
        },
      })
    }

    // The next version opens a single project in the shell, on its index view (not masked: the shell keeps
    // its tab and view in the URL)
    if (tryNext) {
      throw redirect({
        to: '/project/$projectId/next/$viewId/',
        params: { projectId: projects[0].id, viewId: ViewId('index') },
        replace: true,
      })
    }

    if (projects[0].landingPage && 'redirect' in projects[0].landingPage) {
      throw redirect({
        to: '/project/$projectId/view/$viewId/',
        params: { projectId: projects[0].id, viewId: ViewId('index') },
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
