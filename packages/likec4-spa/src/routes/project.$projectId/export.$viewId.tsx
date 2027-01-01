// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ViewId } from '@likec4/core/types'
import { preloadCodeHighlighter } from '@likec4/diagram/custom'
import { createFileRoute, notFound, stripSearchParams } from '@tanstack/react-router'
import { loadModel } from 'likec4:model'
import { z } from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { NotFound } from '../../components/NotFound'
import { LikeC4ViewContext } from '../../context/LikeC4ViewContext'
import {
  DEFAULT_EXPORT_NOTATION_POSITION,
  DEFAULT_EXPORT_NOTATION_TEXT,
  ExportNotationPositions,
  ExportNotationTexts,
} from '../../pages/export-layout'
import { ExportPage } from '../../pages/ExportPage'

export const Route = createFileRoute('/project/$projectId/export/$viewId')({
  validateSearch: z.object({
    description: z.boolean().optional().catch(false),
    download: z.boolean().optional().catch(false),
    format: z.enum(['png', 'jpeg']).optional().catch('png'),
    notation: z.boolean().optional().catch(false),
    notationPosition: z.enum(ExportNotationPositions).optional().catch(DEFAULT_EXPORT_NOTATION_POSITION),
    notationText: z.enum(ExportNotationTexts).optional().catch(DEFAULT_EXPORT_NOTATION_TEXT),
    quality: z.number().min(0).max(1).optional().catch(undefined),
  }),
  search: {
    middlewares: [
      stripSearchParams({
        description: false,
        download: false,
        format: 'png',
        notation: false,
        notationPosition: DEFAULT_EXPORT_NOTATION_POSITION,
        notationText: DEFAULT_EXPORT_NOTATION_TEXT,
        quality: undefined,
      }),
    ],
  },
  loader: async ({ params }) => {
    const projectId = params.projectId
    const { $likec4model } = await loadModel(projectId)
    const data = $likec4model.get().findView(params.viewId)
    if (!data) {
      throw notFound()
    }
    // The page is captured as soon as the diagram is ready, code blocks must be highlighted by then.
    // If the highlighter fails to load, they are exported as plain text
    await preloadCodeHighlighter().catch(console.error)
  },
  component: ExportRoute,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFound,
})

function ExportRoute() {
  const { viewId } = Route.useParams()
  return (
    <LikeC4ViewContext viewId={viewId as ViewId}>
      <ExportPage />
    </LikeC4ViewContext>
  )
}
