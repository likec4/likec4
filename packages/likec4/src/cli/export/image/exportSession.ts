// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

import type { ExportSessionRequest } from '@likec4/cli-services'
import type { LikeC4 } from '@likec4/language-services'
import type { Readable, Writable } from 'node:stream'
import type { ViteDevServer } from 'vite'
import type { ViteLogger } from '../../../logger'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { setTimeout as sleep } from 'node:timers/promises'
import { encodeExportSessionMessage, ExportSessionRequestError, parseExportSessionRequest } from '@likec4/cli-services'
import {
  configureLogger,
  getAnsiColorFormatter,
  getConsoleFormatter,
  getConsoleStderrSink,
} from '@likec4/log'
import { startDev } from '@likec4/spa/vite'
import k from 'tinyrainbow'
import { joinURL, withTrailingSlash } from 'ufo'
import { appFromPackage } from '../../../vite/app-from-package'
import { resolveServerUrl } from '../../../vite/printServerUrls'
import { initLikeC4 } from '../../utils'
import { ScreenshotBrowser } from './ScreenshotBrowser'
import { captureView, createExportViewUrl, EXPORT_PADDING } from './takeScreenshot'

/**
 * Args of `likec4 export png --session`.
 * One workspace and one project stay loaded; each stdin request captures one view.
 */
export type ExportSessionArgs = {
  path: string
  project?: string | undefined
  useDotBin: boolean
  customization?: string | undefined
  /** Playwright navigation timeout. */
  timeoutMs: number
  maxAttempts: number
  chromiumSandbox: boolean
  /** Exit when no request arrives for this long. */
  idleTimeoutMs: number
}

export type ExportSessionIo = {
  input: Readable
  output: Writable
}

/**
 * Sends CLI and Vite logs to stderr so stdout stays a JSON line protocol.
 * Call before the session logs anything.
 */
export function redirectExportSessionLogs(): void {
  configureLogger({
    reset: true,
    sinks: {
      console: getConsoleStderrSink({
        formatter: k.isColorSupported ? getAnsiColorFormatter() : getConsoleFormatter(),
      }),
    },
    loggers: [
      {
        category: 'likec4',
        sinks: ['console'],
        lowestLevel: 'info',
      },
    ],
  })
}

type OpenSession = {
  syncRevision: () => Promise<string>
  capture: (request: ExportSessionRequest) => Promise<Buffer>
  close: () => Promise<void>
}

/**
 * Keeps one language-services instance, one Vite server and one Chromium open.
 * Reads capture requests from `input` and writes JSON responses to `output`.
 * Resolves when stdin closes or the idle timeout elapses.
 */
export async function runExportSession(
  args: ExportSessionArgs,
  logger: ViteLogger,
  io: ExportSessionIo = { input: process.stdin, output: process.stdout },
): Promise<void> {
  const opened = await openExportSession(args, logger)
  try {
    await serveExportSession(opened, args.idleTimeoutMs, io, logger)
  } finally {
    await opened.close()
  }
}

async function openExportSession(args: ExportSessionArgs, logger: ViteLogger): Promise<OpenSession> {
  // Development mode: the server watches sources and rebuilds the model module.
  process.env['NODE_ENV'] = 'development'
  const likec4 = await initLikeC4({
    path: args.path,
    project: args.project,
    useDotBin: args.useDotBin,
    watch: true,
  })
  let server: ViteDevServer | undefined
  let browser: ScreenshotBrowser | undefined
  let outdir: string | undefined
  const close = async () => {
    await browser?.close()
    if (server) {
      await server.close().catch(error => logger.error(error))
    }
    if (outdir) {
      await rm(outdir, { recursive: true, force: true }).catch(() => {})
    }
    await likec4.dispose()
  }
  try {
    logger.info(k.cyan('start preview server'))
    server = await startDev({
      app: appFromPackage(),
      likec4,
      buildWebcomponent: false,
      openBrowser: false,
      hmr: true,
      theme: 'light',
      customization: args.customization,
      listen: '127.0.0.1',
      allowedHosts: ['localhost', '127.0.0.1'],
    })
    const serverUrl = resolveServerUrl(server)
    if (!serverUrl) {
      throw new Error('Vite server is not ready, no resolvedUrls')
    }
    const vite = server
    outdir = await mkdtemp(join(tmpdir(), 'likec4-export-session-'))
    const outputDir = outdir
    browser = new ScreenshotBrowser({
      logger,
      theme: 'light',
      timeoutMs: args.timeoutMs,
      chromiumSandbox: args.chromiumSandbox,
    })
    await browser.warmup()
    const pages = browser
    let revision: string | undefined
    return {
      async syncRevision() {
        const next = await likec4.syncDocumentsFromDisk()
        if (next !== revision) {
          revision = next
          invalidateLikec4Modules(vite)
        }
        return next
      },
      capture: request =>
        captureSessionView({
          likec4,
          project: args.project,
          serverUrl,
          outdir: outputDir,
          browser: pages,
          timeoutMs: args.timeoutMs,
          maxAttempts: args.maxAttempts,
          request,
          logger,
        }),
      close,
    }
  } catch (error) {
    await close()
    throw error
  }
}

