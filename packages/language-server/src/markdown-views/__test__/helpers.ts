import type { MarkdownViewDocument, TextRange } from '../types'
import { parseMarkdownView } from '../parse'

export const URI = 'file:///project/views/checkout.c4.md'

/**
 * Joins lines with `\n`
 */
export function md(...lines: string[]): string {
  return lines.join('\n')
}

/**
 * Parses and returns helpers to inspect ranges as source text
 */
export function parse(text: string, uri = URI) {
  const doc = parseMarkdownView(text, uri)
  const slice = (range: TextRange) => text.slice(range.start, range.end)
  return {
    doc,
    view: doc.view,
    slice,
    /**
     * Diagnostics with ranges as source text
     */
    diagnostics: () => diagnostics(doc, text),
    /**
     * Refs with ranges as source text
     */
    refs: () =>
      doc.refs.map(ref => ({
        kind: ref.kind,
        context: ref.context,
        target: ref.target,
        text: slice(ref.range),
        full: slice(ref.fullRange),
      })),
    /**
     * Step locations with ranges as source text
     */
    steps: () =>
      doc.steps.map(step => ({
        astPath: step.astPath,
        heading: slice(step.headingRange),
        text: slice(step.range),
      })),
  }
}

export function diagnostics(doc: Pick<MarkdownViewDocument, 'diagnostics'>, text: string) {
  return doc.diagnostics.map(d => ({
    severity: d.severity,
    code: d.code,
    message: d.message,
    text: text.slice(d.range.start, d.range.end),
  }))
}
