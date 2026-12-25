import { PassThrough } from 'node:stream'
import { expect, it } from 'vitest'
import { CancellationTokenSource, createMessageConnection } from 'vscode-jsonrpc/node'
import { LSPErrorCodes } from 'vscode-languageserver-protocol'
import { createConnection, StreamMessageReader, StreamMessageWriter } from 'vscode-languageserver/node'
import { createLanguageServices } from './module'
import { FetchProjects } from './protocol'

it('accepts and cancels requests before workspace startup and serves the pending request once ready', async () => {
  const input = new PassThrough()
  const output = new PassThrough()
  const connection = createConnection(new StreamMessageReader(input), new StreamMessageWriter(output))
  const client = createMessageConnection(new StreamMessageReader(output), new StreamMessageWriter(input))
  const { shared, likec4 } = createLanguageServices({ connection })
  const source = new CancellationTokenSource()
  connection.listen()
  client.listen()
  try {
    const pending = client.sendRequest(FetchProjects.req)
    const cancelled = client.sendRequest(FetchProjects.req, source.token)
    source.cancel()
    await expect(cancelled).rejects.toMatchObject({ code: LSPErrorCodes.RequestCancelled })
    expect(shared.workspace.WorkspaceManager.isReady).toBe(false)
    await shared.workspace.ConfigurationProvider.initialized({})
    await shared.workspace.WorkspaceManager.initializeWorkspace([{ name: 'ws', uri: 'file:///ws' }])
    await expect(pending).resolves.toHaveProperty('projects')
    await expect(client.sendRequest(FetchProjects.req)).resolves.toHaveProperty('projects')
  } finally {
    source.dispose()
    likec4.Rpc.dispose()
    client.dispose()
    connection.dispose()
  }
})
