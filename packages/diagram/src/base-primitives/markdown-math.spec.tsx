import { RichText } from '@likec4/core/types'
import { markdownToHtml } from '@likec4/core/utils'
import { MantineProvider } from '@mantine/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { katexFontsCss, katexRulesCss } from './katex-styles.generated'
import { Markdown } from './Markdown'
import { type TexRenderer, renderMarkdownMath } from './markdown-math'
import { renderTex } from './markdown-math-renderer'

describe('renderMarkdownMath', () => {
  it('should pass decoded TeX and display mode to the renderer', () => {
    const render = vi.fn<TexRenderer>(tex => `[${tex.length}]`)
    const html = markdownToHtml('$a < b & c$ and `$x$`\n\n$$\n\\frac{1}{2}\n$$')

    expect(renderMarkdownMath(html, render)).toBe('<p>[9] and <code>$x$</code></p>\n[11]')
    expect(render.mock.calls).toEqual([
      ['a < b & c', false],
      ['\\frac{1}{2}', true],
    ])
  })

  it('should render HTML of KaTeX', () => {
    const html = renderMarkdownMath(markdownToHtml('$x^2$\n\n$$\n\\frac{1}{2}\n$$'), renderTex)

    expect(html.match(/class="katex-html"/g)).toHaveLength(2)
    expect(html.match(/class="katex-display"/g)).toHaveLength(1)
    expect(html).toContain('mfrac')
    expect(html).not.toContain('language-math')
  })

  it('should not throw on invalid TeX and should escape it', () => {
    const html = renderTex('\\frac{<img src=x onerror=alert(1)>', false)
    expect(html).not.toContain('<img')
  })

  it('should not render links, images and styles from TeX', () => {
    expect(renderTex('\\href{javascript:alert(1)}{x}', false)).not.toMatch(/href=/)
    expect(renderTex('\\includegraphics{https://example.com/a.png}', false)).not.toMatch(/<img|src=/)
    expect(renderTex('\\htmlStyle{position:fixed}{x}', false)).not.toMatch(/style="[^"]*position/)
    expect(renderTex('\\text{<script>alert(1)</script>}', false)).not.toContain('<script')
  })
})

describe('styles of formulas', () => {
  it('should embed every font', () => {
    expect(katexFontsCss.match(/@font-face/g)).toHaveLength(20)
    expect(katexFontsCss.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(20)
    expect(katexFontsCss.match(/url\(/g)).toHaveLength(20)
  })

  it('should have fonts and rules separated', () => {
    expect(katexRulesCss).toContain('.katex-display')
    expect(katexRulesCss).not.toContain('@font-face')
    expect(katexRulesCss).not.toContain('url(')
  })
})

describe('Markdown', () => {
  it('should show TeX source until the renderer is loaded', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <Markdown value={RichText.from({ md: 'Energy $E$' })} />
      </MantineProvider>,
    )
    expect(html).toContain('<p>Energy <code class="language-math math-inline">E</code></p>')
  })
})
