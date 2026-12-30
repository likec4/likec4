import { ViewId } from '@likec4/core/types'
import { Box } from '@likec4/styles/jsx'
import { createFileRoute, redirect, stripSearchParams } from '@tanstack/react-router'
import { pageTitle } from 'likec4:app-config'
import { isSingleProject } from 'likec4:projects'
import { lazy, Suspense } from 'react'
import { z } from 'zod'

const WorkspaceHome = lazy(async () => {
  const { WorkspaceHome } = await import('../next/workspace/WorkspaceHome')
  return {
    default: WorkspaceHome,
  }
})

/**
 * Prototype of the workspace overview of the docking shell (see the "LikeC4 shell prototype" artifact).
 * Lives next to `/projects` and does not change it.
 */
export const Route = createFileRoute('/next')({
  validateSearch: z.object({
    layout: z.enum(['cards', 'list', 'map']).optional().catch('cards'),
  }),
  search: {
    middlewares: [
      stripSearchParams({
        layout: 'cards',
      }),
    ],
  },
  // A single project has no workspace to show: its index view instead (as `/` does)
  beforeLoad: ({ context }) => {
    if (isSingleProject) {
      throw redirect({
        to: '/project/$projectId/next/$viewId/',
        params: { projectId: context.projectId, viewId: ViewId('index') },
        replace: true,
      })
    }
  },
  component: RouteComponent,
  head: () => ({
    meta: [
      {
        title: `Workspace - ${pageTitle}`,
      },
    ],
  }),
})

function RouteComponent() {
  const layout = Route.useSearch({ select: s => s.layout ?? 'cards' })
  const navigate = Route.useNavigate()
  return (
    <Box w={'100%'} h={'100%'} overflow={'hidden'}>
      <Suspense>
        <WorkspaceHome
          layout={layout}
          onLayoutChange={next => {
            void navigate({ search: prev => ({ ...prev, layout: next }), replace: true })
          }}
        />
      </Suspense>
    </Box>
  )
}
