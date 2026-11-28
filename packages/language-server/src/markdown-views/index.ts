// Markdown dynamic views experiment (`*.c4.md`), see ./SPEC.md
// This module must not import `langium` (directly or transitively).

import type { ParseMarkdownView, ValidateMarkdownView } from './types'
import { MARKDOWN_VIEW_SUFFIX } from './types'

export * from './types'

/**
 * True if the path/uri is a Markdown dynamic view file (`*.c4.md`)
 */
export function isMarkdownViewFile(pathOrUri: string): boolean {
  return pathOrUri.toLowerCase().endsWith(MARKDOWN_VIEW_SUFFIX)
}

/**
 * Parses a `*.c4.md` document.
 * STUB: replaced by the real parser (see ./SPEC.md).
 */
export const parseMarkdownView: ParseMarkdownView = (_text, uri) => ({
  uri,
  view: null,
  idRange: { start: 0, end: 0 },
  diagnostics: [],
  refs: [],
  steps: [],
})

/**
 * Semantic validation against the model.
 * STUB: replaced by the real implementation (see ./SPEC.md).
 */
export const validateMarkdownView: ValidateMarkdownView = () => []
