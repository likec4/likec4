import type { ImageExportIdentity, ImageExportResult, LikeC4Command } from './session'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createImageExportSession, isUnknownSessionFlag } from './session'

class FakeCli extends EventEmitter {
  readonly stdin = new PassThrough()
  readonly stdout = new PassThrough()
  readonly stderr = new PassThrough()
  readonly requests: Array<Record<string, unknown>> = []
  killed = false
  closed = false

  constructor(mode: 'ok' | 'unknown' | 'crash' | 'error' | 'hold') {
    super()
    switch (mode) {
      case 'hold':
        return
      case 'unknown':
        this.stderr.write('Unknown argument: session\n')
        setImmediate(() => {
          this.finish(1)
        })
        return
      case 'crash':
        this.stderr.write('browser failed to launch\n')
        setImmediate(() => {
          this.finish(1)
        })
        return
      case 'error':
        setImmediate(() => {
          this.emit('error', new Error('spawn ENOENT'))
        })
        return
      case 'ok':
        queueMicrotask(() => {
          this.stdout.write(JSON.stringify({ type: 'ready' }) + '\n')
        })
        break
    }
    let pending = ''
    this.stdin.on('data', (chunk: Buffer | string) => {
      pending += typeof chunk === 'string' ? chunk : chunk.toString('utf8')
      let newline = pending.indexOf('\n')
      while (newline >= 0) {
        const line = pending.slice(0, newline)
        pending = pending.slice(newline + 1)
        newline = pending.indexOf('\n')
        const request = JSON.parse(line) as { id: string; viewId: string; format?: string }
        this.requests.push(request)
        this.stdout.write(
          JSON.stringify({
            type: 'result',
            id: request.id,
            ok: true,
            imageBase64: Buffer.from(`${request.format ?? 'png'}:${request.viewId}`).toString('base64'),
          }) + '\n',
        )
      }
    })
    this.stdin.on('end', () => {
      this.finish(0)
    })
  }

  finish(code: number | null): void {
    if (this.closed) {
      return
    }
    this.closed = true
    this.emit('close', code)
  }

  kill(): boolean {
    this.killed = true
    this.finish(null)
    return true
  }
}

const command: LikeC4Command = {
  kind: 'node',
  node: 'node',
  entry: '/likec4/bin/likec4.mjs',
  cwd: '/work',
  version: '1.2.3',
  source: 'package',
}

type Request = ImageExportIdentity & { viewId: string; format?: 'png' | 'jpeg'; quality?: number }

function params(overrides: Partial<Request> = {}): Request {
  return {
    workspacePath: '/work',
    viewId: 'index',
    projectId: 'alpha',
    sessionTimeoutMinutes: 10,
    ...overrides,
  }
}

