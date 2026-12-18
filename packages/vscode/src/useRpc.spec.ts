import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useLanguageClient } from './useLanguageClient'
import { useRpc } from './useRpc'

const client = vi.hoisted(() => ({
  start: vi.fn<() => Promise<void>>(),
  isRunning: () => false,
  outputChannel: { clear: vi.fn<() => void>() },
  sendRequest: vi.fn<() => Promise<{ projects: object }>>().mockResolvedValue({ projects: {} }),
}))

vi.mock('#useLanguageClient', () => ({ default: () => client }))
vi.mock('#useDocumentSelector', () => ({ default: () => [] }))
vi.mock('./config', () => ({ config: {} }))
vi.mock('./const', () => ({ isDev: false }))
vi.mock('./useExtensionLogger', () => ({
  useExtensionLogger: () => ({ logger: { info: vi.fn<() => void>(), error: vi.fn<() => void>() } }),
}))
vi.mock('./useIsActivated', () => ({ useIsActivated: () => ({ value: false }) }))
vi.mock('vscode-languageclient', () => ({ State: {} }))
vi.mock('@reactive-vscode/vueuse', () => ({ watchDebounced: vi.fn<() => void>() }))
vi.mock('reactive-vscode', () => ({
  defineService: <T>(create: () => T) => {
    let service: T
    return () => service ??= create()
  },
  watch: vi.fn<() => void>(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

it('waits for startup before sending requests without a fixed delay', async () => {
  const pending = Promise.withResolvers<void>()
  client.start.mockReturnValueOnce(pending.promise)
  void useLanguageClient().startLanguageServer()
  const projects = useRpc().fetchProjects()
  await vi.advanceTimersByTimeAsync(0)
  expect(client.sendRequest).not.toHaveBeenCalled()
  pending.resolve()
  await vi.advanceTimersByTimeAsync(0)
  expect(client.sendRequest).toHaveBeenCalledOnce()
  await expect(projects).resolves.toEqual({})
  expect(client.start).toHaveBeenCalledOnce()
})

it('rejects queued requests on startup failure and uses the result of an explicit restart', async () => {
  const failure = new Error('node not found')
  client.start.mockRejectedValueOnce(failure)
  void useLanguageClient().startLanguageServer()
  const rpc = useRpc()
  const results = await Promise.allSettled([rpc.fetchProjects(), rpc.fetchProjects()])
  for (const result of results) {
    expect(result).toMatchObject({
      status: 'rejected',
      reason: { message: expect.stringContaining('language server failed to start'), cause: failure },
    })
  }
  expect(client.start).toHaveBeenCalledOnce()
  expect(client.sendRequest).not.toHaveBeenCalled()
  client.start.mockResolvedValueOnce()
  await useLanguageClient().restartLanguageServer()
  await expect(rpc.fetchProjects()).resolves.toEqual({})
})
