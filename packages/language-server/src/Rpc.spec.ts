import type { LikeC4Services } from './module'
import { PassThrough } from 'node:stream'
import { Deferred } from 'langium'
import { describe, expect, it, vi } from 'vitest'
import { createMessageConnection } from 'vscode-jsonrpc/node'
import {
  CancellationToken,
  CancellationTokenSource,
  Disposable,
  LSPErrorCodes,
  ResponseError,
} from 'vscode-languageserver-protocol'
import { createConnection, StreamMessageReader, StreamMessageWriter } from 'vscode-languageserver/node'
import { FetchProjects } from './protocol'
import { Rpc } from './Rpc'

function createHarness() {
  const readyDeferred = new Deferred<void>()
  let isReady = false
  const readyPromise = readyDeferred.promise.then(() => {
    isReady = true
  })

  const handlers = new Map<string, (...args: any[]) => any>()
  const onModelParsed = vi.fn<() => Disposable>(() => Disposable.create(() => {}))
  const onProjectsUpdate = vi.fn<() => Disposable>(() => Disposable.create(() => {}))

  const connection = {
    onRequest: vi.fn<(type: { method: string }, handler: (...args: any[]) => any) => Disposable>(
      (type, handler) => {
        handlers.set(type.method, handler)
        return Disposable.create(() => {
          handlers.delete(type.method)
        })
      },
    ),
    sendNotification: vi.fn<() => Promise<void>>(async () => {}),
    sendDiagnostics: vi.fn<() => Promise<void>>(async () => {}),
  }

  const services = {
    shared: {
      lsp: {
        Connection: connection,
      },
      workspace: {
        WorkspaceManager: {
          get isReady() {
            return isReady
          },
          get ready() {
            return readyPromise
          },
          relativePath: () => '.',
        },
        LangiumDocuments: {
          groupedByProject: () => ({
            default: [{ uri: { toString: () => 'file:///ws/model.c4' } }],
          }),
          userDocuments: {
            map: () => ({ filter: () => ({ toArray: () => [] }) }),
          },
        },
        ProjectsManager: {
          onProjectsUpdate,
          getProject: () => ({
            folderUri: { toString: () => 'file:///ws' },
            config: { name: 'default', title: 'Default' },
          }),
          all: ['default'],
        },
      },
    },
    likec4: {
      ModelBuilder: {
        onModelParsed,
      },
    },
  } as unknown as LikeC4Services

  const rpc = new Rpc(services)
  rpc.init()

  return {
    rpc,
    handlers,
    onModelParsed,
    onProjectsUpdate,
    resolveReady: () => readyDeferred.resolve(),
  }
}

describe('Rpc startup readiness', () => {
  it('registers request handlers immediately and awaits WorkspaceManager.ready', async () => {
    const { handlers, resolveReady } = createHarness()
    const fetchProjects = handlers.get(FetchProjects.req.method)
    expect(fetchProjects).toBeTypeOf('function')

    let settled = false
    const pending = Promise.resolve(fetchProjects!(CancellationToken.None)).then(res => {
      settled = true
      return res
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    resolveReady()
    const res = await pending
    expect(settled).toBe(true)
    expect(res).toEqual({
      projects: {
        default: {
          folder: 'file:///ws',
          path: '.',
          config: { name: 'default', title: 'Default' },
          docs: ['file:///ws/model.c4'],
        },
      },
    })
  })

  it('rejects with RequestCancelled ResponseError when cancelled while waiting for WorkspaceManager.ready', async () => {
    const { handlers, resolveReady } = createHarness()
    const fetchProjects = handlers.get(FetchProjects.req.method)!
    const cts = new CancellationTokenSource()

    const pending = fetchProjects(cts.token)
    cts.cancel()

    await expect(pending).rejects.toSatisfy(
      (err: unknown) => err instanceof ResponseError && err.code === LSPErrorCodes.RequestCancelled,
    )
    resolveReady()
  })

  it('encodes pre-ready cancellation as JSON-RPC -32800 RequestCancelled and serves subsequent requests', async () => {
    const clientToServer = new PassThrough()
    const serverToClient = new PassThrough()
    const serverConn = createConnection(
      new StreamMessageReader(clientToServer),
      new StreamMessageWriter(serverToClient),
    )
    const clientConn = createMessageConnection(
      new StreamMessageReader(serverToClient),
      new StreamMessageWriter(clientToServer),
    )

    const readyDeferred = new Deferred<void>()
    let isReady = false
    const readyPromise = readyDeferred.promise.then(() => {
      isReady = true
    })

    const services = {
      shared: {
        lsp: {
          Connection: serverConn,
        },
        workspace: {
          WorkspaceManager: {
            get isReady() {
              return isReady
            },
            get ready() {
              return readyPromise
            },
            relativePath: () => '.',
          },
          LangiumDocuments: {
            groupedByProject: () => ({
              default: [{ uri: { toString: () => 'file:///ws/model.c4' } }],
            }),
            userDocuments: {
              map: () => ({ filter: () => ({ toArray: () => [] }) }),
            },
          },
          ProjectsManager: {
            onProjectsUpdate: () => Disposable.create(() => {}),
            getProject: () => ({
              folderUri: { toString: () => 'file:///ws' },
              config: { name: 'default', title: 'Default' },
            }),
            all: ['default'],
          },
        },
      },
      likec4: {
        ModelBuilder: {
          onModelParsed: () => Disposable.create(() => {}),
        },
      },
    } as unknown as LikeC4Services

    const rpc = new Rpc(services)
    rpc.init()
    serverConn.listen()
    clientConn.listen()

    try {
      const cts = new CancellationTokenSource()
      const cancelledReq = clientConn.sendRequest(FetchProjects.req, cts.token)
      // Give client time to flush request frame before transmitting $/cancelRequest
      await new Promise((resolve) => setTimeout(resolve, 10))
      cts.cancel()

      let caught: unknown
      try {
        await cancelledReq
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ResponseError)
      expect((caught as ResponseError<unknown>).code).toBe(LSPErrorCodes.RequestCancelled)
      expect((caught as ResponseError<unknown>).code).toBe(-32800)

      readyDeferred.resolve()
      const nextRes = await clientConn.sendRequest(FetchProjects.req)
      expect(nextRes).toEqual({
        projects: {
          default: {
            folder: 'file:///ws',
            path: '.',
            config: { name: 'default', title: 'Default' },
            docs: ['file:///ws/model.c4'],
          },
        },
      })
    } finally {
      rpc.dispose()
      clientConn.dispose()
      serverConn.dispose()
      clientToServer.destroy()
      serverToClient.destroy()
    }
  })

  it('attaches model/project notification listeners only after ready and skips if disposed first', async () => {
    const harness1 = createHarness()
    expect(harness1.onModelParsed).not.toHaveBeenCalled()
    expect(harness1.onProjectsUpdate).not.toHaveBeenCalled()

    harness1.resolveReady()
    await Promise.resolve()
    await Promise.resolve()
    expect(harness1.onModelParsed).toHaveBeenCalledTimes(1)
    expect(harness1.onProjectsUpdate).toHaveBeenCalledTimes(1)

    const harness2 = createHarness()
    harness2.rpc.dispose()
    harness2.resolveReady()
    await Promise.resolve()
    await Promise.resolve()
    expect(harness2.onModelParsed).not.toHaveBeenCalled()
    expect(harness2.onProjectsUpdate).not.toHaveBeenCalled()
  })
})
