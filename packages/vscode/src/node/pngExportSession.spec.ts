import type { ExportViewPngResult } from './exportViewPng'
import type { SessionRenderParams } from './pngExportSession'
import type { ResolvedLikec4Cli } from './resolveLikec4Cli'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createPngExportSessionPool,
  isUnknownSessionFlag,
} from './pngExportSession'

class FakeCli extends EventEmitter {
  readonly stdin = new PassThrough()
  readonly stdout = new PassThrough()
  readonly stderr = new PassThrough()
  killed = false

  constructor(mode: 'ok' | 'unknown' | 'crash') {
    super()
    switch (mode) {
      case 'unknown':
        this.stderr.write('Unknown argument: session\n')
        setImmediate(() => {
          this.emit('exit', 1)
        })
        return
      case 'crash':
        this.stderr.write('browser failed to launch\n')
        setImmediate(() => {
          this.emit('exit', 1)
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
        const request = JSON.parse(line) as { id: string; viewId: string }
        this.stdout.write(JSON.stringify({
          type: 'result',
          id: request.id,
          ok: true,
          pngBase64: Buffer.from(`png:${request.viewId}`).toString('base64'),
        }) + '\n')
      }
    })
  }

  kill(): boolean {
    this.killed = true
    this.emit('exit', null)
    return true
  }
}

const cli: ResolvedLikec4Cli = {
  kind: 'node',
  entry: '/likec4/bin/likec4.mjs',
  version: '1.2.3',
  source: 'package',
}

function params(overrides: Partial<SessionRenderParams> = {}): SessionRenderParams {
  return {
    workspacePath: '/work',
    viewId: 'index',
    projectId: 'alpha',
    theme: 'light',
    sessionTimeoutMinutes: 10,
    ...overrides,
  }
}

describe('png export session', () => {
  const spawned: FakeCli[] = []
  const oneShot = vi.fn<(params: { viewId: string }) => Promise<ExportViewPngResult>>(async request => ({
    buffer: Buffer.from(`once:${request.viewId}`),
    pngPath: '/once.png',
    cli: 'one-shot',
  }))
  let mode: 'ok' | 'unknown' | 'crash' = 'ok'
  let pool = createPool()

  function createPool() {
    return createPngExportSessionPool({
      resolveCli: async () => cli,
      oneShot,
      spawnSession: () => {
        const proc = new FakeCli(mode)
        spawned.push(proc)
        return proc
      },
    })
  }

  afterEach(() => {
    pool.dispose()
    spawned.length = 0
    mode = 'ok'
    oneShot.mockClear()
    pool = createPool()
  })

  it('reuses one process for the next export of the same project', async () => {
    const [first, second] = await Promise.all([
      pool.render(params({ viewId: 'index' })),
      pool.render(params({ viewId: 'landscape' })),
    ])

    expect(spawned).toHaveLength(1)
    expect(first.buffer.toString()).toBe('png:index')
    expect(second.buffer.toString()).toBe('png:landscape')
    expect(first.cli).toContain('1.2.3')
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('starts a new process when the project changes and skips the session when the timeout is 0', async () => {
    await pool.render(params())
    await pool.render(params({ projectId: 'beta' }))
    expect(spawned).toHaveLength(2)
    expect(spawned[0]?.killed).toBe(true)

    await pool.render(params({ projectId: 'beta', sessionTimeoutMinutes: 2 }))
    expect(spawned).toHaveLength(3)
    expect(spawned[1]?.killed).toBe(true)

    await pool.render(params({ sessionTimeoutMinutes: 0, viewId: 'saved' }))
    expect(spawned).toHaveLength(3)
    expect(oneShot).toHaveBeenCalledOnce()
    expect(spawned[2]?.killed).toBe(true)
  })

  it('falls back to a one-shot export when the CLI does not know --session', async () => {
    mode = 'unknown'
    const rendered = await pool.render(params({ viewId: 'index' }))
    expect(rendered.buffer.toString()).toBe('once:index')
    expect(spawned).toHaveLength(1)

    await pool.render(params({ viewId: 'again' }))
    expect(spawned).toHaveLength(1)
    expect(oneShot).toHaveBeenCalledTimes(2)
  })

  it('reports a startup failure that is not an unknown flag', async () => {
    mode = 'crash'
    await expect(pool.render(params())).rejects.toThrow('browser failed to launch')
    expect(oneShot).not.toHaveBeenCalled()
  })

  it('detects an unknown --session flag', () => {
    expect(isUnknownSessionFlag('Unknown argument: session\n')).toBe(true)
    expect(isUnknownSessionFlag('Unknown arguments: session, idle-timeout\n')).toBe(true)
    expect(isUnknownSessionFlag('browser failed to launch\n')).toBe(false)
  })
})
