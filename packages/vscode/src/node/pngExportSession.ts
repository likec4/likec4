// SPDX-License-Identifier: MIT

import type { PngExportNotation } from '../pngExportNotation'
import type { ExportViewPngParams, ExportViewPngResult } from './exportViewPng'
import type { ResolvedLikec4Cli } from './resolveLikec4Cli'
import { spawn } from 'node:child_process'
import { exportViewPng } from './exportViewPng'
import { describeLikec4Cli, resolveLikec4Cli, resolveNodeBinary } from './resolveLikec4Cli'

/** Same budget as a one-shot `likec4 export png` process. */
const SESSION_REQUEST_TIMEOUT_MS = 180_000

/**
 * The installed CLI does not know `--session` (older than the extension).
 * The caller falls back to a one-shot export.
 */
export class UnsupportedExportSessionError extends Error {
  constructor() {
    super('LikeC4 CLI does not support PNG export sessions')
  }
}

/**
 * yargs rejects `--session` on CLIs that do not have the flag.
 */
export function isUnknownSessionFlag(stderr: string): boolean {
  return /unknown arguments?:[^\n]*\bsession\b/i.test(stderr)
}

export type SessionRenderParams = ExportViewPngParams & {
  /** Minutes to keep the CLI and browser. `0` exports once and exits. */
  sessionTimeoutMinutes: number
}

type SessionProcess = {
  stdin: NodeJS.WritableStream
  stdout: NodeJS.ReadableStream
  stderr: NodeJS.ReadableStream
  kill: (signal?: NodeJS.Signals) => boolean
  once(event: 'exit', listener: (code: number | null) => void): void
}

export type PngExportSessionPoolDeps = {
  spawnSession: (params: SessionRenderParams, cli: ResolvedLikec4Cli) => SessionProcess
  oneShot: (params: ExportViewPngParams) => Promise<ExportViewPngResult>
  resolveCli: typeof resolveLikec4Cli
}

type LiveSession = {
  readonly alive: boolean
  request(params: SessionRenderParams): Promise<Buffer>
  dispose(): void
}

/**
 * One warm `likec4 export png --session` process for Save as PNG and Copy as PNG.
 * Requests are serialized. A change of workspace, project, timeout or CLI replaces the process.
 */
export function createPngExportSessionPool(deps: PngExportSessionPoolDeps) {
  let current: { key: string; cliKey: string; session: LiveSession } | undefined
  const unsupported = new Set<string>()
  let tail: Promise<void> = Promise.resolve()

  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = tail.then(job, job)
    tail = run.then(() => {}, () => {})
    return run
  }

  async function render(params: SessionRenderParams): Promise<ExportViewPngResult> {
    if (!(params.sessionTimeoutMinutes > 0)) {
      dropSession()
      return await deps.oneShot(params)
    }

    const cli = await deps.resolveCli({
      configuredPath: params.cliPath,
      workspacePath: params.workspacePath,
      searchFrom: searchFrom(params),
    })
    if (!cli) {
      return await deps.oneShot(params)
    }

    const cliKey = exportCliKey(cli, params.nodePath)
    if (unsupported.has(cliKey)) {
      return await deps.oneShot(params)
    }

    const key = `${params.workspacePath}\0${params.projectId}\0${params.sessionTimeoutMinutes}\0${cliKey}`
    if (current && (current.key !== key || !current.session.alive)) {
      dropSession()
    }
    if (!current) {
      try {
        const session = await openExportSession(deps.spawnSession(params, cli))
        current = { key, cliKey, session }
      } catch (error) {
        if (error instanceof UnsupportedExportSessionError) {
          unsupported.add(cliKey)
          return await deps.oneShot(params)
        }
        throw error
      }
    }

    const session = current.session
    try {
      const buffer = await session.request(params)
      return {
        buffer,
        pngPath: '',
        cli: describeLikec4Cli(cli),
        cliVersion: cli.kind === 'node' ? cli.version : undefined,
      }
    } catch (error) {
      if (current?.session === session) {
        dropSession()
      }
      throw error
    }
  }

  function dropSession() {
    current?.session.dispose()
    current = undefined
  }

  return {
    render(params: SessionRenderParams): Promise<ExportViewPngResult> {
      return enqueue(() => render(params))
    },
    dispose() {
      dropSession()
    },
  }
}

function searchFrom(params: ExportViewPngParams): string[] {
  return params.projectFolder && params.projectFolder !== params.workspacePath
    ? [params.projectFolder, params.workspacePath]
    : [params.workspacePath]
}

function exportCliKey(cli: ResolvedLikec4Cli, nodePath: string | undefined): string {
  switch (cli.kind) {
    case 'node':
      return `node\0${resolveNodeBinary(nodePath)}\0${cli.entry}`
    case 'command':
      return `command\0${cli.cwd ?? ''}\0${cli.command}\0${cli.args.join('\0')}`
  }
}