async function serveExportSession(
  session: OpenSession,
  idleTimeoutMs: number,
  io: ExportSessionIo,
  logger: ViteLogger,
): Promise<void> {
  const lines: string[] = []
  let pumping = false
  let stopped = false
  let inputEnded = false
  let working = false
  let idle: ReturnType<typeof setTimeout> | undefined
  let pendingInput = ''
  let resolveClosed: () => void = () => {}
  let resolved = false
  const decoder = new StringDecoder('utf8')

  const write = async (message: Parameters<typeof encodeExportSessionMessage>[0]) => {
    const payload = encodeExportSessionMessage(message) + '\n'
    if (io.output.write(payload)) {
      return
    }
    await new Promise<void>((resolve, reject) => {
      const onDrain = () => {
        cleanup()
        resolve()
      }
      const onError = (error: Error) => {
        cleanup()
        reject(error)
      }
      const cleanup = () => {
        io.output.off('drain', onDrain)
        io.output.off('error', onError)
      }
      io.output.on('drain', onDrain)
      io.output.on('error', onError)
    })
  }

  const armIdle = () => {
    if (idle) {
      clearTimeout(idle)
      idle = undefined
    }
    if (working || stopped) {
      return
    }
    // Node schedules a delay above 2^31-1 ms as 1 ms. Longer timeouts run in chunks.
    scheduleIdle(idleTimeoutMs)
  }

  const scheduleIdle = (remaining: number) => {
    const delay = Math.min(remaining, 2_147_483_647)
    idle = setTimeout(() => {
      const left = remaining - delay
      if (left > 0) {
        scheduleIdle(left)
        return
      }
      logger.info(k.dim('export session idle, exiting'))
      inputEnded = true
      settle()
    }, delay)
  }

  const resolveOnce = () => {
    if (resolved) {
      return
    }
    resolved = true
    resolveClosed()
  }

  const finish = () => {
    if (stopped) {
      return
    }
    stopped = true
    if (idle) {
      clearTimeout(idle)
    }
    io.input.pause()
    if ('unref' in io.input && typeof io.input.unref === 'function') {
      io.input.unref()
    }
    io.input.off('data', onData)
    io.input.off('end', onEnd)
    io.input.off('error', onError)
    io.output.off('error', onOutputError)
  }

  /** Resolves the session once input is finished and no capture is running. */
  const settle = () => {
    if (!inputEnded || pumping) {
      return
    }
    finish()
    resolveOnce()
  }

  const pump = async () => {
    if (pumping) {
      return
    }
    pumping = true
    try {
      while (lines.length > 0 && !stopped) {
        const line = lines.shift()
        if (line === undefined || line.trim() === '') {
          continue
        }
        working = true
        if (idle) {
          clearTimeout(idle)
        }
        try {
          await handleLine(line)
        } finally {
          working = false
          armIdle()
        }
      }
    } finally {
      pumping = false
      if (lines.length > 0 && !stopped) {
        await pump()
      } else {
        settle()
      }
    }
  }

  const failTransport = () => {
    inputEnded = true
    finish()
    // A capture still in `pump` settles itself when it unwinds. An error while
    // idle, or while writing `ready`, has to release the session here.
    if (!pumping) {
      resolveOnce()
    }
  }

  const writeResult = async (message: Parameters<typeof encodeExportSessionMessage>[0]) => {
    if (io.output.destroyed || io.output.writableEnded) {
      failTransport()
      return
    }
    try {
      await write(message)
    } catch (error) {
      logger.error(error instanceof Error ? error.message : String(error))
      failTransport()
    }
  }

  const handleLine = async (line: string) => {
    let request: ExportSessionRequest
    try {
      request = parseExportSessionRequest(line)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const id = error instanceof ExportSessionRequestError ? error.id : ''
      logger.error(message)
      await writeResult({ type: 'result', id, ok: false, error: message })
      return
    }
    try {
      await session.syncRevision()
      const image = await session.capture(request)
      await writeResult({ type: 'result', id: request.id, ok: true, imageBase64: image.toString('base64') })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logger.error(message)
      await writeResult({ type: 'result', id: request.id, ok: false, error: message })
    }
  }

  const onData = (chunk: Buffer | string) => {
    pendingInput += typeof chunk === 'string' ? chunk : decoder.write(chunk)
    let newline = pendingInput.indexOf('\n')
    while (newline >= 0) {
      lines.push(pendingInput.slice(0, newline))
      pendingInput = pendingInput.slice(newline + 1)
      newline = pendingInput.indexOf('\n')
    }
    void pump()
  }
  const onEnd = () => {
    inputEnded = true
    pendingInput += decoder.end()
    if (pendingInput.length > 0) {
      lines.push(pendingInput)
      pendingInput = ''
    }
    void pump()
    settle()
  }
  const onError = (error: Error) => {
    logger.error(error.message)
    inputEnded = true
    settle()
  }
  const onOutputError = (error: Error) => {
    logger.error(error.message)
    failTransport()
  }
  const closed = new Promise<void>((resolve) => {
    resolveClosed = resolve
  })
  io.input.on('data', onData)
  io.input.on('end', onEnd)
  io.input.on('error', onError)
  // `write()` returning true only means the chunk was queued. A later socket
  // error is reported on this stream, and without a listener it crashes the process.
  io.output.on('error', onOutputError)
  if (io.input.readableEnded) {
    onEnd()
  }

  await write({ type: 'ready' })
  armIdle()
  await closed
}

