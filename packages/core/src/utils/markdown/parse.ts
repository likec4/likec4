import type { Root } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { remarkLikeC4Refs } from './refs'

// Same syntax as markdownToHtml and extractRefs (GFM tables, autolinks, refs, etc.)
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkLikeC4Refs)
  .freeze()

/**
 * Parses Markdown into mdast (syntax tree only, no transforms).
 *
 * Nodes have positions, offsets are UTF-16 offsets in `md`.
 * Refs (`[[fqn]]`, `[[view:id]]`) are parsed as `likec4Ref` nodes, same as in `extractRefs`.
 *
 * @param md - Markdown source
 * @returns mdast root
 */
export function parseMarkdown(md: string): Root {
  return processor.parse(md)
}
