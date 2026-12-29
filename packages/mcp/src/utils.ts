// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4LanguageServices } from '@likec4/language-server'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { RequestHandlerExtra } from '@modelcontextprotocol/sdk/shared/protocol.js'
import type {
  CallToolResult,
  ServerNotification,
  ServerRequest,
  ToolAnnotations,
} from '@modelcontextprotocol/sdk/types.js'
import type { IsUnknown } from 'type-fest'
import { hasProp } from '@likec4/core'
import { loggable, logger as mainLogger } from '@likec4/log'
import { isEmptyish } from 'remeda'
import { type ZodRawShape, z } from 'zod/v4'
import { useLanguageServices } from './ctx'

export const logger = mainLogger.getChild('mcp')

export type MCPRegistrationFunction = (mcpServer: McpServer) => McpServer

type inferArg<Args = unknown, Default = undefined> =
  // dprint-ignore
  Args extends ZodRawShape
    ? z.output<z.ZodObject<Args>>
    : IsUnknown<Args> extends true
      ? unknown
      : Default

const JSON_SCHEMA_2020_12 = 'https://json-schema.org/draft/2020-12/schema'

/**
 * Wraps an MCP tool schema and declares JSON Schema 2020-12.
 *
 * MCP SDK 1.x otherwise converts Zod schemas with draft-07 metadata. Direct tool registrations must apply this
 * helper to both input and output schemas.
 */
export function mcpToolSchema<Shape extends ZodRawShape>(shape: Shape): z.ZodObject<Shape> {
  return z.object(shape).meta({ $schema: JSON_SCHEMA_2020_12 })
}

type LikeC4ToolCallbackWithoutArgs = (
  tool: (
    languageServices: LikeC4LanguageServices,
    extra: RequestHandlerExtra<ServerRequest, ServerNotification>,
  ) => Promise<string>,
) => MCPRegistrationFunction
type LikeC4ToolCallbackWithArgs<Args extends ZodRawShape> = (
  tool: (
    languageServices: LikeC4LanguageServices,
    args: inferArg<Args>,
    extra: RequestHandlerExtra<ServerRequest, ServerNotification>,
  ) => Promise<string>,
) => MCPRegistrationFunction
type LikeC4ToolCallbackWithInOut<Args extends ZodRawShape, Out extends ZodRawShape> = (
  tool: (
    languageServices: LikeC4LanguageServices,
    args: inferArg<Args>,
    extra: RequestHandlerExtra<ServerRequest, ServerNotification>,
  ) => Promise<inferArg<Out, string>>,
) => MCPRegistrationFunction

export function likec4Tool(
  config: {
    name: string
    description?: string
    inputSchema?: never
    outputSchema?: never
    annotations?: ToolAnnotations
  },
): LikeC4ToolCallbackWithoutArgs
export function likec4Tool<InputArgs extends ZodRawShape>(
  config: {
    name: string
    description?: string
    inputSchema: InputArgs
    outputSchema?: never
    annotations?: ToolAnnotations
  },
): LikeC4ToolCallbackWithArgs<InputArgs>
export function likec4Tool<InputArgs extends ZodRawShape, OutputArgs extends ZodRawShape>(
  config: {
    name: string
    description?: string
    inputSchema: InputArgs
    outputSchema: OutputArgs
    annotations?: ToolAnnotations
  },
): LikeC4ToolCallbackWithInOut<InputArgs, OutputArgs>
export function likec4Tool(
  config: {
    name: string
    description?: string
    inputSchema?: ZodRawShape
    outputSchema?: ZodRawShape
    annotations?: ToolAnnotations
  },
) {
  return (tool: Function) => (mcpServer: McpServer) => {
    const { name, description, inputSchema, outputSchema, ...rest } = config
    const hasStructuredOutput = outputSchema !== undefined && !isEmptyish(outputSchema)
    const toolConfig = {
      description: description?.trim() ?? '',
      ...rest,
      ...(inputSchema !== undefined ? { inputSchema: mcpToolSchema(inputSchema) } : {}),
      ...(outputSchema !== undefined ? { outputSchema: mcpToolSchema(outputSchema) } : {}),
    }
    mcpServer.registerTool(
      name,
      toolConfig,
      async (...args: any[]): Promise<CallToolResult> => {
        const languageServices = useLanguageServices()
        logger.debug('Calling tool {name}, args: {args}', { name, args })
        try {
          const result = await tool.apply(null, [languageServices, ...args])
          if (typeof result === 'string') {
            return {
              content: [{
                type: 'text',
                text: result,
              }],
            }
          }
          if (hasStructuredOutput) {
            return {
              content: [],
              structuredContent: result,
            }
          }
          if (hasProp(result, 'content')) {
            return result as CallToolResult
          }
          return {
            content: [{
              type: 'text',
              text: JSON.stringify(result),
            }],
          }
        } catch (err) {
          logger.error(`Tool ${name} failed`, { err })
          return {
            content: [{
              type: 'text',
              text: loggable(err),
            }],
            isError: true,
          }
        }
      },
    )
    return mcpServer
  }
}

