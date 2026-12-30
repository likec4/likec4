import type { HttpBindings, ServerType } from '@hono/node-server'
import type { LikeC4LanguageServices } from '@likec4/language-server'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { AsyncDisposable } from 'langium'
import type { LikeC4MCPServer } from './StdioLikeC4MCPServer'
import { MemoryEventStore, StreamableHTTPTransport } from '@hono/mcp'
import { serve } from '@hono/node-server'
import { loggable } from '@likec4/log'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { setMcpServerCtx } from '../ctx'
import { logger } from '../utils'
import { type HttpAuthOptions, bearerAuth, protectedResourceMetadata, protectedResourceMetadataPath } from './auth'
import { type CreateMCPServerOptions, createMCPServer } from './createMCPServer'

type Bindings = HttpBindings & {
  /* ... */
}

export interface StreamableLikeC4MCPServerOptions extends CreateMCPServerOptions {
  /**
   * Origins allowed to call the server from a browser.
   * A request with another `Origin` header is rejected with 403; a request without one (non-browser client) passes.
   * An empty list rejects every browser origin.
   * @default any origin
   */
  allowedOrigins?: ReadonlyArray<string> | undefined
  /**
   * Require an OAuth access token of the issuer on `/mcp`, and serve the protected resource metadata
   * MCP clients discover it from.
   * @default no authentication
   */
  auth?: HttpAuthOptions | undefined
  /**
   * Close an HTTP session after this many idle milliseconds.
   * A client that disconnects without DELETE can reconnect during this period.
   * @default 30 minutes
   */
  sessionIdleMs?: number | undefined
}

const appCleanups = new WeakMap<Hono<{ Bindings: Bindings }>, () => Promise<void>>()

async function closeHonoApp(app: Hono<{ Bindings: Bindings }>) {
  await appCleanups.get(app)?.()
  appCleanups.delete(app)
}

export function createHonoApp(factory: () => McpServer, options: StreamableLikeC4MCPServerOptions = {}) {
  const app = new Hono<{ Bindings: Bindings }>()
  const { allowedOrigins, auth } = options
  const sessionIdleMs = options.sessionIdleMs ?? 30 * 60 * 1000

  if (allowedOrigins) {
    // CORS only hides the response from the page: rejecting the Origin stops the request itself,
    // as the MCP spec requires against DNS rebinding.
    app.use('*', async (c, next) => {
      const origin = c.req.header('origin')
      if (origin !== undefined && !allowedOrigins.includes(origin)) {
        logger.debug(`${c.req.method} ${c.req.url} rejected, origin not allowed: ${origin}`)
        return c.json(
          {
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Origin not allowed.',
            },
            id: null,
          },
          { status: 403 },
        )
      }
      return next()
    })
  }

  app.use(
    '*',
    cors({
      origin: allowedOrigins ? [...allowedOrigins] : '*',
      allowHeaders: ['Content-Type', 'Authorization', 'mcp-session-id', 'Last-Event-ID', 'mcp-protocol-version'],
      exposeHeaders: ['mcp-session-id', 'mcp-protocol-version', 'WWW-Authenticate'],
    }),
  )

  // Health check endpoint
  app.get('/health', c => c.json({ status: 'ok' }))

  if (auth) {
    const metadata = protectedResourceMetadata(auth)
    // Clients look up the path-suffixed document first (RFC 9728), older ones only the root one.
    for (
      const path of new Set([protectedResourceMetadataPath(auth.resource), '/.well-known/oauth-protected-resource'])
    ) {
      app.get(path, c => c.json(metadata))
    }
    app.use('/mcp', bearerAuth(auth))
  }

  // MCP endpoint
  // @hono/mcp 0.4 reuses a transport only when it issues a session id.
  // Each session keeps its own server so initialize capabilities and pending sampling requests stay together.
  type HttpSession = {
    server: McpServer
    transport: StreamableHTTPTransport
    lastActive: number
    active: number
  }
  const sessions = new Map<string, HttpSession>()

  const closeSession = async (sessionId: string) => {
    const session = sessions.get(sessionId)
    if (!session) {
      return
    }
    sessions.delete(sessionId)
    await session.transport.close()
    await session.server.close()
  }

  const releaseSession = (session: HttpSession) => {
    session.active = Math.max(0, session.active - 1)
    session.lastActive = Date.now()
  }

  // handleRequest returns when the response starts. An SSE body can stay open after that.
  const trackResponse = (session: HttpSession, response: Response | undefined, signal: AbortSignal) => {
    if (!response?.body) {
      releaseSession(session)
      return response
    }
    const source = response.body.getReader()
    let released = false
    const release = () => {
      if (!released) {
        released = true
        signal.removeEventListener('abort', onAbort)
        releaseSession(session)
      }
    }
    const onAbort = () => {
      release()
      void source.cancel()
    }
    if (signal.aborted) {
      onAbort()
    } else {
      signal.addEventListener('abort', onAbort, { once: true })
    }
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await source.read()
          if (done) {
            controller.close()
            release()
            return
          }
          controller.enqueue(value)
        } catch (error) {
          release()
          controller.error(error)
        }
      },
      async cancel(reason) {
        release()
        await source.cancel(reason)
      },
    })
    return new Response(body, response)
  }

  const sweep = setInterval(() => {
    const now = Date.now()
    for (const [sessionId, session] of sessions) {
      if (session.active === 0 && now - session.lastActive >= sessionIdleMs) {
        void closeSession(sessionId)
      }
    }
  }, Math.min(60_000, Math.max(10, Math.floor(sessionIdleMs / 2))))
  sweep.unref()

  app.all('/mcp', async c => {
    const sessionId = c.req.header('mcp-session-id')
    if (sessionId) {
      const session = sessions.get(sessionId)
      if (!session) {
        return c.json({
          jsonrpc: '2.0',
          error: {
            code: -32001,
            message: 'Session not found',
          },
          id: null,
        }, 404)
      }
      session.active += 1
      session.lastActive = Date.now()
      setMcpServerCtx(session.server)
      try {
        return trackResponse(session, await session.transport.handleRequest(c), c.req.raw.signal)
      } catch (error) {
        releaseSession(session)
        throw error
      }
    }

    const mcpServer = factory()
    setMcpServerCtx(mcpServer)
    const transport = new StreamableHTTPTransport({
      eventStore: new MemoryEventStore({}),
      sessionIdGenerator: () => crypto.randomUUID(),
      onsessionclosed: closedId => {
        sessions.delete(closedId)
      },
    })
    await mcpServer.connect(transport)
    const response = await transport.handleRequest(c)
    if (transport.sessionId) {
      const session = {
        server: mcpServer,
        transport,
        lastActive: Date.now(),
        active: 1,
      }
      sessions.set(transport.sessionId, session)
      return trackResponse(session, response, c.req.raw.signal)
    }
    await mcpServer.close()
    return response
  })

  appCleanups.set(app, async () => {
    clearInterval(sweep)
    await Promise.all([...sessions.keys()].map(sessionId => closeSession(sessionId)))
  })

  app.notFound((c) => {
    logger.debug(`${c.req.method} ${c.req.url} not found`)
    return c.json(
      {
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Method not found.',
        },
        id: null,
      },
      { status: 404 },
    )
  })

  app.onError((e, c) => {
    logger.error(loggable(e))
    return c.json(
      {
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      },
      { status: 500 },
    )
  })
  return app
}

