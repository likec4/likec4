import { type RichTextOrEmpty, isRichText } from '@likec4/core/types'
import { loadMarkdownToHtml } from '@likec4/core/utils'
import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { useEffect, useMemo } from 'react'

type MarkdownToHtml = Awaited<ReturnType<typeof loadMarkdownToHtml>>

const $markdownToHtml = /* @__PURE__ */ atom<{ render: MarkdownToHtml } | null>(null)

/**
 * Loads the highlighter of code blocks. After that code blocks are highlighted from the first render:
 * wait for it where there is no second one, as on a page that is captured as an image.
 */
export async function preloadCodeHighlighter(): Promise<void> {
  if ($markdownToHtml.get() === null) {
    const render = await loadMarkdownToHtml()
    $markdownToHtml.set({ render })
  }
}

/**
 * HTML of a rich text. If it has a code block in some language, the highlighter is loaded,
 * and the code is shown as plain text until then. HTML given directly is returned as is.
 */
export function useRichTextHtml(value: RichTextOrEmpty | { html: string }): string | null {
  const highlighter = useStore($markdownToHtml)
  const html = value.html
  const withCode = isRichText(value) && value.nonEmpty && value.isMarkdown && value.html.includes('class="language-')
    ? value
    : null
  const hasCode = withCode !== null

  useEffect(() => {
    if (hasCode) {
      preloadCodeHighlighter().catch(error => {
        console.error('Failed to load the highlighter of code blocks', error)
      })
    }
  }, [hasCode])

  return useMemo(
    () => withCode && highlighter ? withCode.renderHtml(highlighter.render) : html,
    [withCode, highlighter, html],
  )
}
