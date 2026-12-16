import type { Context, MiddlewareHandler } from 'hono'
import { decode, verifyWithJwks } from 'hono/jwt'
import { logger } from '../utils'

type Jwk = NonNullable<Parameters<typeof verifyWithJwks>[1]['keys']>[number]
type JwtPayload = Awaited<ReturnType<typeof verifyWithJwks>>

export interface HttpAuthOptions {
  /**
   * OAuth authorization server that issues the access tokens (its metadata gives the signing keys),
   * e.g. `https://example.okta.com/oauth2/default`.
   */
  issuer: string
  /**
   * Public URL of the MCP endpoint, e.g. `https://architecture.example.com/mcp`:
   * the `resource` of the protected resource metadata.
   */
  resource: string
  /**
   * Expected `aud` claim of the access tokens.
   * @default the resource
   */
  audience?: string | undefined
  /**
   * OAuth clients whose tokens are accepted (`client_id`, `cid` or `azp` claim).
   * @default any client of the issuer
   */
  clientIds?: ReadonlyArray<string> | undefined
  /**
   * Scopes advertised in the protected resource metadata, for the clients to request.
   */
  scopes?: ReadonlyArray<string> | undefined
  /**
   * Used to fetch the issuer metadata and keys.
   * @default globalThis.fetch
   */
  fetch?: typeof fetch | undefined
}

const ALGORITHMS = ['RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'ES512', 'EdDSA'] as const

// A token signed with an unknown key triggers a refetch of the keys (rotation), at most this often,
// so that forged kids cannot hammer the issuer.
const KEYS_REFRESH_INTERVAL_MS = 60_000

export function protectedResourceMetadataPath(resource: string): string {
  const path = new URL(resource).pathname.replace(/\/$/, '')
  return `/.well-known/oauth-protected-resource${path}`
}

/**
 * Auth options from the CLI flags (`--auth-*`, lists comma-separated), none without an issuer.
 */
export function httpAuthFromArgs(args: {
  issuer?: string | undefined
  resource?: string | undefined
  audience?: string | undefined
  clientIds?: string | undefined
  scopes?: string | undefined
}): HttpAuthOptions | undefined {
  if (!args.issuer) {
    if (args.resource || args.audience || args.clientIds || args.scopes) {
      throw new Error('--auth-* options require --auth-issuer')
    }
    return undefined
  }
  if (!args.resource) {
    throw new Error('--auth-issuer requires --auth-resource, the public URL of the MCP endpoint')
  }
  const list = (value: string | undefined) => value?.split(',').map(v => v.trim()).filter(Boolean)
  return {
    issuer: args.issuer,
    resource: args.resource,
    audience: args.audience,
    clientIds: list(args.clientIds),
    scopes: list(args.scopes),
  }
}

export function protectedResourceMetadata(options: HttpAuthOptions) {
  return {
    resource: options.resource,
    authorization_servers: [options.issuer],
    bearer_methods_supported: ['header'],
    ...(options.scopes && { scopes_supported: [...options.scopes] }),
  }
}

/**
 * Rejects a request without a valid access token of the issuer with 401, and a `WWW-Authenticate`
 * challenge pointing to the protected resource metadata, from which MCP clients start the OAuth flow.
 */
export function bearerAuth(options: HttpAuthOptions): MiddlewareHandler {
  const keysFor = createKeyStore(options.issuer, options.fetch ?? globalThis.fetch)
  const metadataUrl = new URL(protectedResourceMetadataPath(options.resource), options.resource).href
  const verification = { iss: options.issuer, aud: options.audience ?? options.resource }

  return async (c, next) => {
    const token = /^Bearer\s+(\S+)$/i.exec(c.req.header('authorization') ?? '')?.[1]
    if (!token) {
      return unauthorized(c, `Bearer resource_metadata="${metadataUrl}"`)
    }
    const invalid = (reason: string) => {
      logger.debug(`${c.req.method} ${c.req.url} rejected, invalid token: ${reason}`)
      return unauthorized(c, `Bearer resource_metadata="${metadataUrl}", error="invalid_token"`)
    }
    let kid: string | undefined
    try {
      kid = decode(token).header.kid
    } catch {
      return invalid('malformed')
    }
    // Outside the try: an unreachable issuer is a server error, not a reason for the client to log in again.
    const keys = await keysFor(kid)
    let payload: JwtPayload
    try {
      payload = await verifyWithJwks(token, { keys, allowedAlgorithms: ALGORITHMS, verification })
    } catch (e) {
      return invalid(e instanceof Error ? e.message : String(e))
    }
    const clientId = [payload['client_id'], payload['cid'], payload['azp']].find(v => typeof v === 'string')
    if (options.clientIds && (clientId === undefined || !options.clientIds.includes(clientId))) {
      return invalid(`client not allowed: ${clientId}`)
    }
    return next()
  }
}

function unauthorized(c: Context, challenge: string) {
  c.header('WWW-Authenticate', challenge)
  return c.json(
    {
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized.',
      },
      id: null,
    },
    { status: 401 },
  )
}

function createKeyStore(issuer: string, fetchFn: typeof fetch) {
  let keys: Jwk[] = []
  let fetchedAt = Number.NEGATIVE_INFINITY
  let pending: Promise<void> | undefined

  async function load(): Promise<void> {
    const jwksUri = await discoverJwksUri(issuer, fetchFn)
    const res = await fetchFn(jwksUri)
    const body: unknown = res.ok ? await res.json() : undefined
    if (!isObject(body) || !Array.isArray(body['keys'])) {
      throw new Error(`failed to fetch the keys of ${issuer} from ${jwksUri} (${res.status})`)
    }
    keys = body['keys'].filter(isJwk)
    fetchedAt = Date.now()
  }

  return async (kid: string | undefined): Promise<Jwk[]> => {
    if (keys.some(key => key.kid === kid) || Date.now() - fetchedAt < KEYS_REFRESH_INTERVAL_MS) {
      return keys
    }
    pending ??= load().finally(() => {
      pending = undefined
    })
    await pending
    return keys
  }
}

// OpenID Connect discovery first, then RFC 8414: authorization servers serve at least one of them.
async function discoverJwksUri(issuer: string, fetchFn: typeof fetch): Promise<string> {
  const base = issuer.replace(/\/$/, '')
  const issuerUrl = new URL(base)
  const candidates = [
    `${base}/.well-known/openid-configuration`,
    `${issuerUrl.origin}/.well-known/oauth-authorization-server${issuerUrl.pathname.replace(/^\/$/, '')}`,
  ]
  for (const url of candidates) {
    const res = await fetchFn(url)
    const body: unknown = res.ok ? await res.json() : undefined
    if (isObject(body) && typeof body['jwks_uri'] === 'string') {
      return body['jwks_uri']
    }
  }
  throw new Error(`no jwks_uri in the metadata of ${issuer}`)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isJwk(value: unknown): value is Jwk {
  return isObject(value) && typeof value['kty'] === 'string'
}
