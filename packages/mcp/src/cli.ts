#!/usr/bin/env node

import { resolve } from 'node:path'
import { defineCommand, runMain } from 'citty'
import { logger } from './utils'
import { httpAuthFromArgs, startLikeC4MCP } from './index'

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
    'auth-issuer': {
      type: 'string',
      description: 'require an OAuth access token of this authorization server on the http server',
      valueHint: 'url',
      required: false,
    },
    'auth-resource': {
      type: 'string',
      description: 'public URL of the MCP endpoint, advertised to clients (required with --auth-issuer)',
      valueHint: 'url',
      required: false,
    },
    'auth-audience': {
      type: 'string',
      description: 'expected audience of the access tokens (default: the resource)',
      required: false,
    },
    'auth-client-ids': {
      type: 'string',
      description: 'comma-separated OAuth clients whose tokens are accepted (default: any)',
      valueHint: 'ids',
      required: false,
    },
    'auth-scopes': {
      type: 'string',
      description: 'comma-separated scopes advertised to clients',
      valueHint: 'scopes',
      required: false,
    },
    graphviz: {
      type: 'enum',
      options: ['binary', 'wasm'],
      description: 'use binary or wasm graphviz',
      default: 'wasm',
      required: false,
    },
    'cache-dir': {
      type: 'string',
      description: 'directory to keep computed layouts between runs (kept in memory by default)',
      valueHint: 'directory',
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
    const auth = httpAuthFromArgs({
      issuer: args['auth-issuer'],
      resource: args['auth-resource'],
      audience: args['auth-audience'],
      clientIds: args['auth-client-ids'],
      scopes: args['auth-scopes'],
    })
    const workspacePath = resolve(args.workspace || '.')

    if (args.watch) {
      logger.warn`watch for changes enabled, use ${'--no-watch'} to consume less resources`
    }

    await startLikeC4MCP({
      workspacePath,
      graphviz: args.graphviz,
      cacheDir: args['cache-dir'],
      mcp: useStdio ? 'stdio' : { port, allowedOrigins, auth },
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
