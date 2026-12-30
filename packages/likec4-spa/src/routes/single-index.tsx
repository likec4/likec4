// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { createFileRoute, notFound, redirect, stripSearchParams } from '@tanstack/react-router'
import { tryNext } from 'likec4:app-config'
import { loadDiffs } from 'likec4:diffs'
import { loadDocs } from 'likec4:docs'
import { loadProjectIcons } from 'likec4:icons'
import { loadModel } from 'likec4:model'
import { z } from 'zod'
import { ErrorComponent } from '../components/ErrorComponent'
import { ViewOutlet } from '../components/ViewOutlet'
import { LikeC4ProjectContext } from '../context/LikeC4ProjectContext'
import { ProjectIndexPage } from '../pages/ProjectIndex'

export const Route = createFileRoute('/single-index')({
  validateSearch: z.object({
    section: z.enum(['views', 'elements']).optional().catch('views'),
    view: z.enum(['cards', 'table']).optional().catch('cards'),
  }),
  search: {
    middlewares: [
      stripSearchParams({
        section: 'views',
        view: 'cards',
      }),
    ],
  },
  beforeLoad: () => {
    if (tryNext) {
      throw redirect({
        to: '/next/',
      })
    }
  },
  loader: async ({ context }) => {
    const projectId = context.projectId
    const [data, { $diffs }, { $docs }, IconRenderer] = await Promise.all([
      loadModel(projectId),
      loadDiffs(projectId),
      loadDocs(projectId),
      loadProjectIcons(projectId),
    ])
    const modelData = data.$likec4data.value
    if (!modelData) {
      throw notFound()
    }
    return {
      $model: data.$likec4model,
      $diffs,
      $docs,
      IconRenderer,
      projectId,
    }
  },
  component: RouteComponent,
  errorComponent: ErrorComponent,
})

function RouteComponent() {
  const data = Route.useLoaderData()
  const section = Route.useSearch({ select: s => s.section ?? 'views' })
  const mode = Route.useSearch({ select: s => s.view ?? 'cards' })
  const navigate = Route.useNavigate()
  return (
    <ViewOutlet>
      <LikeC4ProjectContext {...data}>
        <ProjectIndexPage
          section={section}
          onSectionChange={next => {
            void navigate({ search: prev => ({ ...prev, section: next }), replace: true })
          }}
          mode={mode}
          onModeChange={next => {
            void navigate({ search: prev => ({ ...prev, view: next }), replace: true })
          }} />
      </LikeC4ProjectContext>
    </ViewOutlet>
  )
}
