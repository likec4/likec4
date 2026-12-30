import { writeFile } from 'node:fs/promises'
import { PassThrough } from 'node:stream'
import { ExportSessionRequestError, parseExportSessionRequest } from '@likec4/cli-services'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type ExportSessionArgs, runExportSession } from './exportSession'

const startDev = vi.hoisted(() => vi.fn<(config: { hmr?: boolean }) => Promise<unknown>>())
const initLikeC4 = vi.hoisted(() => vi.fn<(options: { watch?: boolean; project?: string }) => Promise<unknown>>())
const captureView = vi.hoisted(() =>
  vi.fn<(page: unknown, task: { path: string }, options: { format?: string; quality?: number }) => Promise<void>>()
)
const warmup = vi.hoisted(() => vi.fn<() => Promise<void>>(async () => {}))
const newPage = vi.hoisted(() => vi.fn<() => Promise<{ emulateMedia: () => Promise<void> }>>(async () => ({
  emulateMedia: async () => {},
})))
const discardPage = vi.hoisted(() => vi.fn<(page: unknown) => void>())
const closeBrowser = vi.hoisted(() => vi.fn<() => Promise<void>>(async () => {}))
const invalidateModule = vi.hoisted(() => vi.fn<(mod: unknown) => void>())
const syncDocumentsFromDisk = vi.hoisted(() => vi.fn<() => Promise<string>>())

vi.mock('../../utils', () => ({ initLikeC4 }))
vi.mock('@likec4/spa/vite', () => ({ startDev }))
vi.mock('../../../vite/app-from-package', () => ({ appFromPackage: () => ({}) }))
vi.mock('../../../vite/printServerUrls', () => ({ resolveServerUrl: () => 'http://127.0.0.1:5173/' }))
vi.mock('./ScreenshotBrowser', () => ({
  ScreenshotBrowser: class {
    warmup = warmup
    newPage = newPage
    discardPage = discardPage
    close = closeBrowser
  },
}))
vi.mock('./takeScreenshot', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./takeScreenshot')>()
  return { ...actual, captureView }
})

const logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
  warnOnce: () => {},
  clearScreen: () => {},
  hasWarned: false,
}

const args: ExportSessionArgs = {
  path: '/workspace',
  project: 'default',
  useDotBin: false,
  timeoutMs: 1000,
  maxAttempts: 1,
  chromiumSandbox: false,
  idleTimeoutMs: 60_000,
}

