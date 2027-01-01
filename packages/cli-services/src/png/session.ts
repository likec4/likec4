// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

import type { ChildProcess } from 'node:child_process'
import type { ExportSessionRequest, ImageFormat, NotationPosition, NotationText } from './protocol'
import { PassThrough } from 'node:stream'
import spawn from 'nano-spawn'

/** Same budget as a one-shot `likec4 export png` process. */
const SESSION_REQUEST_TIMEOUT_MS = 180_000
/** How long to let the CLI close its browser and temp files after stdin ends. */
const SESSION_DISPOSE_GRACE_MS = 1_000

/**
 * The installed CLI does not know `--session` (older than this client).
 * The caller falls back to a one-shot export.
 */
export class UnsupportedExportSessionError extends Error {
  constructor() {
    super('LikeC4 CLI does not support image export sessions')
  }
}

/**
 * yargs rejects `--session` on CLIs that do not have the flag.
 */
export function isUnknownSessionFlag(stderr: string): boolean {
  return /unknown arguments?:[^\n]*\bsession\b/i.test(stderr)
}

/** A likec4 binary this client can spawn. */
export type LikeC4Command =
  | {
    kind: 'node'
    node: string
    entry: string
    cwd: string
    version?: string | undefined
    source?: string | undefined
    /** mtime and size of the file that changes when this CLI is replaced. */
    stamp?: string | undefined
    /** Additional environment variables. */
    env?: Record<string, string> | undefined
  }
  | {
    kind: 'command'
    command: string
    args: string[]
    cwd: string
    source?: string | undefined
    /** mtime and size of the file that changes when this CLI is replaced. */
    stamp?: string | undefined
    /** Additional environment variables. */
    env?: Record<string, string> | undefined
  }

/** Fields every host must provide. Extra host fields ride along on the request type. */
export type ImageExportIdentity = {
  workspacePath: string
  projectId: string
  /** Minutes to keep the CLI and browser. `0` exports once and closes any open session. */
  sessionTimeoutMinutes: number
}

export type ImageCapture = {
  viewId: string
  theme: 'light' | 'dark'
  /** PNG or JPEG for this capture. A later request may choose the other format. */
  format: ImageFormat
  /** JPEG quality from 1 to 100. Ignored for PNG. */
  quality?: number | undefined
  /** Layout of a dynamic view: sequence or diagram. Defaults to the `variant` of the view. */
  sequence?: boolean | undefined
  notation: boolean
  notationPosition: NotationPosition
  notationText: NotationText
  description: boolean
}

export type ImageExportResult = {
  buffer: Buffer
  /** Description of the CLI that rendered the image, for logs. */
  cli: string
  cliVersion?: string | undefined
}

/**
 * The child process a host (or the default launcher) hands to the session.
 * `close` fires after stdio has finished, which is when stderr is complete.
 */
export type ImageExportProcess = {
  stdin: NodeJS.WritableStream
  stdout: NodeJS.ReadableStream
  stderr: NodeJS.ReadableStream
  kill: (signal?: NodeJS.Signals) => boolean
  once(event: 'close', listener: (code: number | null) => void): void
  once(event: 'error', listener: (error: Error) => void): void
}

export type ImageExportClient<Request extends ImageExportIdentity> = {
  render(request: Request): Promise<ImageExportResult>
  dispose(): void
}

export type ImageExportClientDeps<Request extends ImageExportIdentity> = {
  /** Resolve the CLI for this request. `null` uses {@link ImageExportClientDeps.oneShot}. */
  resolveCommand: (request: Request) => Promise<LikeC4Command | null>
  /** Stable identity of a command. A change replaces the running process. */
  commandKey: (command: LikeC4Command) => string
  describeCommand: (command: LikeC4Command) => { cli: string; cliVersion?: string | undefined }
  /** Maps a host request onto one stdin capture. */
  toCapture: (request: Request) => ImageCapture
  /** Used when the timeout is `0`, the CLI is missing, or it does not know `--session`. */
  oneShot: (request: Request) => Promise<ImageExportResult>
  /**
   * Spawns `likec4` with the given arguments.
   * The default launcher uses `nano-spawn`: it prefers a local binary and
   * escapes Windows `.cmd` shims. Tests and hosts can replace it.
   */
  launch?: (command: LikeC4Command, args: readonly string[]) => ImageExportProcess | Promise<ImageExportProcess>
}

/**
 * One warm `likec4 export png --session` process.
 * Requests are serialized. Each request chooses PNG or JPEG, and a later request may choose the other.
 * A change of workspace, project, timeout or CLI replaces the process.
 * Hosts such as the VS Code extension and the MCP server share this client.
 */