function spawnExportSession(params: SessionRenderParams, cli: ResolvedLikec4Cli): SessionProcess {
  const exportArgs = [
    'export',
    'png',
    '--session',
    '--idle-timeout',
    String(params.sessionTimeoutMinutes * 60),
    '--project',
    params.projectId,
    params.workspacePath,
  ]
  const options = {
    cwd: params.workspacePath,
    env: {
      ...process.env,
      CI: process.env['CI'] ?? '1',
    },
    stdio: ['pipe', 'pipe', 'pipe'] as ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  }
  const child = cli.kind === 'node'
    ? spawn(resolveNodeBinary(params.nodePath), [cli.entry, ...exportArgs], options)
    : spawn(cli.command, [...cli.args, ...exportArgs], {
      ...options,
      cwd: cli.cwd ?? options.cwd,
      shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(cli.command),
    })
  const { stdin, stdout, stderr } = child
  if (!stdin || !stdout || !stderr) {
    child.kill()
    throw new Error('Failed to open pipes for the PNG export session')
  }
  return {
    stdin,
    stdout,
    stderr,
    kill: (signal) => child.kill(signal),
    once: (event, listener) => {
      child.once(event, listener)
    },
  }
}

type SessionMessage =
  | { type: 'ready' }
  | { type: 'result'; id: string; ok: true; pngBase64: string }
  | { type: 'result'; id: string; ok: false; error: string }

function openExportSession(proc: SessionProcess): Promise<LiveSession> {
  let stderr = ''
  let buffer = ''
  let alive = true
  let settled = false
  let nextId = 0
  const pending = new Map<string, {
    resolve: (png: Buffer) => void
    reject: (error: Error) => void
  }>()

  const failPending = (error: Error) => {
    alive = false
    for (const waiter of pending.values()) {
      waiter.reject(error)
    }
    pending.clear()
  }

  const session: LiveSession = {
    get alive() {
      return alive
    },
    request(params) {
      if (!alive) {
        return Promise.reject(new Error('PNG export session is closed'))
      }
      const id = String(++nextId)
      return new Promise((resolveRequest, rejectRequest) => {
        const timer = setTimeout(() => {
          pending.delete(id)
          rejectRequest(new Error(`PNG export session timed out after ${SESSION_REQUEST_TIMEOUT_MS / 1000}s`))
        }, SESSION_REQUEST_TIMEOUT_MS)
        pending.set(id, {
          resolve: (png) => {
            clearTimeout(timer)
            resolveRequest(png)
          },
          reject: (error) => {
            clearTimeout(timer)
            rejectRequest(error)
          },
        })
        const notation: PngExportNotation | undefined = params.notation
        proc.stdin.write(JSON.stringify({
          id,
          viewId: params.viewId,
          theme: params.theme,
          sequence: false,
          notation: notation?.enabled === true,
          notationPosition: notation?.position ?? 'bottom-right',
          notationText: notation?.text ?? 'short',
          description: false,
        }) + '\n')
      })
    },
    dispose() {
      alive = false
      proc.stdin.end()
      proc.kill('SIGTERM')
    },
  }

  return new Promise((resolve, reject) => {
    const finishStart = (error: Error) => {
      if (settled) {
        return
      }
      settled = true
      reject(error)
    }

    proc.stderr.on('data', (chunk: Buffer | string) => {
      stderr += textOf(chunk)
    })
    proc.stdout.on('data', (chunk: Buffer | string) => {
      buffer += textOf(chunk)
      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        newline = buffer.indexOf('\n')
        if (line.length === 0) {
          continue
        }
        const message = parseSessionMessage(line)
        if (!message) {
          continue
        }
        if (message.type === 'ready') {
          if (settled) {
            continue
          }
          settled = true
          resolve(session)
          continue
        }
        const waiter = pending.get(message.id)
        if (!waiter) {
          continue
        }
        pending.delete(message.id)
        if (message.ok) {
          waiter.resolve(Buffer.from(message.pngBase64, 'base64'))
        } else {
          waiter.reject(new Error(message.error))
        }
      }
    })
    proc.once('exit', (code) => {
      const error = isUnknownSessionFlag(stderr)
        ? new UnsupportedExportSessionError()
        : new Error(stderr.trim() || `PNG export session exited (${code ?? 'no code'})`)
      if (!settled) {
        finishStart(error)
        return
      }
      failPending(error)
    })
  })
}

function parseSessionMessage(line: string): SessionMessage | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    return undefined
  }
  if (typeof parsed !== 'object' || parsed === null || !('type' in parsed)) {
    return undefined
  }
  if (parsed.type === 'ready') {
    return { type: 'ready' }
  }
  if (parsed.type !== 'result' || !('id' in parsed) || typeof parsed.id !== 'string' || !('ok' in parsed)) {
    return undefined
  }
  if (parsed.ok === true && 'pngBase64' in parsed && typeof parsed.pngBase64 === 'string') {
    return { type: 'result', id: parsed.id, ok: true, pngBase64: parsed.pngBase64 }
  }
  if (parsed.ok === false && 'error' in parsed && typeof parsed.error === 'string') {
    return { type: 'result', id: parsed.id, ok: false, error: parsed.error }
  }
  return undefined
}

function textOf(chunk: Buffer | string): string {
  return typeof chunk === 'string' ? chunk : chunk.toString('utf8')
}

export const pngExportSessions = createPngExportSessionPool({
  spawnSession: spawnExportSession,
  oneShot: exportViewPng,
  resolveCli: resolveLikec4Cli,
})

export function disposePngExportSessions(): void {
  pngExportSessions.dispose()
}
