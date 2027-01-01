import type { MarkdownRefTitleResolver } from './types'
import rehypePrism from 'rehype-prism-plus/common'
import { markdownToPlainHtml } from './to-plain-html'

/**
 * Converts markdown to sanitized HTML, with highlighted code blocks.
 * Refs become anchors with `data-likec4-ref` attributes.
 * @param markdown - The markdown to convert.
 * @param resolve - Optional resolver of ref titles (e.g. from the model), used for the anchor text.
 */
export function markdownToHtml(markdown: string, resolve?: MarkdownRefTitleResolver): string {
  return markdownToPlainHtml(markdown, resolve, [rehypePrism, { ignoreMissing: true }])
}