export function createImageExportSession<Request extends ImageExportIdentity>(
  deps: ImageExportClientDeps<Request>,
): ImageExportClient<Request> {
  let current: { key: string; commandKey: string; session: LiveSession } | undefined
  let starting: ImageExportProcess | undefined
  const unsupported = new Set<string>()
  let tail: Promise<void> = Promise.resolve()
  let disposed = false

  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = tail.then(job, job)
    tail = run.then(() => {}, () => {})
    return run
  }

  async function render(request: Request): Promise<ImageExportResult> {
    if (disposed) {
      throw new Error('image export session is disposed')
    }
    if (!(request.sessionTimeoutMinutes > 0)) {
      dropSession()
      return await deps.oneShot(request)
    }

    const command = await deps.resolveCommand(request)
    if (disposed) {
      throw new Error('image export session is disposed')
    }
    if (!command) {
      dropSession()
      return await deps.oneShot(request)
    }

    const commandKey = deps.commandKey(command)
    if (unsupported.has(commandKey)) {
      dropSession()
      return await deps.oneShot(request)
    }

    const key = `${request.workspacePath}\0${request.projectId}\0${request.sessionTimeoutMinutes}\0${commandKey}`
    if (current && (current.key !== key || !current.session.alive)) {
      dropSession()
    }
    if (!current) {
      let proc: ImageExportProcess | undefined
      try {
        proc = await (deps.launch ?? launchLikeC4)(command, sessionArgs(request))
        if (disposed) {
          proc.kill('SIGTERM')
          throw new Error('image export session is disposed')
        }
        starting = proc
        const session = await openExportSession(proc)
        if (disposed) {
          session.dispose()
          throw new Error('image export session is disposed')
        }
        current = { key, commandKey, session }
      } catch (error) {
        if (error instanceof UnsupportedExportSessionError) {
          unsupported.add(commandKey)
          return await deps.oneShot(request)
        }
        throw error
      } finally {
        if (proc && starting === proc) {
          starting = undefined
        }
      }
    }

    const session = current.session
    const described = deps.describeCommand(command)
    try {
      const buffer = await session.request(deps.toCapture(request))
      return {
        buffer,
        cli: described.cli,
        cliVersion: described.cliVersion,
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
    render(request) {
      return enqueue(() => render(request))
    },
    dispose() {
      disposed = true
      starting?.kill('SIGTERM')
      starting = undefined
      dropSession()
    },
  }
}

function sessionArgs(request: ImageExportIdentity): string[] {
  return [
    'export',
    'png',
    '--session',
    '--idle-timeout',
    String(request.sessionTimeoutMinutes * 60),
    '--project',
    request.projectId,
    request.workspacePath,
  ]
}

async function launchLikeC4(command: LikeC4Command, args: readonly string[]): Promise<ImageExportProcess> {
  const file = command.kind === 'node' ? command.node : command.command
  const commandArgs = command.kind === 'node'
    ? [command.entry, ...args]
    : [...command.args, ...args]
  const subprocess = spawn(file, commandArgs, {
    cwd: command.cwd,
    // A project install wins over a global `likec4` or `yarn` on PATH.
    preferLocal: true,
    windowsHide: true,
    env: {
      ...command.env,
      CI: process.env['CI'] ?? '1',
    },
  })
  // Pull the line iterators before the first await. nano-spawn then streams
  // stdout instead of keeping every PNG in one string until the process exits.
  const stdout = collectLines(subprocess.stdout)
  const stderr = collectLines(subprocess.stderr)
  subprocess.catch(() => {})
  const child = await subprocess.nodeChildProcess
  return toProcess(child, stdout, stderr)
}

/**
 * Starts reading lines in this turn, so nano-spawn does not buffer the stream.
 * Lines are written back as a stream the session parser already understands.
 */
function collectLines(lines: AsyncIterable<string>): PassThrough {
  const stream = new PassThrough()
  void (async () => {
    try {
      for await (const line of lines) {
        stream.write(`${line}\n`)
      }
    } catch {
      // The session reports the failure from the child `close` event.
    } finally {
      stream.end()
    }
  })()
  return stream
}

function toProcess(
  child: ChildProcess,
  stdout: NodeJS.ReadableStream,
  stderr: NodeJS.ReadableStream,
): ImageExportProcess {
  const { stdin } = child
  if (!stdin) {
    child.kill()
    throw new Error('Failed to open pipes for the image export session')
  }
  return {
    stdin,
    stdout,
    stderr,
    kill: (signal) => child.kill(signal),
    once(event, listener) {
      if (event === 'close') {
        child.once('close', listener as (code: number | null) => void)
        return
      }
      child.once('error', listener as (error: Error) => void)
    },
  }
}

type LiveSession = {
  readonly alive: boolean
  request(capture: ImageCapture): Promise<Buffer>
  dispose(): void
}

type SessionMessage =
  | { type: 'ready' }
  | { type: 'result'; id: string; ok: true; imageBase64: string }
  | { type: 'result'; id: string; ok: false; error: string }

const STDERR_TAIL = 64_000

function openExportSession(proc: ImageExportProcess): Promise<LiveSession> {
  let stderr = ''
  let sawUnknownSession = false
  let buffer = ''
  let alive = true
  let closed = false
  let disposing = false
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

  const shutdown = () => {
    if (disposing || closed) {
      return
    }
    disposing = true
    alive = false
    const kill = setTimeout(() => {
      proc.kill('SIGTERM')
    }, SESSION_DISPOSE_GRACE_MS)
    proc.once('close', () => {
      closed = true
      clearTimeout(kill)
    })
    proc.stdin.end()
  }

  const session: LiveSession = {
    get alive() {
      return alive
    },
    request(capture) {
      if (!alive) {
        return Promise.reject(new Error('image export session is closed'))
      }
      const id = String(++nextId)
      return new Promise((resolveRequest, rejectRequest) => {
        const timer = setTimeout(() => {
          pending.delete(id)
          rejectRequest(new Error(`image export session timed out after ${SESSION_REQUEST_TIMEOUT_MS / 1000}s`))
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
        const line: ExportSessionRequest = {
          id,
          viewId: capture.viewId,
          theme: capture.theme,
          format: capture.format,
          ...(capture.quality !== undefined ? { quality: capture.quality } : {}),
          sequence: capture.sequence,
          notation: capture.notation,
          notationPosition: capture.notationPosition,
          notationText: capture.notationText,
          description: capture.description,
        }
        proc.stdin.write(JSON.stringify(line) + '\n')
      })
    },
    dispose() {
      shutdown()
    },
  }

  return new Promise((resolve, reject) => {
    let startup: ReturnType<typeof setTimeout> | undefined
    const finishStart = (error: Error) => {
      if (settled) {
        return
      }
      settled = true
      if (startup) {
        clearTimeout(startup)
      }
      reject(error)
    }

    startup = setTimeout(() => {
      proc.kill('SIGTERM')
      finishStart(new Error(
        `image export session did not become ready within ${SESSION_REQUEST_TIMEOUT_MS / 1000}s`,
      ))
    }, SESSION_REQUEST_TIMEOUT_MS)

    if (typeof proc.stdout.setEncoding === 'function') {
      proc.stdout.setEncoding('utf8')
    }
    if (typeof proc.stderr.setEncoding === 'function') {
      proc.stderr.setEncoding('utf8')
    }
    proc.stdin.on('error', (error: Error) => {
      if (!settled) {
        finishStart(error)
      } else {
        failPending(error)
      }
      shutdown()
    })
    proc.stderr.on('data', (chunk: Buffer | string) => {
      const text = textOf(chunk)
      const next = stderr + text
      if (isUnknownSessionFlag(next)) {
        sawUnknownSession = true
      }
      stderr = next.length > STDERR_TAIL ? next.slice(-STDERR_TAIL) : next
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
          if (startup) {
            clearTimeout(startup)
          }
          resolve(session)
          continue
        }
        const waiter = pending.get(message.id)
        if (!waiter) {
          continue
        }
        pending.delete(message.id)
        if (message.ok) {
          waiter.resolve(Buffer.from(message.imageBase64, 'base64'))
        } else {
          waiter.reject(new Error(message.error))
        }
      }
    })
    proc.once('error', (error) => {
      if (!settled) {
        finishStart(error)
        return
      }
      failPending(error)
    })
    proc.once('close', (code) => {
      closed = true
      const error = sawUnknownSession || isUnknownSessionFlag(stderr)
        ? new UnsupportedExportSessionError()
        : new Error(stderr.trim() || `image export session exited (${code ?? 'no code'})`)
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
  if (parsed.ok === true && 'imageBase64' in parsed && typeof parsed.imageBase64 === 'string') {
    return { type: 'result', id: parsed.id, ok: true, imageBase64: parsed.imageBase64 }
  }
  if (parsed.ok === false && 'error' in parsed && typeof parsed.error === 'string') {
    return { type: 'result', id: parsed.id, ok: false, error: parsed.error }
  }
  return undefined
}

function textOf(chunk: Buffer | string): string {
  return typeof chunk === 'string' ? chunk : chunk.toString('utf8')
}
