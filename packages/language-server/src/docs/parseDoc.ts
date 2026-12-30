import { type MarkdownRef, extractRefs } from '@likec4/core/utils'
import { parse } from 'yaml'
import { stripFrontMatter } from '../model/description-files/stripFrontMatter'

/**
 * What a markdown file has by itself, without the model
 */
export interface ParsedDoc {
  /**
   * Text without the front matter
   */
  readonly md: string
  /**
   * Title from the front matter, `null` if there is none
   */
  readonly title: string | null
  /**
   * All links, also to what may not exist in the model. Offsets are in {@link md}
   */
  readonly refs: ReadonlyArray<MarkdownRef>
}

function titleOf(frontMatter: string): string | null {
  try {
    // The closing `---` starts one more (empty) YAML document
    const data: unknown = parse(frontMatter.replace(/^\uFEFF?---/, '').replace(/(?:---|\.\.\.)\s*$/, ''))
    if (typeof data === 'object' && data !== null && 'title' in data) {
      const { title } = data
      // `title: 2026` is a number for YAML
      if (typeof title === 'string' || typeof title === 'number') {
        return String(title).trim() || null
      }
    }
  } catch {
    // Not a valid YAML: the doc is still readable, only its title comes from elsewhere
  }
  return null
}

export function parseDoc(content: string): ParsedDoc {
  const md = stripFrontMatter(content)
  const frontMatter = content.slice(0, content.length - md.length)
  return {
    md,
    title: frontMatter === '' ? null : titleOf(frontMatter),
    refs: extractRefs(md),
  }
}
