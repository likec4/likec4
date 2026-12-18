import type { DiffId } from '@likec4/core'
import * as z from 'zod/v4'
import { likec4Tool } from '../utils'
import { projectIdSchema } from './_common'

export const validateDiff = likec4Tool({
  name: 'validate-diff',
  description: `
Validate whether a model diff can be applied cleanly.
Reports LikeC4 diagnostics inside the diff, overlaps with other diffs, and destination or protected-file conflicts.

Request:
- diffId: string — diff identifier
- project: string (optional) — project id. Defaults to "default" if omitted.

Notes:
- Read-only, idempotent, no side effects. Does not modify any files.
`,
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    title: 'Validate model diff',
  },
  inputSchema: {
    diffId: z.string().describe('Model diff identifier'),
    project: projectIdSchema,
  },
  outputSchema: {
    diffId: z.string(),
    valid: z.boolean(),
    errors: z.array(z.string()),
    overlaps: z.array(z.string()),
    applyErrors: z.array(z.string()),
  },
})(async (languageServices, args) => {
  const projectId = languageServices.projectsManager.ensureProjectId(args.project)
  const result = await languageServices.modelDiffs.validateApply(args.diffId as DiffId, projectId)
  if (!result.found) {
    throw new Error(`Diff "${args.diffId}" not found in project "${projectId}"`)
  }
  const valid = result.errors.length === 0 && result.overlaps.length === 0 && result.applyErrors.length === 0
  return {
    diffId: args.diffId,
    valid,
    errors: result.errors,
    overlaps: result.overlaps,
    applyErrors: result.applyErrors,
  }
})
