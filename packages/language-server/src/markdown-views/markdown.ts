// Markdown parsing of a segment (part of the document between frontmatter blocks)

import type { MarkdownRef } from '@likec4/core/utils'
import type { TextRange } from './types'
import { extractRefs, markdownToText, parseMarkdown } from '@likec4/core/utils'

type MdRoot = ReturnType<typeof parseMarkdown>
/**
 * Top-level mdast node
 */
export type MdBlock = MdRoot['children'][number]

/**
 * Top-level block of a Markdown segment, with document offsets
 */
export interface Block {
  node: MdBlock
  range: TextRange
  /**
   * For headings: range of the heading content (without `#` markers), document offsets
   */
  contentRange: TextRange | null
}

export interface ParsedSegment {
  blocks: Block[]
  /**
   * Refs with document offsets
   */
  refs: MarkdownRef[]
}

function shift(range: TextRange, offset: number): TextRange {
  return { start: range.start + offset, end: range.end + offset }
}

function headingContentRange(node: MdBlock, offset: number): TextRange | null {
  if (node.type !== 'heading') {
    return null
  }
  const first = node.children[0]?.position
  const last = node.children[node.children.length - 1]?.position
  if (!first || !last) {
    const end = (node.position?.end.offset ?? 0) + offset
    return { start: end, end }
  }
  return { start: first.start.offset! + offset, end: last.end.offset! + offset }
}

/**
 * Parses the Markdown segment of `text` in `range`
 */
export function parseSegment(text: string, range: TextRange): ParsedSegment {
  const md = text.slice(range.start, range.end)
  const offset = range.start
  const root = parseMarkdown(md)
  const blocks: Block[] = []
  for (const node of root.children) {
    const position = node.position
    if (!position || position.start.offset === undefined || position.end.offset === undefined) {
      continue
    }
    blocks.push({
      node,
      range: { start: position.start.offset + offset, end: position.end.offset + offset },
      contentRange: headingContentRange(node, offset),
    })
  }
  const refs = extractRefs(md).map(ref => ({
    ...ref,
    range: shift(ref.range, offset),
    targetRange: shift(ref.targetRange, offset),
  }))
  return { blocks, refs }
}

/**
 * Plain text of inline Markdown (e.g. heading content), refs become their label or target
 */
export function inlineMarkdownToText(md: string): string {
  if (md.trim() === '') {
    return ''
  }
  // Parse as heading content, so that e.g. `1. Title` is not a list
  return markdownToText('# ' + md.replace(/\r?\n|\r/g, ' ')).trim()
}

/**
 * True if the heading is a setext heading (text underlined with `===` or `---`)
 */
export function isSetextHeading(text: string, block: Block): boolean {
  return block.node.type === 'heading' && !text.slice(block.range.start, block.range.end).trimStart().startsWith('#')
}