type CaptureParams = {
  likec4: LikeC4
  project: string | undefined
  serverUrl: string
  outdir: string
  browser: ScreenshotBrowser
  timeoutMs: number
  maxAttempts: number
  request: ExportSessionRequest
  logger: ViteLogger
}

async function captureSessionView({
  likec4,
  project,
  serverUrl,
  outdir,
  browser,
  timeoutMs,
  maxAttempts,
  request,
  logger,
}: CaptureParams): Promise<Buffer> {
  const projectId = likec4.ensureProjectId(project)
  const model = await likec4.layoutedModel(projectId)
  const viewModel = model.findView(request.viewId)
  if (!viewModel) {
    throw new Error(`View "${request.viewId}" was not found`)
  }
  const view = viewModel.$layouted
  if (view.hasLayoutDrift) {
    logger.warn(`Drift detected, manual layout can not be applied, view may be invalid: ${view.id}`)
  }
  const format = request.format
  const exportUrl = createExportViewUrl({
    viewId: view.id,
    padding: EXPORT_PADDING,
    theme: request.theme,
    dynamicVariant: request.sequence ? 'sequence' : 'diagram',
    format,
    notation: request.notation,
    notationPosition: request.notationPosition,
    notationText: request.notationText,
    description: request.description,
  })
  const url = new URL(exportUrl, withTrailingSlash(joinURL(serverUrl, 'project', projectId))).href
  const path = join(outdir, `${safeFileName(request.id)}${format === 'jpeg' ? '.jpg' : '.png'}`)
  let lastError: unknown
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const page = await browser.newPage()
    try {
      await page.emulateMedia({ colorScheme: request.theme })
      await captureView(
        page,
        { view, url, path },
        {
          timeout: timeoutMs,
          dynamicVariant: request.sequence ? 'sequence' : 'diagram',
          format,
          ...(format === 'jpeg' ? { quality: request.quality } : {}),
        },
      )
      return await readFile(path)
    } catch (error) {
      lastError = error
      if (attempt < maxAttempts) {
        logger.info(`attempt ${attempt} of ${maxAttempts} failed for ${view.id}`)
        await sleep(Math.min(attempt * 200, 1000))
      }
    } finally {
      await rm(path, { force: true }).catch(() => {})
      browser.discardPage(page)
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

/**
 * Drops cached `likec4:*` transforms. The next page load calls `layoutedModel` again;
 * unchanged views stay in the language-services layout cache.
 */
export function invalidateLikec4Modules(server: ViteDevServer): void {
  for (const environment of Object.values(server.environments)) {
    for (const mod of environment.moduleGraph.idToModuleMap.values()) {
      if (mod.id?.includes('likec4:')) {
        environment.moduleGraph.invalidateModule(mod)
      }
    }
  }
}

function safeFileName(id: string): string {
  const cleaned = id.replaceAll(/[^a-zA-Z0-9._-]/g, '_')
  return cleaned.length > 0 ? cleaned : 'view'
}
