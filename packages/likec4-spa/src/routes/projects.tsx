import { Box } from '@likec4/styles/jsx'
import { createFileRoute, redirect, stripSearchParams } from '@tanstack/react-router'
import { pageTitle, tryNext } from 'likec4:app-config'
import { lazy } from 'react'
import { z } from 'zod'

const WorkspaceOverviewPage = lazy(async () => {
  const { WorkspaceOverviewPage } = await import('../pages/WorkspaceOverview')
  return {
    default: WorkspaceOverviewPage,
  }
})

export const Route = createFileRoute('/projects')({
  validateSearch: z.object({
    view: z.enum(['cards', 'table', 'map']).optional().catch('cards'),
  }),
  search: {
    middlewares: [
      stripSearchParams({
        view: 'cards',
      }),
    ],
  },
  beforeLoad: async ({ context: { $projects } }) => {
    // also for a single project: `/next` sends it to its index view
    if (tryNext) {
      throw redirect({
        to: '/next/',
      })
    }
    if ($projects.get().length < 2) {
      throw redirect({
        to: '/single-index/',
      })
    }
  },
  component: RouteComponent,
  head: () => ({
    meta: [
      {
        title: `Projects - ${pageTitle}`,
      },
    ],
  }),
  wrapInSuspense: true,
})

function RouteComponent() {
  const view = Route.useSearch({ select: s => s.view ?? 'cards' })
  const navigate = Route.useNavigate()
  return (
    <Box w={'100%'} h={'100%'} overflow={'hidden'}>
      <WorkspaceOverviewPage
        view={view}
        onViewChange={next => {
          void navigate({ search: prev => ({ ...prev, view: next }), replace: true })
        }}
      />
    </Box>
  )
}
