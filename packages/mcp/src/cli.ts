#!/usr/bin/env node

import { resolve } from 'node:path'
import { defineCommand, runMain } from 'citty'
import { logger } from './utils'
import { startLikeC4MCP } from './index'

const main = defineCommand({
  meta: {
    name: 'likec4-mcp-server',
    description: 'LikeC4 MCP server',
  },
  args: {
    stdio: {
      type: 'boolean',
      description: 'use stdio transport (default)',
      required: false,
    },
    http: {
      type: 'boolean',
      description: 'use streamable http transport',
      required: false,
    },
    port: {
      type: 'string',
      description: 'change http port',
      valueHint: 'number',
      required: false,
    },
    'allowed-origins': {
      type: 'string',
      description: 'comma-separated origins allowed to call the http server from a browser (default: any)',
      valueHint: 'origins',
      required: false,
    },
    graphviz: {
      type: 'enum',
      options: ['binary', 'wasm'],
      description: 'use binary or wasm graphviz',
      default: 'wasm',
      required: false,
    },
    watch: {
      type: 'boolean',
      description: 'disable watch for changes',
      default: true,
      required: false,
    },
    'read-only': {
      type: 'boolean',
      description: 'do not register the tools that write to the workspace (apply-semantic-layout)',
      default: false,
      required: false,
    },
    workspace: {
      type: 'positional',
      description: 'change workspace, can be set by LIKEC4_WORKSPACE env',
      valueHint: 'directory',
      required: false,
      default: process.env['LIKEC4_WORKSPACE'] || '.',
    },
  },
  setup({ args }) {
    if (args.stdio && (args.http || args.port)) {
      throw new Error('stdio and http are mutually exclusive')
    }
  },
  async run({ args }) {
    const useStdio = args.stdio || (!args.http && !args.port)

    const port = args.port ? parseInt(args.port) : 33335
    const allowedOrigins = args['allowed-origins']?.split(',').map(o => o.trim()).filter(Boolean)
    const workspacePath = resolve(args.workspace || '.')

    if (args.watch) {
      logger.warn`watch for changes enabled, use ${'--no-watch'} to consume less resources`
    }

    await startLikeC4MCP({
      workspacePath,
      graphviz: args.graphviz,
      mcp: useStdio ? 'stdio' : { port, allowedOrigins },
      configureLogger: true,
      watch: args.watch,
      readOnly: args['read-only'],
    })
  },
})

runMain(main).catch(err => {
  logger.error(err)
  process.exit(1)
})