describe('export png session', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  function installRuntime() {
    const order: string[] = []
    let revision = 'rev-1'
    syncDocumentsFromDisk.mockImplementation(async () => {
      order.push('sync')
      return revision
    })
    invalidateModule.mockImplementation(() => {
      order.push('invalidate')
    })
    captureView.mockImplementation(async (_page: unknown, task: { path: string }) => {
      order.push('capture')
      await writeFile(task.path, 'png-bytes')
    })
    initLikeC4.mockResolvedValue({
      syncDocumentsFromDisk,
      ensureProjectId: () => 'default',
      layoutedModel: async () => ({
        findView: (id: string) => {
          switch (id) {
            case 'index':
              return { $layouted: { id, hasLayoutDrift: false } }
            case 'login-flow':
              return { $layouted: { id, _type: 'dynamic', variant: 'sequence', hasLayoutDrift: false } }
            default:
              return null
          }
        },
      }),
      dispose: async () => {},
    })
    startDev.mockResolvedValue({
      close: async () => {},
      environments: {
        client: {
          moduleGraph: {
            idToModuleMap: new Map([['model', { id: '\0likec4:model/default' }]]),
            invalidateModule,
          },
        },
      },
    })
    return {
      order,
      setRevision(next: string) {
        revision = next
      },
    }
  }

  async function capture(requests: string[], idleTimeoutMs = args.idleTimeoutMs) {
    const input = new PassThrough()
    const output = new PassThrough()
    const chunks: Buffer[] = []
    output.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
    })
    const done = runExportSession({ ...args, idleTimeoutMs }, logger, { input, output })
    for (const request of requests) {
      input.write(request + '\n')
    }
    input.end()
    await done
    return Buffer.concat(chunks).toString('utf8')
  }

  it('starts the dev server and the browser once for two captures', async () => {
    const runtime = installRuntime()
    const request = JSON.stringify({ id: '1', viewId: 'index', theme: 'light' })

    const output = await capture([request, JSON.stringify({ id: '2', viewId: 'index', theme: 'dark' })])

    expect(initLikeC4).toHaveBeenCalledOnce()
    expect(initLikeC4).toHaveBeenCalledWith(expect.objectContaining({ watch: true, project: 'default' }))
    expect(startDev).toHaveBeenCalledOnce()
    expect(startDev.mock.calls[0]?.[0]).toMatchObject({ hmr: true })
    expect(warmup).toHaveBeenCalledOnce()
    expect(newPage).toHaveBeenCalledTimes(2)
    expect(runtime.order).toEqual([
      'sync',
      'invalidate',
      'capture',
      'sync',
      'capture',
    ])
    const lines = output.trim().split('\n').map(line => JSON.parse(line) as { type: string; ok?: boolean })
    expect(lines[0]).toEqual({ type: 'ready' })
    expect(lines[1]).toMatchObject({ type: 'result', id: '1', ok: true })
    expect(lines[2]).toMatchObject({ type: 'result', id: '2', ok: true })
  })

  it('captures PNG and JPEG in the same session', async () => {
    installRuntime()

    const output = await capture([
      JSON.stringify({ id: '1', viewId: 'index', format: 'png' }),
      JSON.stringify({ id: '2', viewId: 'index', format: 'jpeg', quality: 90 }),
    ])

    expect(startDev).toHaveBeenCalledOnce()
    expect(captureView).toHaveBeenCalledTimes(2)
    expect(captureView.mock.calls[0]?.[1].path.endsWith('.png')).toBe(true)
    expect(captureView.mock.calls[0]?.[2]).toMatchObject({ format: 'png' })
    expect(captureView.mock.calls[1]?.[1].path.endsWith('.jpg')).toBe(true)
    expect(captureView.mock.calls[1]?.[2]).toMatchObject({ format: 'jpeg', quality: 90 })
    const lines = output.trim().split('\n').map(line => JSON.parse(line) as { type: string; imageBase64?: string })
    expect(lines[1]?.imageBase64).toBe(Buffer.from('png-bytes').toString('base64'))
    expect(lines[2]?.imageBase64).toBe(Buffer.from('png-bytes').toString('base64'))
  })

  it('refreshes the model module when saved sources change before the next capture', async () => {
    const runtime = installRuntime()

    const input = new PassThrough()
    const output = new PassThrough()
    const done = runExportSession(args, logger, { input, output })
    input.write(JSON.stringify({ id: '1', viewId: 'index' }) + '\n')
    await vi.waitFor(() => {
      expect(runtime.order).toEqual(['sync', 'invalidate', 'capture'])
    })
    runtime.setRevision('rev-2')
    input.write(JSON.stringify({ id: '2', viewId: 'index' }) + '\n')
    await vi.waitFor(() => {
      expect(runtime.order).toEqual([
        'sync',
        'invalidate',
        'capture',
        'sync',
        'invalidate',
        'capture',
      ])
    })
    input.end()
    await done
  })

  it('captures a dynamic view in its own variant unless the request sets one', async () => {
    installRuntime()

    await capture([
      JSON.stringify({ id: '1', viewId: 'login-flow' }),
      JSON.stringify({ id: '2', viewId: 'login-flow', sequence: false }),
    ])

    const tasks = captureView.mock.calls.map(([_page, task]) => task)
    expect(tasks).toEqual([
      expect.objectContaining({ dynamicVariant: 'sequence', url: expect.stringContaining('dynamic=sequence') }),
      expect.objectContaining({ dynamicVariant: 'diagram', url: expect.stringContaining('dynamic=diagram') }),
    ])
  })

  it('keeps the request id when a later field is invalid', () => {
    let thrown: unknown
    try {
      parseExportSessionRequest(JSON.stringify({ id: '42', viewId: 'index', theme: 'blue' }))
    } catch (error) {
      thrown = error
    }
    expect(thrown).toBeInstanceOf(ExportSessionRequestError)
    if (!(thrown instanceof ExportSessionRequestError)) {
      return
    }
    expect(thrown.id).toBe('42')
    expect(parseExportSessionRequest(JSON.stringify({ id: '1', viewId: 'index' })).notation).toBe(false)
    expect(parseExportSessionRequest(JSON.stringify({ id: '1', viewId: 'index' })).format).toBe('png')
    expect(parseExportSessionRequest(JSON.stringify({
      id: '1',
      viewId: 'index',
      format: 'jpeg',
      quality: 90,
    }))).toMatchObject({ format: 'jpeg', quality: 90 })
    expect(() => parseExportSessionRequest(JSON.stringify({
      id: '8',
      viewId: 'index',
      format: 'gif',
    }))).toThrow(/format/)
    expect(() => parseExportSessionRequest(JSON.stringify({
      id: '9',
      viewId: 'index',
      quality: 0,
    }))).toThrow(/quality/)
    expect(() => parseExportSessionRequest(JSON.stringify({
      id: '7',
      viewId: 'index',
      notation: 'true',
    }))).toThrow(/notation/)
    expect(() => parseExportSessionRequest(JSON.stringify({
      id: '6',
      viewId: 'index',
      sequence: 'true',
    }))).toThrow(/sequence/)
  })

  it('exits when stdin closes and when it is idle', async () => {
    installRuntime()
    const input = new PassThrough()
    const output = new PassThrough()
    await runExportSession({ ...args, idleTimeoutMs: 30 }, logger, { input, output })
    expect(startDev).toHaveBeenCalledOnce()
    expect(closeBrowser).toHaveBeenCalledOnce()
  })

  it('closes the session when stdout fails after a successful write', async () => {
    installRuntime()
    const input = new PassThrough()
    const output = new PassThrough()
    const ready = new Promise<void>((resolve) => {
      output.once('data', () => resolve())
    })
    const done = runExportSession(args, logger, { input, output })
    await ready
    output.destroy(new Error('broken pipe'))
    await done
    expect(closeBrowser).toHaveBeenCalledOnce()
    expect(input.listenerCount('data')).toBe(0)
  })

  it('releases stdin when the ready write fails under backpressure', async () => {
    installRuntime()
    const input = new PassThrough()
    const output = new PassThrough({ highWaterMark: 1 })
    const done = runExportSession(args, logger, { input, output })
    await vi.waitFor(() => {
      expect(output.writableLength).toBeGreaterThan(0)
    })
    output.destroy(new Error('broken pipe'))
    await expect(done).rejects.toThrow('broken pipe')
    expect(closeBrowser).toHaveBeenCalledOnce()
    expect(input.listenerCount('data')).toBe(0)
  })
})
