import { basename, extname } from 'pathe'
import prettyMs from 'pretty-ms'
import * as vscode from 'vscode'
import { fileExtensions, markdownViewSuffix } from './const'

/**
 * High-resolution time (performance.now when available, else Date.now).
 * @returns Time in milliseconds
 */
export function now(): number {
  try {
    return performance.now()
  } catch {
    return Date.now()
  }
}

export type PerformanceMark = {
  readonly ms: number
  readonly pretty: string
}

/**
 * Start a performance mark; returned object has .ms and .pretty for elapsed time.
 * @returns Object with get ms() and get pretty() for elapsed time
 */
export function performanceMark(): PerformanceMark {
  const t0 = now()
  return {
    get ms(): number {
      return now() - t0
    },
    get pretty(): string {
      return prettyMs(now() - t0)
    },
  }
}

/**
 * Check if path is a Markdown dynamic view (`*.c4.md`).
 * These documents keep the `markdown` language id.
 * @param path - File path
 * @returns True when the file name ends with `.c4.md` (and has a non-empty name before it)
 */
export function isMarkdownViewSource(path: string): boolean {
  const name = basename(path)
  return name.length > markdownViewSuffix.length && name.endsWith(markdownViewSuffix)
}

/**
 * Check if path is a LikeC4 source file (.c4, .likec4, .like-c4) or a Markdown dynamic view (.c4.md).
 * @param path - File path
 * @returns True when the file is a LikeC4 source
 */
export function isLikeC4Source(path: string): boolean {
  const ext = extname(path)
  return fileExtensions.some(e => e === ext) || isMarkdownViewSource(path)
}

/**
 * Find a view column for opening source files that avoids the preview panel's column.
 * Prefers an existing visible editor in a different group, otherwise picks a column
 * on the opposite side from the preview.
 */
export function findViewColumnForEditor(previewColumn: vscode.ViewColumn | null): vscode.ViewColumn {
  if (previewColumn != null) {
    for (const editor of vscode.window.visibleTextEditors) {
      if (editor.viewColumn != null && editor.viewColumn !== previewColumn) {
        return editor.viewColumn
      }
    }
    return previewColumn === vscode.ViewColumn.One ? vscode.ViewColumn.Two : vscode.ViewColumn.One
  }
  return vscode.window.activeTextEditor?.viewColumn ?? vscode.ViewColumn.One
}

export async function showEditorNextToPreview(opts: {
  /**
   * The column of the preview panel, if known
   */
  previewColumn: vscode.ViewColumn | null
  /**
   * The location to open the editor at
   */
  location: vscode.Location
  /**
   * Whether to preserve the current focus
   * @default true
   */
  preserveFocus?: boolean
  /**
   * Whether to set the selection to the location's range
   * `@default` true
   */
  applySelection?: boolean
  /**
   * Whether to reveal the selection in the editor
   * @default true
   */
  reveal?: boolean | vscode.TextEditorRevealType
}): Promise<vscode.TextEditor> {
  const {
    previewColumn,
    location,
    preserveFocus = true,
    applySelection = true,
    reveal = true,
  } = opts
  const viewColumn = findViewColumnForEditor(previewColumn)

  const editor = await vscode.window.showTextDocument(location.uri, {
    viewColumn,
    preserveFocus,
    ...applySelection ? { selection: location.range } : {},
  })

  if (reveal !== false) {
    editor.revealRange(
      location.range,
      reveal === true ? vscode.TextEditorRevealType.Default : reveal,
    )
  }

  return editor
}
