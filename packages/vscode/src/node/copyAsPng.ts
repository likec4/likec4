// SPDX-License-Identifier: MIT

import { copyPngToClipboard } from './copyPngToClipboard'
import { type ExportViewPngParams, exportViewPng } from './exportViewPng'
import { pngExportSessions } from './pngExportSession'

export type RenderViewPngParams = Omit<ExportViewPngParams, 'extraArgs'> & {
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
 */
export async function renderViewPng(params: RenderViewPngParams): Promise<RenderViewPngResult> {
  const minutes = params.sessionTimeoutMinutes ?? 0
  const rendered = minutes > 0
    ? await pngExportSessions.render({ ...params, sessionTimeoutMinutes: minutes })
    : await exportViewPng(params)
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
