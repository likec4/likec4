import { RichText } from '@likec4/core/types'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it } from 'vitest'
import { Markdown } from '../base-primitives/Markdown'
import { preloadCodeHighlighter } from './useRichTextHtml'

describe('useRichTextHtml', () => {
  const render = () => renderToStaticMarkup(<Markdown value={RichText.from({ md: '```ts\nconst a = 1\n```' })} />)

  it('highlights code from the first render after the highlighter is loaded', async ({ expect }) => {
    await preloadCodeHighlighter()
    expect(render()).toContain('<span class="token keyword">const</span>')
  })

  it('returns given HTML as it is', async ({ expect }) => {
    await preloadCodeHighlighter()
    const html = '<pre><code class="language-ts">const a = 1</code></pre>'
    expect(renderToStaticMarkup(<Markdown value={{ html }} />)).toContain(html)
  })
})
