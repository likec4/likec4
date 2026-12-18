// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import { invariant } from '@likec4/core'
import * as z from 'zod/v4'
import { likec4Tool } from '../utils'
import { diffIdSchema, diffModeSchema, projectIdSchema, resolveModel } from './_common'

export const findRelationshipPaths = likec4Tool({
  name: 'find-relationship-paths',
  description:
    `Find chains of relationships from a source element to a target element, shortest first, up to maxDepth hops and at most 100 paths. Follows direct relationships only, unless includeIndirect adds implied relationships through nested elements. Source and target must differ; no connection returns an empty list.`,
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    title: 'Find relationship paths',
  },
  inputSchema: {
    sourceId: z.string().describe('Source element FQN'),
    targetId: z.string().describe('Target element FQN'),
    maxDepth: z.number().int().min(1).max(5).optional().default(3).describe(
      'Maximum path length (default: 3, max: 5)',
    ),
    includeIndirect: z.boolean().optional().default(false).describe(
      'Include indirect (implied) relationships through nested elements (default: false)',
    ),
    project: projectIdSchema,
    diffId: diffIdSchema,
    mode: diffModeSchema,
  },
  outputSchema: {
    paths: z.array(z.object({
      length: z.number().describe('Number of hops in the path'),
      steps: z.array(z.object({
        source: z.string().describe('Source element FQN'),
        target: z.string().describe('Target element FQN'),
        relationship: z.object({
          kind: z.string().nullable().describe('Relationship kind'),
          title: z.string().nullable().describe('Relationship title'),
          description: z.string().nullable().describe('Relationship description'),
          technology: z.string().nullable().describe('Relationship technology'),
          tags: z.array(z.string()).describe('Relationship tags'),
        }),
      })).describe('Ordered sequence of relationships in the path'),
    })),
  },
})(async (languageServices, args) => {
  const projectId = languageServices.projectsManager.ensureProjectId(args.project)
  const model = await resolveModel(languageServices, projectId, args.diffId, args.mode)

  const source = model.findElement(args.sourceId)
  invariant(source, `Source element "${args.sourceId}" not found in project "${projectId}"`)

  const target = model.findElement(args.targetId)
  invariant(target, `Target element "${args.targetId}" not found in project "${projectId}"`)

  invariant(source.id !== target.id, 'Source and target must be different elements')

  const maxDepth = args.maxDepth
  const maxPaths = 100
  const filter = args.includeIndirect ? 'all' : 'direct'

  type PathStep = {
    source: string
    target: string
    relationship: {
      kind: string | null
      title: string | null
      description: string | null
      technology: string | null
      tags: string[]
    }
  }

  type PathNode = {
    elementId: string
    path: PathStep[]
    visited: Set<string>
  }

  const queue: PathNode[] = [{
    elementId: source.id,
    path: [],
    visited: new Set([source.id]),
  }]

  const foundPaths: Array<{
    length: number
    steps: PathStep[]
  }> = []

  while (queue.length > 0 && foundPaths.length < maxPaths) {
    const current = queue.shift()!

    if (current.path.length >= maxDepth) {
      continue
    }

    const currentElement = model.findElement(current.elementId)
    if (!currentElement) continue

    for (const rel of currentElement.outgoing(filter)) {
      const nextId = rel.target.id

      if (nextId === target.id) {
        const pathStep: PathStep = {
          source: rel.source.id,
          target: rel.target.id,
          relationship: {
            kind: rel.kind,
            title: rel.title,
            description: rel.description.text,
            technology: rel.technology,
            tags: [...rel.tags],
          },
        }

        foundPaths.push({
          length: current.path.length + 1,
          steps: [...current.path, pathStep],
        })

        if (foundPaths.length >= maxPaths) {
          break
        }

        continue
      }

      if (current.visited.has(nextId)) {
        continue
      }

      const pathStep: PathStep = {
        source: rel.source.id,
        target: rel.target.id,
        relationship: {
          kind: rel.kind,
          title: rel.title,
          description: rel.description.text,
          technology: rel.technology,
          tags: [...rel.tags],
        },
      }

      queue.push({
        elementId: nextId,
        path: [...current.path, pathStep],
        visited: new Set([...current.visited, nextId]),
      })
    }
  }

  foundPaths.sort((a, b) => a.length - b.length)

  return { paths: foundPaths }
})
