import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { afterEach, describe, expect, it } from 'vitest'
import { setMcpServerCtx } from '../ctx'
import { createHonoApp } from '../server/StreamableLikeC4MCPServer'

const factory = () => new McpServer({ name: 'test', version: '0.0.0' })

describe('http server allowed origins', () => {
  afterEach(() => {
    setMcpServerCtx(undefined)
  })

  it('accepts any origin by default', async () => {
    const app = createHonoApp(factory)
    const res = await app.request('/health', { headers: { Origin: 'https://evil.example' } })
    expect(res.status).toBe(200)
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('rejects a request from another origin', async () => {
    const app = createHonoApp(factory, { allowedOrigins: ['https://site.example'] })
    const res = await app.request('/mcp', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(res.status).toBe(403)
  })

  it('rejects the preflight of another origin', async () => {
    const app = createHonoApp(factory, { allowedOrigins: ['https://site.example'] })
    const res = await app.request('/mcp', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
    })
    expect(res.status).toBe(403)
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('accepts an allowed origin', async () => {
    const app = createHonoApp(factory, { allowedOrigins: ['https://site.example'] })
    const res = await app.request('/health', { headers: { Origin: 'https://site.example' } })
    expect(res.status).toBe(200)
    expect(res.headers.get('access-control-allow-origin')).toBe('https://site.example')
  })

  it('accepts a request without origin, as from a non-browser client', async () => {
    const app = createHonoApp(factory, { allowedOrigins: [] })
    const res = await app.request('/health')
    expect(res.status).toBe(200)
  })

  it('rejects every browser origin with an empty list', async () => {
    const app = createHonoApp(factory, { allowedOrigins: [] })
    const res = await app.request('/health', { headers: { Origin: 'https://site.example' } })
    expect(res.status).toBe(403)
  })

  it('keeps the initialized session for the next request', async () => {
    const app = createHonoApp(factory)
    const initialized = await app.request('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
      }),
    })
    expect(initialized.status).toBe(200)
    const sessionId = initialized.headers.get('mcp-session-id')
    expect(sessionId).toBeTruthy()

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
    expect(listed.status).toBe(200)

    const second = await app.request('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'other', version: '0' } },
      }),
    })
    expect(second.status).toBe(200)
    expect(second.headers.get('mcp-session-id')).not.toBe(sessionId)
  })
})
