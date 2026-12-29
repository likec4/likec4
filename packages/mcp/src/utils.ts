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
 * Rewrites every `{ type: [X, "null"] }` into `{ anyOf: [{ type: X }, { type: "null" }] }`, recursively.
 *
 * Zod compacts nullable types into a `type` array, which clients that map tool schemas onto a
 * single-`type` dialect (e.g. the OpenAI subset used for Gemini function declarations) may reject.
 * The contract is unchanged: nullable stays nullable, `required` is untouched.
 */
export function splitTypeArrays<T>(node: T): T {
  if (Array.isArray(node)) {
    return node.map(splitTypeArrays) as T
  }
  if (node === null || typeof node !== 'object') {
    return node
  }
  const { type, ...rest } = node as Record<string, unknown>
  const converted = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, splitTypeArrays(v)]))
  if (!Array.isArray(type)) {
    return (type === undefined ? converted : { type, ...converted }) as T
  }
  // Keep the other keywords (description, constraints…) on the outer schema
  const { anyOf, ...outer } = converted
  return {
    ...outer,
    anyOf: [...type.map(t => ({ type: t })), ...(Array.isArray(anyOf) ? anyOf : [])],
  } as T
}

/**
 * Makes the `tools/list` response advertise portable JSON Schemas (see {@link splitTypeArrays}).
 * Must be called after the tools are registered, as the SDK installs its handler on first registration.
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