/**
 * Rewrites every `{ type: [X, "null"] }` into `{ anyOf: [{ type: X }, { type: "null" }] }`,
 * recursively.
 *
 * Zod compacts nullable types into a `type` array, which clients that map tool schemas onto a
 * single-`type` dialect (e.g. the OpenAI subset used for Gemini function declarations) may reject.
 * The contract is unchanged: nullable stays nullable, `required` is untouched.
 * Values of `enum`, `const`, `default`, `examples` and `dependentRequired` are data, not schemas:
 * they are copied as-is.
 * A `type` key is a keyword only when its value is a string or an array of strings; otherwise it is
 * a property named `type` and is rewritten like any other key. When the schema already has an
 * `anyOf`, both lists must match, so the original one is kept under `allOf`.
 */
export function splitTypeArrays<T>(node: T): T {
  if (Array.isArray(node)) {
    return node.map(splitTypeArrays) as T
  }
  if (node === null || typeof node !== 'object') {
    return node
  }
  const record = node as Record<string, unknown>
  const rawType = record['type']
  const typeList = isStringArray(rawType) && rawType.length > 0 ? rawType : undefined
  const converted: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record)) {
    if (SCHEMA_MAPS.has(key) && isRecord(value)) {
      // Each value is a schema, whatever its name (e.g. a property called `default`)
      converted[key] = Object.fromEntries(
        Object.entries(value).map(([name, schema]) => [name, splitTypeArrays(schema)]),
      )
    } else if (key === 'dependencies' && isRecord(value)) {
      // Each value is either a list of property names (copied) or a schema
      converted[key] = Object.fromEntries(
        Object.entries(value).map(([name, dep]) => [
          name,
          Array.isArray(dep) ? dep : splitTypeArrays(dep),
        ]),
      )
    } else if (DATA_KEYWORDS.has(key)) {
      converted[key] = value
    } else if (key === 'type' && typeList) {
      continue
    } else {
      converted[key] = splitTypeArrays(value)
    }
  }
  if (!typeList) {
    return converted as T
  }
  const branches = typeList.map(t => ({ type: t }))
  // Keep the other keywords (description, constraints…) on the outer schema
  const { anyOf, ...others } = converted
  if (anyOf === undefined) {
    return { ...others, anyOf: branches } as T
  }
  const { allOf = [], ...rest } = others as { allOf?: unknown[] }
  return { ...rest, allOf: [...allOf, { anyOf: branches }, { anyOf }] } as T
}

const DATA_KEYWORDS = new Set(['enum', 'const', 'default', 'examples', 'dependentRequired'])

// Keywords whose object value maps names to schemas
const SCHEMA_MAPS = new Set([
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'dependentSchemas',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(v => typeof v === 'string')
}

/**
 * Makes the `tools/list` response advertise portable JSON Schemas (see {@link splitTypeArrays}).
 * Must be called after the tools are registered, as the SDK installs its handler on first
 * registration.
 * If the handler cannot be found, the server is returned unchanged (silent fallback).
 * `_requestHandlers` is private in @modelcontextprotocol/sdk 1.32.2; the integration test fails
 * if it is renamed.
 */
export function withPortableToolSchemas(mcpServer: McpServer): McpServer {
  const handlers = (mcpServer.server as unknown as {
    _requestHandlers?: Map<string, (...args: any[]) => Promise<any>>
  })._requestHandlers
  const original = handlers?.get('tools/list')
  if (!handlers || !original) {
    return mcpServer
  }
  handlers.set('tools/list', async (...args) => {
    const result = await original(...args)
    return {
      ...result,
      tools: result.tools.map((tool: any) => ({
        ...tool,
        inputSchema: splitTypeArrays(tool.inputSchema),
        ...(tool.outputSchema ? { outputSchema: splitTypeArrays(tool.outputSchema) } : {}),
      })),
    }
  })
  return mcpServer
}