describe('png export session', () => {
  const spawned: FakeCli[] = []
  const oneShot = vi.fn<(request: Request) => Promise<ImageExportResult>>(async request => ({
    buffer: Buffer.from(`once:${request.viewId}`),
    cli: 'one-shot',
  }))
  let mode: 'ok' | 'unknown' | 'crash' | 'error' | 'hold' = 'ok'
  let commandForRender: LikeC4Command | null = command
  let client = createClient()

  function createClient() {
    return createImageExportSession<Request>({
      resolveCommand: async () => commandForRender,
      commandKey: () => 'node',
      describeCommand: (resolved) => ({
        cli: resolved.kind === 'node' ? `likec4 ${resolved.version}` : 'command',
        cliVersion: resolved.kind === 'node' ? resolved.version : undefined,
      }),
      toCapture: (request) => ({
        viewId: request.viewId,
        theme: 'light',
        format: request.format ?? 'png',
        ...(request.quality !== undefined ? { quality: request.quality } : {}),
        sequence: false,
        notation: false,
        notationPosition: 'bottom-right',
        notationText: 'short',
        description: false,
      }),
      oneShot,
      launch: () => {
        const proc = new FakeCli(mode)
        spawned.push(proc)
        return proc
      },
    })
  }

  afterEach(() => {
    client.dispose()
    spawned.length = 0
    mode = 'ok'
    commandForRender = command
    oneShot.mockClear()
    client = createClient()
  })

  it('reuses one process when a later request asks for JPEG', async () => {
    const png = await client.render(params({ viewId: 'index', format: 'png' }))
    const jpeg = await client.render(params({ viewId: 'index', format: 'jpeg', quality: 90 }))

    expect(spawned).toHaveLength(1)
    expect(png.buffer.toString()).toBe('png:index')
    expect(jpeg.buffer.toString()).toBe('jpeg:index')
    expect(spawned[0]?.requests).toEqual([
      expect.objectContaining({ format: 'png', viewId: 'index' }),
      expect.objectContaining({ format: 'jpeg', viewId: 'index', quality: 90 }),
    ])
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('reuses one process for the next export of the same project', async () => {
    const [first, second] = await Promise.all([
      client.render(params({ viewId: 'index' })),
      client.render(params({ viewId: 'landscape' })),
    ])

    expect(spawned).toHaveLength(1)
    expect(first.buffer.toString()).toBe('png:index')
    expect(second.buffer.toString()).toBe('png:landscape')
    expect(first.cli).toContain('1.2.3')
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('starts a new process when the project or timeout changes, and closes it when the timeout is 0', async () => {
    await client.render(params())
    await client.render(params({ projectId: 'beta' }))
    expect(spawned).toHaveLength(2)
    await vi.waitFor(() => {
      expect(spawned[0]?.closed).toBe(true)
    })

    await client.render(params({ projectId: 'beta', sessionTimeoutMinutes: 2 }))
    expect(spawned).toHaveLength(3)
    await vi.waitFor(() => {
      expect(spawned[1]?.closed).toBe(true)
    })

    await client.render(params({ sessionTimeoutMinutes: 0, viewId: 'saved' }))
    expect(spawned).toHaveLength(3)
    expect(oneShot).toHaveBeenCalledOnce()
    await vi.waitFor(() => {
      expect(spawned[2]?.closed).toBe(true)
    })
  })

  it('falls back to a one-shot export when the CLI does not know --session', async () => {
    mode = 'unknown'
    const rendered = await client.render(params({ viewId: 'index' }))
    expect(rendered.buffer.toString()).toBe('once:index')
    expect(spawned).toHaveLength(1)

    await client.render(params({ viewId: 'again' }))
    expect(spawned).toHaveLength(1)
    expect(oneShot).toHaveBeenCalledTimes(2)
  })

  it('reports a startup failure that is not an unknown flag', async () => {
    mode = 'crash'
    await expect(client.render(params())).rejects.toThrow('browser failed to launch')
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('rejects when the CLI process fails to spawn', async () => {
    mode = 'error'
    await expect(client.render(params())).rejects.toThrow('spawn ENOENT')
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('stops a CLI that has not become ready when the client is disposed', async () => {
    mode = 'hold'
    const pending = client.render(params())
    await vi.waitFor(() => {
      expect(spawned).toHaveLength(1)
    })
    client.dispose()
    await expect(pending).rejects.toThrow(/image export session/)
    expect(spawned[0]?.killed).toBe(true)
  })

  it('closes the warm CLI when the next export cannot use it', async () => {
    await client.render(params())
    commandForRender = null
    await client.render(params({ viewId: 'saved' }))
    expect(oneShot).toHaveBeenCalledOnce()
    await vi.waitFor(() => {
      expect(spawned[0]?.closed).toBe(true)
    })
  })

  it('detects an unknown --session flag', () => {
    expect(isUnknownSessionFlag('Unknown argument: session\n')).toBe(true)
    expect(isUnknownSessionFlag('Unknown arguments: session, idle-timeout\n')).toBe(true)
    expect(isUnknownSessionFlag('browser failed to launch\n')).toBe(false)
  })
})
