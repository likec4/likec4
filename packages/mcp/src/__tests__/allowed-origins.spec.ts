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
})
