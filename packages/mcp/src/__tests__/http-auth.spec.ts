import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { sign } from 'hono/jwt'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setMcpServerCtx } from '../ctx'
import { type HttpAuthOptions, httpAuthFromArgs } from '../server/auth'
import { createHonoApp } from '../server/StreamableLikeC4MCPServer'

const factory = () => new McpServer({ name: 'test', version: '0.0.0' })

const ISSUER = 'https://idp.example/oauth2/default'
const RESOURCE = 'https://architecture.example/mcp'

async function signingKey(kid: string) {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )
  const publicJwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid, alg: 'RS256' }
  const privateJwk = { ...(await crypto.subtle.exportKey('jwk', privateKey)), kid, alg: 'RS256' }
  const token = (claims: Record<string, unknown> = {}) =>
    sign(
      {
        iss: ISSUER,
        aud: 'api://default',
        cid: 'client-a',
        sub: 'someone@example.com',
        exp: Math.floor(Date.now() / 1000) + 300,
        ...claims,
      },
      privateJwk,
    )
  return { publicJwk, token }
}

const urlOf = (input: RequestInfo | URL) =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

function issuerFetch(keys: () => JsonWebKey[]) {
  return vi.fn<typeof fetch>(async input => {
    const url = urlOf(input)
    if (url === `${ISSUER}/.well-known/openid-configuration`) {
      return Response.json({ issuer: ISSUER, jwks_uri: `${ISSUER}/v1/keys` })
    }
    if (url === `${ISSUER}/v1/keys`) {
      return Response.json({ keys: keys() })
    }
    return new Response('not found', { status: 404 })
  })
}

function app(fetchFn: typeof fetch, overrides: Partial<HttpAuthOptions> = {}) {
  return createHonoApp(factory, {
    auth: {
      issuer: ISSUER,
      resource: RESOURCE,
      audience: 'api://default',
      clientIds: ['client-a'],
      scopes: ['openid', 'offline_access'],
      fetch: fetchFn,
      ...overrides,
    },
  })
}

const ping = (token?: string) => ({
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    ...(token && { Authorization: `Bearer ${token}` }),
  },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
  }),
})

describe('http server auth', () => {
  afterEach(() => {
    setMcpServerCtx(undefined)
  })

  it('serves the protected resource metadata', async () => {
    const server = app(issuerFetch(() => []))
    for (const path of ['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource']) {
      const res = await server.request(path)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({
        resource: RESOURCE,
        authorization_servers: [ISSUER],
        bearer_methods_supported: ['header'],
        scopes_supported: ['openid', 'offline_access'],
      })
    }
  })

  it('challenges a request without token, and leaves the health check open', async () => {
    const fetchFn = issuerFetch(() => [])
    const server = app(fetchFn)
    const res = await server.request('/mcp', ping())
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toBe(
      'Bearer resource_metadata="https://architecture.example/.well-known/oauth-protected-resource/mcp"',
    )
    expect((await server.request('/health')).status).toBe(200)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('accepts a valid token', async () => {
    const { publicJwk, token } = await signingKey('k1')
    const res = await app(issuerFetch(() => [publicJwk])).request('/mcp', ping(await token()))
    expect(res.status).toBe(200)
  })

  it.each([
    ['another client', { cid: 'client-b' }],
    ['another audience', { aud: 'api://other' }],
    ['another issuer', { iss: 'https://idp.example/oauth2/other' }],
    ['an expired token', { exp: Math.floor(Date.now() / 1000) - 60 }],
  ])('rejects %s', async (_, claims) => {
    const { publicJwk, token } = await signingKey('k1')
    const res = await app(issuerFetch(() => [publicJwk])).request('/mcp', ping(await token(claims)))
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toContain('error="invalid_token"')
  })

  it('rejects a token signed by an unknown key, without refetching the keys at each request', async () => {
    const { publicJwk } = await signingKey('k1')
    const forged = await signingKey('k2')
    const fetchFn = issuerFetch(() => [publicJwk])
    const server = app(fetchFn)
    for (let i = 0; i < 3; i++) {
      expect((await server.request('/mcp', ping(await forged.token()))).status).toBe(401)
    }
    expect(fetchFn.mock.calls.filter(([input]) => urlOf(input).endsWith('/v1/keys'))).toHaveLength(1)
  })

  it('picks up a rotated key', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const first = await signingKey('k1')
      const second = await signingKey('k2')
      let keys = [first.publicJwk]
      const server = app(issuerFetch(() => keys))
      expect((await server.request('/mcp', ping(await first.token()))).status).toBe(200)
      keys = [first.publicJwk, second.publicJwk]
      vi.advanceTimersByTime(61_000)
      expect((await server.request('/mcp', ping(await second.token()))).status).toBe(200)
    } finally {
      vi.useRealTimers()
    }
  })

  it('fails with a server error when the issuer is unreachable', async () => {
    const { token } = await signingKey('k1')
    const res = await app(vi.fn<typeof fetch>(async () => new Response('down', { status: 503 })))
      .request('/mcp', ping(await token()))
    expect(res.status).toBe(500)
  })
})

describe('httpAuthFromArgs', () => {
  it('needs no auth without an issuer', () => {
    expect(httpAuthFromArgs({})).toBeUndefined()
  })

  it('splits the lists', () => {
    expect(httpAuthFromArgs({ issuer: ISSUER, resource: RESOURCE, clientIds: 'a, b', scopes: 'openid,profile' }))
      .toEqual({
        issuer: ISSUER,
        resource: RESOURCE,
        audience: undefined,
        clientIds: ['a', 'b'],
        scopes: ['openid', 'profile'],
      })
  })

  it('requires the resource with an issuer, and an issuer with any other option', () => {
    expect(() => httpAuthFromArgs({ issuer: ISSUER })).toThrow(/--auth-resource/)
    expect(() => httpAuthFromArgs({ resource: RESOURCE })).toThrow(/--auth-issuer/)
  })
})
