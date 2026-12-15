// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { DiffId, ViewId } from '@likec4/core'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types'
import { filterCompareView } from '@likec4/core/compute-view'
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server'
import * as z from 'zod/v4'
import { useLanguageServices } from '../ctx'
import { mcpToolSchema } from '../utils'
import { buildRenderPayload, diffIdSchema, diffModeSchema, projectIdSchema, resolveModel, toolError } from './_common'

export const renderViewResourceUri = 'ui://likec4/render-view.html'

// Copied from `@likec4/diagram` (src/base/const.ts), keep in sync.
// Importing `@likec4/diagram` here loads the whole React package (and its CSS) into the Node process.
const MinZoom = 0.05
const MaxZoom = 3

const renderOptionsSchema = z.object({
  size: z.enum(['compact', 'standard', 'large']).default('standard').describe('Initial canvas size hint'),
  fitView: z.boolean().default(true).describe('Fit the diagram into the canvas initially'),
  initialZoom: z.number().min(MinZoom).max(MaxZoom).optional().describe('Initial zoom level; overrides fitView'),
}).default({ size: 'standard', fitView: true })

export function renderViewTool(mcpServer: McpServer): McpServer {
  registerAppTool(
    mcpServer,
    'render-view',
    {
      title: 'Render View',
      description:
        `Renders a LikeC4 view as an interactive diagram (pan/zoom/fit) inline in the chat. Use it when the user wants to *see* a view; use "read-view" when only the view's structure (nodes/edges) is needed.`,
      inputSchema: mcpToolSchema({
        viewId: z.string().describe('View id (name)'),
        project: projectIdSchema,
        diffId: diffIdSchema,
        mode: diffModeSchema,
        fullModel: z.boolean().default(false)
          .describe('Include the complete model instead of data scoped to this view'),
        render: renderOptionsSchema,
      }),
      outputSchema: mcpToolSchema({
        id: z.string(),
        title: z.string(),
        project: z.string(),
        view: z.record(z.string(), z.unknown())
          .describe('Layouted view (nodes, edges, bounds), consumed by the paired render-view UI'),
        model: z.record(z.string(), z.unknown())
          .describe(
            'Layouted model data (specification, elements, relations, deployments), scoped to this view by default; '
              + 'complete when fullModel is true. '
              + 'Consumed by the paired UI to build a LikeC4Model for LikeC4ModelProvider — LikeC4Diagram requires one in context.',
          ),
        render: renderOptionsSchema,
      }),
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        title: 'Render view',
      },
      _meta: {
        ui: { resourceUri: renderViewResourceUri },
      },
    },
    async (args): Promise<CallToolResult> => {
      const languageServices = useLanguageServices()
      const projectId = languageServices.projectsManager.ensureProjectId(args.project)

      if (args.diffId) {
        const model = await resolveModel(languageServices, projectId, args.diffId, args.mode)
        if (!model.findView(args.viewId)) {
          return toolError(
            `View '${args.viewId}' not found for diff '${args.diffId}' in ${
              args.mode ?? 'to-be'
            } mode of project ${projectId}`,
          )
        }
        const diagram = await languageServices.modelDiffs.layoutCompareView({
          viewId: args.viewId as ViewId,
          diffId: args.diffId as DiffId,
          projectId,
        })
        if (!diagram) {
          return toolError(`View '${args.viewId}' not found for diff '${args.diffId}' in project ${projectId}`)
        }
        const layoutedView = filterCompareView(diagram, args.mode ?? 'to-be')
        const title = layoutedView.title ?? layoutedView.id
        return {
          content: [{
            type: 'text',
            text: `Rendered view "${title}"`,
          }],
          structuredContent: {
            ...buildRenderPayload({
              projectId,
              viewId: layoutedView.id,
              title,
              layoutedView,
              model,
              fullModel: args.fullModel,
            }),
            render: args.render,
          },
        }
      }

      const model = await languageServices.layoutedModel(projectId)
      const viewModel = model.findView(args.viewId)

      if (!viewModel) {
        return toolError(`View with ID '${args.viewId}' not found in project ${projectId}`)
      }
      if (!viewModel.isLayouted()) {
        return toolError(`View '${args.viewId}' has no layout`)
      }

      const layoutedView = viewModel.$layouted
      const title = viewModel.title ?? viewModel.id

      // LikeC4Diagram unconditionally reads model.specification (tag colors) via
      // TagStylesProvider, so the UI needs a real LikeC4Model, not just the view.
      // buildRenderPayload scopes model records by default, so the UI receives
      // only the data needed to render this view.
      return {
        content: [{
          type: 'text',
          text: `Rendered view "${title}"`,
        }],
        structuredContent: {
          ...buildRenderPayload({
            projectId,
            viewId: viewModel.id,
            title,
            layoutedView,
            model,
            fullModel: args.fullModel,
          }),
          render: args.render,
        },
      }
    },
  )
  return mcpServer
}
