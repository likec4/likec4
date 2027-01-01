// SPDX-License-Identifier: MIT

import type { ExportViewPngParams } from './exportViewPng'
import { copyPngToClipboard } from './copyPngToClipboard'
import { pngExportSessions } from './pngExportSession'
import { toPlaywrightMissingError } from './toPlaywrightMissingError'
import { useCacheDir } from './useCacheDir'

export type RenderViewPngParams = Omit<ExportViewPngParams, 'extraArgs' | 'cacheDir'> & {
  /**
   * Minutes to keep the CLI and browser open for the next export.
   * `0` or omitted exports once and exits.
   */
  sessionTimeoutMinutes?: number | undefined
}

export type RenderViewPngResult = {
  buffer: Buffer
  /** Description of the CLI that rendered the PNG, for logs. */
  cli: string
  cliVersion?: string | undefined
}

/**
 * Render a view via `likec4 export png` and return the PNG bytes.
 * @throws {Likec4CliNotFoundError} When the CLI cannot be resolved.
 * @throws {PlaywrightMissingError} When Playwright has no browser.
 */
export async function renderViewPng(params: RenderViewPngParams): Promise<RenderViewPngResult> {
  const rendered = await pngExportSessions.render({
    ...params,
    cacheDir: useCacheDir(),
    sessionTimeoutMinutes: params.sessionTimeoutMinutes ?? 0,
  }).catch(async (error: unknown) => {
    throw await toPlaywrightMissingError(error, params) ?? error
  })
  return {
    buffer: rendered.buffer,
    cli: rendered.cli,
    cliVersion: rendered.cliVersion,
  }
}

/**
 * Render a view via `likec4 export png` and copy the PNG to the system clipboard.
 * @throws {Likec4CliNotFoundError} When the CLI cannot be resolved.
 */
export async function exportCurrentViewAsPng(params: RenderViewPngParams): Promise<RenderViewPngResult> {
  const result = await renderViewPng(params)
  await copyPngToClipboard(result.buffer)
  return result
}