async function startServer(params: {
  factory: () => McpServer
  port: number
  options: StreamableLikeC4MCPServerOptions
}): Promise<{ server: ServerType; closeApp: () => Promise<void> }> {
  const { factory, port, options } = params
  const app = createHonoApp(factory, options)
  return new Promise((resolve, reject) => {
    const onError = (error: Error) => {
      void closeHonoApp(app)
      reject(error)
    }
    const server = serve({
      fetch: app.fetch,
      hostname: '0.0.0.0',
      port,
    })
      .prependOnceListener('error', onError)
      .prependOnceListener('listening', () => {
        server.removeListener('error', onError)
        resolve({
          server: server.unref(),
          closeApp: () => closeHonoApp(app),
        })
      })
  })
}

export class StreamableLikeC4MCPServer implements LikeC4MCPServer, AsyncDisposable {
  // Store transports by session ID to send notifications
  private server: ServerType | undefined = undefined
  private closeApp: (() => Promise<void>) | undefined = undefined

  constructor(
    private services: LikeC4LanguageServices,
    private _port: number = 33335,
    private options: StreamableLikeC4MCPServerOptions = {},
  ) {
  }

  get mcp(): McpServer {
    throw new Error('StreamableLikeC4MCPServer has access to McpServer only during the request')
  }

  get isStarted() {
    return this.server?.listening === true
  }

  get port() {
    return this._port
  }

  async dispose() {
    await this.stop()
  }

  async start(port = this._port): Promise<void> {
    if (this.server) {
      if (this.port === port) {
        return
      }
      await this.stop()
    }
    logger.info('Starting MCP server on port {port}', { port })
    this._port = port
    const started = await startServer({
      factory: () => createMCPServer(this.services, this.options),
      port,
      options: this.options,
    })
    this.server = started.server
    this.closeApp = started.closeApp
    logger.info('MCP server ready at http://0.0.0.0:{port}/mcp', { port })
  }

  stop(): Promise<void> {
    const server = this.server
    if (!server) {
      logger.info('MCP server is not running, nothing to stop')
      return Promise.resolve()
    }
    logger.info('Stopping MCP server')
    this.server = undefined
    const closeApp = this.closeApp
    this.closeApp = undefined
    setMcpServerCtx(undefined)
    return new Promise((resolve) => {
      server.close((err) => {
        if (err) {
          logger.error('Failed to stop MCP server', { err })
        } else {
          logger.info('MCP server stopped')
        }
        void closeApp?.().finally(resolve)
      })
    })
  }
}
