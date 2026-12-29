// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { describe } from 'vitest'
import { createMCPTest } from './test-utils'

const DSL = `
  specification {
    element system
    element container
  }
  model {
    cloud = system 'Cloud System' {
      ui = container 'Frontend'
    }
  }
`

const EXPECTED_TOOLS = [
  'list-projects',
  'read-project-summary',
  'read-element',
  'read-deployment',
  'read-view',
  'search-element',
  'find-relationships',
  'find-relationship-paths',
  'query-graph',
  'query-incomers-graph',
  'query-outgoers-graph',
  'query-by-metadata',
  'query-by-tags',
  'query-by-tag-pattern',
  'batch-read-elements',
  'element-diff',
  'subgraph-summary',
  'removal-impact',
  'list-diffs',
  'apply-semantic-layout',
  'render-view',
  'preview-view',
] as const

const JSON_SCHEMA_2020_12 = 'https://json-schema.org/draft/2020-12/schema'

const it = createMCPTest(DSL)

describe('createMCPServer — registration & discovery', () => {
  it('advertises tools, prompts, resources, and logging capabilities', async ({ pair, expect }) => {
    const caps = pair.client.getServerCapabilities()
    expect(caps).toBeDefined()
    expect(caps!.tools).toBeDefined()
    expect(caps!.prompts).toBeDefined()
    expect(caps!.resources).toBeDefined()
    expect(caps!.logging).toBeDefined()
  })

  it('exposes server identity', async ({ pair, expect }) => {
    const info = pair.client.getServerVersion()
    expect(info?.name).toBe('LikeC4')
    expect(info?.version).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('lists all expected tools, each with a description and input schema', async ({ pair, expect }) => {
    const { tools } = await pair.client.listTools()
    const names = tools.map(t => t.name).sort()

    expect(names).toEqual([...EXPECTED_TOOLS].sort())

    for (const tool of tools) {
      expect(tool.description, `tool ${tool.name} missing description`).toBeTruthy()
      expect(tool.description!.length).toBeGreaterThan(0)
      expect(tool.inputSchema, `tool ${tool.name} missing inputSchema`).toBeDefined()
      expect(tool.inputSchema.type).toBe('object')
    }
  })

  it('advertises input and output schemas as JSON Schema 2020-12', async ({ pair, expect }) => {
    const { tools } = await pair.client.listTools()

    for (const tool of tools) {
      expect(tool.inputSchema['$schema'], `tool ${tool.name} inputSchema uses the wrong dialect`).toBe(
        JSON_SCHEMA_2020_12,
      )
      expect(tool.outputSchema?.['$schema'], `tool ${tool.name} outputSchema uses the wrong dialect`).toBe(
        JSON_SCHEMA_2020_12,
      )
    }
  })

  it('advertises portable JSON Schemas without array-valued "type"', async ({ pair, expect }) => {
    const { tools } = await pair.client.listTools()
    const offenders: string[] = []
    const walk = (node: unknown, path: string) => {
      if (Array.isArray(node)) {
        node.forEach((item, i) => walk(item, `${path}[${i}]`))
      } else if (node !== null && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
          if (key === 'type' && Array.isArray(value)) {
            offenders.push(`${path}.type = ${JSON.stringify(value)}`)
          }
          walk(value, `${path}.${key}`)
        }
      }
    }
    for (const tool of tools) {
      walk(tool.inputSchema, `${tool.name}.inputSchema`)
      walk(tool.outputSchema, `${tool.name}.outputSchema`)
    }
    expect(offenders).toEqual([])
  })

  it('keeps nullable fields nullable using anyOf', async ({ pair, expect }) => {
    const { tools } = await pair.client.listTools()
    const batch = tools.find(t => t.name === 'batch-read-elements')
    const elements = (batch?.outputSchema as any).properties.elements.items
    expect(elements.properties.description.anyOf).toEqual([{ type: 'string' }, { type: 'null' }])
    expect(elements.required).toContain('description')
  })

  it('marks read-only tools with annotations', async ({ pair, expect }) => {
    const { tools } = await pair.client.listTools()
    const readElement = tools.find(t => t.name === 'read-element')
    expect(readElement?.annotations?.readOnlyHint).toBe(true)
  })

  it('lists the apply_semantic_layout prompt', async ({ pair, expect }) => {
    const { prompts } = await pair.client.listPrompts()
    const names = prompts.map(p => p.name)
    expect(names).toContain('apply_semantic_layout')
  })

  it('lists project resources via the resource template', async ({ pair, expect }) => {
    const { resources } = await pair.client.listResources()
    expect(resources.length).toBeGreaterThan(0)
    const defaultProject = resources.find(r => r.uri === 'likec4://project/default')
    expect(defaultProject).toBeDefined()
    expect(defaultProject!.name).toBeTruthy()
  })

  it('lists the resource template', async ({ pair, expect }) => {
    const { resourceTemplates } = await pair.client.listResourceTemplates()
    const template = resourceTemplates.find(t => t.uriTemplate === 'likec4://project/{projectId}')
    expect(template).toBeDefined()
    expect(template!.name).toBe('likec4-project')
    expect(template!.mimeType).toBe('application/json')
  })
})
