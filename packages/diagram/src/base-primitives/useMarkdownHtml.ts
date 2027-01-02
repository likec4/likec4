import type { RichTextOrEmpty } from '@likec4/core/types'
import { isRichText } from '@likec4/core/types'
import { markdownToHtml } from '@likec4/core/utils'
import { useMemo } from 'react'
import { useCustomization } from '../customization/customizable'

/**
 * Returns the HTML of a RichText value, applying `markdownToHtml` from UI customization when present.
 */
export function useMarkdownHtml(value: RichTextOrEmpty | { html: string }): string {
  const markdownToHtmlOverride = useCustomization()?.markdownToHtml
  const richText = isRichText(value) ? value : null
  const markdown = richText?.isMarkdown ? richText.md : null
  const resolve = richText?.resolveRef

  return useMemo(() => {
    if (markdown === null || !markdownToHtmlOverride) {
      return value.html ?? ''
    }
    return markdownToHtmlOverride(markdown, {
      render: (md, options) => markdownToHtml(md, resolve, options),
    })
  }, [value, markdown, resolve, markdownToHtmlOverride])
}
