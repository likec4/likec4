// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4LanguageServices } from '@likec4/language-server'
import { loggable, logger } from '@likec4/log'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { pipe, piped } from 'remeda'
import packageJson from '../../package.json' with { type: 'json' }
import { setMcpServerCtx } from '../ctx'
import { applySemanticLayoutPrompt } from '../prompts/applySemanticLayout'
import { projectResource } from '../resource/project'
import { renderViewResource } from '../resource/render-view'
import { applySemanticLayoutTool } from '../tools/apply-semantic-layout'
import { batchReadElements } from '../tools/batch-read-elements'
import { elementDiff } from '../tools/element-diff'
import { findRelationshipPaths } from '../tools/find-relationship-paths'
import { findRelationships } from '../tools/find-relationships'
import { listDiffs } from '../tools/list-diffs'
import { listProjects } from '../tools/list-projects'
import { previewViewTool } from '../tools/preview-view'
import { queryByMetadata } from '../tools/query-by-metadata'
import { queryByTagPattern } from '../tools/query-by-tag-pattern'
import { queryByTags } from '../tools/query-by-tags'
import { queryGraph } from '../tools/query-graph'
import { queryIncomersGraph } from '../tools/query-incomers-graph'
import { queryOutgoersGraph } from '../tools/query-outgoers-graph'
import { readDeployment } from '../tools/read-deployment'
import { readDiff } from '../tools/read-diff'
import { readElement } from '../tools/read-element'
import { readProjectSummary } from '../tools/read-project-summary'
import { readView } from '../tools/read-view'
import { removalImpact } from '../tools/removal-impact'
import { renderViewTool } from '../tools/render-view'
import { searchElement } from '../tools/search-element'
import { subgraphSummary } from '../tools/subgraph-summary'
import { validateDiff } from '../tools/validate-diff'

const instructions = `LikeC4 MCP – query and navigate LikeC4 models.

Conventions:
- All tools are read-only and idempotent.
- "project" is optional and defaults to "default".

Available tools:
- list-projects — List all LikeC4 projects in the workspace.
- read-project-summary — Project specification, configuration, all elements, deployment nodes and views. Input: { project? }.
- search-element — Search elements and deployment nodes across all projects by id/title/kind/shape/tags/metadata. Input: { search }.
- read-element — Full element details including relationships, includedInViews, deployedInstances, metadata and sourceLocation. Input: { id, project? }.
- read-deployment — Details of a deployment node or deployed instance. Input: { id, project? }.
- read-view — Full view details (nodes/edges) and sourceLocation. Input: { viewId, project? }.
- render-view — Renders a view as an interactive diagram (pan/zoom/fit) inline in chat, for hosts that support MCP Apps. Input: { viewId, project? }.
- preview-view — Renders a preview of a LikeC4 view defined by DSL text, in the context of an existing project's real elements, without saving to disk. The view id must be new: if it already exists, the tool returns an error and asks for a different id. Input: { dsl, project? }.
- find-relationships — Direct and indirect relationships between two elements in a project. Input: { element1, element2, project? }.
- query-graph — Query element hierarchy (ancestors, descendants, siblings, children, parent) and relationships (incomers, outgoers). Input: { elementId, queryType, includeIndirect?, project? }.
- query-incomers-graph — Get complete graph of all upstream dependencies/producers (recursive incomers). Much more efficient than repeated query-graph calls. Input: { elementId, includeIndirect?, maxDepth?, maxNodes?, project? }.
- query-outgoers-graph — Get complete graph of all downstream consumers/dependents (recursive outgoers). Much more efficient than repeated query-graph calls. Input: { elementId, includeIndirect?, maxDepth?, maxNodes?, project? }.
- query-by-metadata — Search elements by metadata key-value pairs with exact/contains/exists matching. Input: { key, value?, matchMode?, project? }.
- query-by-tags — Advanced tag filtering with boolean logic (allOf, anyOf, noneOf). Input: { allOf?, anyOf?, noneOf?, project? }.
- find-relationship-paths — Discover all paths (chains of relationships) between two elements with BFS traversal. Input: { sourceId, targetId, maxDepth?, includeIndirect?, project? }.
- batch-read-elements — Read details of multiple elements in a single call, reducing round-trips. Includes links and sourceLocation, same as read-element. Input: { ids, project? }.
- query-by-tag-pattern — Search elements by tag prefix/contains/suffix patterns. Input: { pattern, matchMode?, project? }.
- element-diff — Compare two elements side-by-side showing differences in properties, tags, metadata, and relationships. Input: { element1Id, element2Id, project? }.
- subgraph-summary — Compact summary of all descendants of a parent element with metadata, tags, and relationship counts. Input: { elementId, maxDepth?, metadataKeys?, project? }.
- removal-impact — What removing an element takes with it (safe delete dry run): relationships, deployed instances, affected views, orphans and source references. Input: { id, project? }.
- list-diffs — Model diffs (planned changes) with their added/removed/modified counts and the views they change. Input: { project? }.
- read-diff — Full details of a single model diff (added/removed/modified elements, relations, introduced views, affected views). Input: { diffId, project? }.
- validate-diff — Validate whether a model diff can be applied cleanly (diagnostics, overlaps, protected-file and destination conflicts). Input: { diffId, project? }.

Instructions:
- Identify the project first  
  - Use "search-element" to find elements by id/title/kind/shape/tags/metadata and select the project
  - Use "read-project-summary" to find all elements and deployment nodes inside the project, what kinds, tags, metadata keys are available
  - Use "list-projects" to list all available projects
- If response returns "sourceLocation", provide link to this location in the editor

Full documentation: https://likec4.dev/llms-full.txt
`

export interface CreateMCPServerOptions {
  /**
   * Do not register the tools and prompts that write to the workspace (`apply-semantic-layout`).
   * @default false
   */
  readOnly?: boolean | undefined
}

export function createMCPServer(_services: LikeC4LanguageServices, options: CreateMCPServerOptions = {}): McpServer {
  const mcp = new McpServer(
    {
      name: 'LikeC4',
      version: packageJson.version,
    },
    {
      instructions,
      enforceStrictCapabilities: true,
      capabilities: {
        completions: {},
        tools: {},
        logging: {},
        prompts: {},
        resources: {},
      },
    },
  )

  mcp.server.onerror = (err) => {
    logger.error(loggable(err))
  }

  const writeTools = options.readOnly
    ? (server: McpServer) => server
    : piped(applySemanticLayoutPrompt, applySemanticLayoutTool)

  return pipe(
    mcp,
    setMcpServerCtx,
    listProjects,
    readProjectSummary,
    readElement,
    readDeployment,
    readView,
    searchElement,
    findRelationships,
    findRelationshipPaths,
    // Because of limit on arguments in pipe
    piped(
      queryGraph,
      queryIncomersGraph,
      queryOutgoersGraph,
      queryByMetadata,
      queryByTags,
      queryByTagPattern,
    ),
    // Because of limit on arguments in pipe
    piped(
      batchReadElements,
      elementDiff,
      subgraphSummary,
      removalImpact,
      listDiffs,
      readDiff,
      validateDiff,
    ),
    writeTools,
    piped(
      renderViewTool,
      previewViewTool,
    ),
    // Resources
    piped(
      projectResource,
      renderViewResource,
    ),
  )
}
