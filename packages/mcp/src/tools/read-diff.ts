import type { DiffId } from '@likec4/core'
import { FqnRef } from '@likec4/core'
import { resolveMarkdownRefs } from '@likec4/core/utils'
import { entries, values } from 'remeda'
import * as z from 'zod/v4'
import { likec4Tool } from '../utils'
import { projectIdSchema } from './_common'

const countsSchema = z.object({
  added: z.number(),
  removed: z.number(),
  modified: z.number(),
})

export const readDiff = likec4Tool({
  name: 'read-diff',
  description: `
Read full details of a single model diff ("diff" block), including added/removed/modified elements, relations, introduced views, and affected views.

Request:
- diffId: string — diff identifier
- project: string (optional) — project id. Defaults to "default" if omitted.

Notes:
- Read-only, idempotent, no side effects.
`,
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    title: 'Read model diff',
  },
  inputSchema: {
    diffId: z.string().describe('Model diff identifier'),
    project: projectIdSchema,
  },
  outputSchema: {
    id: z.string(),
    title: z.string().nullable(),
    description: z.string().nullable(),
    added: z.object({
      elements: z.array(z.object({
        id: z.string(),
        kind: z.string(),
        title: z.string(),
      })),
      relations: z.array(z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
        title: z.string().nullable(),
      })),
      views: z.array(z.object({
        id: z.string(),
        title: z.string().nullable(),
      })),
    }),
    removed: z.object({
      elements: z.array(z.string()),
      relations: z.array(z.string()),
    }),
    modified: z.object({
      elements: z.array(z.object({
        id: z.string(),
        tags: z.array(z.string()),
        metadataKeys: z.array(z.string()),
      })),
    }),
    views: z.array(z.object({
      id: z.string(),
      title: z.string().nullable(),
      nodes: countsSchema,
      edges: countsSchema,
    })),
  },
})(async (languageServices, args) => {
  const projectId = languageServices.projectsManager.ensureProjectId(args.project)
  const result = await languageServices.modelDiffs.getDiff(args.diffId as DiffId, projectId)
  if (!result) {
    throw new Error(`Diff "${args.diffId}" not found in project "${projectId}"`)
  }
  const { diff, summary } = result
  const model = diff.description && 'md' in diff.description
    ? await languageServices.computedModel(projectId)
    : null
  const description = diff.description
    ? ('md' in diff.description
      ? resolveMarkdownRefs(diff.description.md, model?.resolveMarkdownRef)
      : diff.description.txt)
    : null

  return {
    id: diff.id,
    title: diff.title,
    description,
    added: {
      elements: values(diff.add.elements).map(el => ({
        id: el.id,
        kind: el.kind,
        title: el.title,
      })),
      relations: values(diff.add.relations).map(rel => ({
        id: rel.id,
        source: FqnRef.flatten(rel.source),
        target: FqnRef.flatten(rel.target),
        title: rel.title ?? null,
      })),
      views: values(diff.views ?? {}).map(v => ({
        id: v.id,
        title: v.title ?? null,
      })),
    },
    removed: {
      elements: [...diff.remove.elements],
      relations: [...diff.remove.relations],
    },
    modified: {
      elements: entries(diff.modify.elements).map(([id, overlay]) => ({
        id,
        tags: [...(overlay.tags ?? [])],
        metadataKeys: Object.keys(overlay.metadata ?? {}),
      })),
    },
    views: summary.views,
  }
})
