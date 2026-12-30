import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { CreateMessageRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { setMcpServerCtx } from '../ctx'
import { createHonoApp } from '../server/StreamableLikeC4MCPServer'

function samplingServer() {
  const server = new McpServer(
    { name: 'test', version: '0.0.0' },
    { capabilities: { tools: {} }, enforceStrictCapabilities: true },
  )
  server.registerTool('ask', { description: 'Ask the client' }, async () => {
    const response = await server.server.request(
      {
        method: 'sampling/createMessage',
        params: {
          maxTokens: 16,
          messages: [{ role: 'user', content: { type: 'text', text: 'hi' } }],
        },
      },
      z.object({
        content: z.object({
          type: z.literal('text'),
          text: z.string(),
        }),
      }),
    )
    return {
      content: [{ type: 'text', text: response.content.text }],
    }
  })
  return server
}

function connect(app: ReturnType<typeof createHonoApp>, sessionId?: string) {
  const client = new Client(
    { name: 'test', version: '0.0.0' },
    { capabilities: { sampling: {} } },
  )
  client.setRequestHandler(CreateMessageRequestSchema, async () => ({
    model: 'test',
    role: 'assistant',
    content: { type: 'text', text: 'sampled' },
  }))
  const transport = new StreamableHTTPClientTransport(new URL('http://likec4.test/mcp'), {
    ...(sessionId ? { sessionId } : {}),
    fetch: async (input, init) => app.request(input, init),
  })
  return { client, transport }
}

describe('http server sessions', () => {
  afterEach(() => {
    setMcpServerCtx(undefined)
  })

  it('completes sampling on the initialized session and accepts a reconnect', async () => {
    const app = createHonoApp(samplingServer)
    const first = connect(app)
    await first.client.connect(first.transport)

    const result = await first.client.callTool({ name: 'ask', arguments: {} })
    expect(result).toMatchObject({
      content: [{ type: 'text', text: 'sampled' }],
    })

    const sessionId = first.transport.sessionId
    expect(sessionId).toBeTruthy()
    await first.client.close()

    const second = connect(app, sessionId)
    await second.client.connect(second.transport)
    const tools = await second.client.listTools()
    expect(tools.tools.map(tool => tool.name)).toEqual(['ask'])
    await second.client.close()
  })

  it('expires a session that stays idle after the client disconnects', async () => {
    const app = createHonoApp(samplingServer, { sessionIdleMs: 40 })
    const first = connect(app)
    await first.client.connect(first.transport)
    const sessionId = first.transport.sessionId
    expect(sessionId).toBeTruthy()
    await first.client.close()

    await new Promise(resolve => setTimeout(resolve, 120))

    const listed = await app.request('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'mcp-session-id': sessionId ?? '',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
        params: {},
      }),
    })
    expect(listed.status).toBe(404)
  })

  it('keeps a session while its event stream stays open', async () => {
    const app = createHonoApp(samplingServer, { sessionIdleMs: 40 })
    const first = connect(app)
    await first.client.connect(first.transport)

    await new Promise(resolve => setTimeout(resolve, 120))

    const tools = await first.client.listTools()
    expect(tools.tools.map(tool => tool.name)).toEqual(['ask'])
    await first.client.close()
  })
})
