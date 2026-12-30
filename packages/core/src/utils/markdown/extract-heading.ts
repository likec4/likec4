import type { Heading, Nodes } from 'mdast'
import type { MarkdownRefTitleResolver } from './types'
import { toString } from 'mdast-util-to-string'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { remarkLikeC4Refs } from './refs'
import { resolveRefNodes } from './resolve-refs'

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkLikeC4Refs)
  .freeze()

function headingText(node: Heading): string {
  return toString(node, { includeHtml: false, includeImageAlt: false }).trim()
}

/**
 * Returns the plain text of the first heading of a Markdown document, or `null` if there is none.
 * Headings nested in lists and blockquotes, and headings without text are skipped.
 *
 * @param md - Markdown source
 * @param resolve - Optional resolver of ref titles (e.g. from the model)
 */
export function extractHeading(md: string, resolve?: MarkdownRefTitleResolver): string | null {
  const tree: Nodes = processor.parse(md)
  if (resolve) {
    resolveRefNodes(tree, resolve)
  }
  for (const node of tree.children) {
    const text = node.type === 'heading' ? headingText(node) : ''
    if (text !== '') {
      return text
    }
  }
  return null
}
