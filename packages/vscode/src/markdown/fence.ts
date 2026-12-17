/**
 * Parsing of ```likec4-view fenced blocks, aligned with `mkdocs-likec4` 1.2.x syntax.
 */
import type { DynamicViewDisplayVariant } from '@likec4/core/types'

export type ColorScheme = 'light' | 'dark' | 'auto'

export interface FenceOptions {
  browser: boolean
  variant: DynamicViewDisplayVariant | undefined
  project: string | undefined
  scheme: ColorScheme
}

export const DEFAULT_OPTIONS: Readonly<FenceOptions> = Object.freeze({
  browser: true,
  variant: undefined,
  project: undefined,
  scheme: 'auto',
})

/**
 * Returns true when the Markdown fence is a backtick-opened `likec4-view` block.
 * Tilde (`~~~`) fences are ignored for parity with `mkdocs-likec4`.
 */
export function isLikeC4Fence(info: string, markup = '```'): boolean {
  if (!markup.startsWith('`')) {
    return false
  }
  return /^likec4-view(\s|$)/.test(info.trim())
}

function optionsText(info: string): string {
  return info.trim().slice('likec4-view'.length).trim()
}

/**
 * Parses `mkdocs-likec4` fence options from a `likec4-view` info string.
 */
export function parseFenceOptions(info: string, defaultScheme: ColorScheme = 'auto'): FenceOptions {
  const text = optionsText(info)
  const opts: FenceOptions = {
    ...DEFAULT_OPTIONS,
    scheme: defaultScheme,
  }
  if (!text) {
    return opts
  }

  let hasBrowser = false
  let hasScheme = false
  for (const token of text.split(/\s+/)) {
    const eq = token.indexOf('=')
    if (eq <= 0) {
      continue
    }
    const key = token.slice(0, eq)
    const value = token.slice(eq + 1)
    if (!value) {
      continue
    }
    switch (key) {
      case 'browser':
        if (!hasBrowser && (value === 'true' || value === 'false')) {
          opts.browser = value === 'true'
          hasBrowser = true
        }
        break
      case 'dynamic-variant':
        if (opts.variant === undefined && (value === 'diagram' || value === 'sequence')) {
          opts.variant = value
        }
        break
      case 'project':
        if (opts.project === undefined) {
          opts.project = value
        }
        break
      case 'color-scheme':
        if (!hasScheme && (value === 'auto' || value === 'light' || value === 'dark')) {
          opts.scheme = value
          hasScheme = true
        }
        break
    }
  }

  return opts
}

export type ViewIdResult =
  | { ok: true; viewId: string }
  | { ok: false; message: string }

/**
 * Extracts the view ID from a `likec4-view` fence body.
 * Requires exactly one line containing the view ID, matching `mkdocs-likec4`.
 */
export function parseViewId(content: string): ViewIdResult {
  const lines = content.replace(/\r?\n$/, '').split(/\r?\n/)
  if (lines.length !== 1) {
    return {
      ok: false,
      message: 'A likec4-view block must contain exactly one line: the view id (as required by mkdocs-likec4).',
    }
  }
  const viewId = lines[0]?.trim() ?? ''
  if (!viewId) {
    return {
      ok: false,
      message: 'Missing view id in likec4-view block.',
    }
  }
  return { ok: true, viewId }
}
