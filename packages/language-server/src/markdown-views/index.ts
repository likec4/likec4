// Markdown dynamic views experiment (`*.c4.md`), see ./SPEC.md
// This module must not import `langium` (directly or transitively).

import type { ParseMarkdownView, ValidateMarkdownView } from './types'
import { parseMarkdownView as parse } from './parse'
import { MARKDOWN_VIEW_SUFFIX } from './types'
import { validateMarkdownView as validate } from './validate'

export * from './types'

/**
 * True if the path/uri is a Markdown dynamic view file (`*.c4.md`)
 */
export function isMarkdownViewFile(pathOrUri: string): boolean {
  return pathOrUri.toLowerCase().endsWith(MARKDOWN_VIEW_SUFFIX)
}

/**
 * Parses a `*.c4.md` document. Pure, synchronous, never throws.
 */
export const parseMarkdownView: ParseMarkdownView = parse

/**
 * Semantic validation against the model.
 * Returns only semantic diagnostics (syntax ones are in `doc.diagnostics`).
 */
export const validateMarkdownView: ValidateMarkdownView = validate
