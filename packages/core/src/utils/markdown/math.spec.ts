import { describe, expect, it } from 'vitest'
import { extractRefs } from './extract-refs'
import { markdownToHtml } from './to-html'
import { markdownToText } from './to-text'

const inline = (tex: string) => `<code class="language-math math-inline">${tex}</code>`
const display = (tex: string) => `<code class="language-math math-display">${tex}</code>`

describe('markdown math', () => {
  describe('inline', () => {
    it.each([
      ['$E = mc^2$', inline('E = mc^2')],
      ['where $x$, ($y$) and **$z$**.', `where ${inline('x')}, (${inline('y')}) and <strong>${inline('z')}</strong>.`],
      ['取$m$值', `取${inline('m')}值`],
      ['$x$-axis', `${inline('x')}-axis`],
      ['$a_1 * b_1 * c$', inline('a_1 * b_1 * c')],
      ['$\\frac{1}{2} \\{x\\}$', inline('\\frac{1}{2} \\{x\\}')],
      ['$a,\nb$', inline('a,\nb')],
      ['$a < b$', inline('a &#x3C; b')],
      ['pay $5 for $x$', `pay $5 for ${inline('x')}`],
    ])('should render %j', (md, expected) => {
      expect(markdownToHtml(md)).toBe(`<p>${expected}</p>`)
    })

    it('should render in lists and tables', () => {
      expect(markdownToHtml('- $x$')).toContain(`<li>${inline('x')}</li>`)
      expect(markdownToHtml('| A |\n| - |\n| $x$ |')).toContain(`<td>${inline('x')}</td>`)
    })
  })

  describe('display', () => {
    it.each([
      ['$$\nE = mc^2\n$$', display('E = mc^2')],
      ['$$\n\na\n\nb\n$$', display('a\n\nb')],
      ['$$E = mc^2$$', `<p>${display('E = mc^2')}</p>`],
      ['$$ E = mc^2 $$', `<p>${display('E = mc^2')}</p>`],
      ['$$a\n+ b$$', `<p>${display('a\n+ b')}</p>`],
      ['before\n$$\nx\n$$\nafter', `<p>before</p>\n${display('x')}\n<p>after</p>`],
      ['before\n$$ x $$\nafter', `<p>before\n${display('x')}\nafter</p>`],
      ['> $$\n> x\n> y\n> $$', `<blockquote>\n${display('x\ny')}\n</blockquote>`],
      ['- a\n\n  $$\n  x\n  $$\n- b', `<ul>\n<li>\n<p>a</p>\n${display('x')}\n</li>\n<li>\n<p>b</p>\n</li>\n</ul>`],
    ])('should render %j', (md, expected) => {
      expect(markdownToHtml(md)).toBe(expected)
    })
  })

  describe('dollars in text', () => {
    it.each([
      'costs $5',
      'from $5 to $10',
      '$5-$10',
      '$5/$10',
      'US$5, CA$7',
      '$HOME and $USER',
      '$HOME/$USER',
      '${HOST}:${PORT}',
      '$ x $',
      '$',
      '$$',
      '$$$',
      'plan $$ or $$$',
      'plan $$ and $$ again',
      '$$$ Expensive\nnext line',
    ])('should keep %j', md => {
      expect(markdownToHtml(md)).toBe(`<p>${md}</p>`)
      expect(markdownToText(md)).toBe(md)
    })

    it('should keep escaped dollars and dollars in code', () => {
      expect(markdownToHtml('\\$x\\$')).toBe('<p>$x$</p>')
      expect(markdownToHtml('`$x$`')).toBe('<p><code>$x$</code></p>')
      expect(markdownToHtml('```sh\necho $a $b$\n```')).not.toContain('language-math')
    })

    it('should keep the content after an unclosed block', () => {
      expect(markdownToHtml('$$\n\n# Title\n\n**a**')).toBe('<p>$$</p>\n<h1>Title</h1>\n<p><strong>a</strong></p>')
      expect(markdownToHtml('- $$\n- b\n\nc')).toBe('<ul>\n<li>$$</li>\n<li>b</li>\n</ul>\n<p>c</p>')
      expect(markdownToHtml('> $$\n> a\n\nb')).toBe('<blockquote>\n<p>$$\na</p>\n</blockquote>\n<p>b</p>')
    })
  })

  it('should escape TeX', () => {
    expect(markdownToHtml('$<img src=x onerror=alert(1)>$')).toBe(
      `<p>${inline('&#x3C;img src=x onerror=alert(1)>')}</p>`,
    )
  })

  it('should convert to TeX source in plain text', () => {
    expect(markdownToText('Mass $m$\n\n$$\nE = mc^2\n$$\n\nend')).toBe('Mass m\nE = mc^2\nend')
  })

  it('should not find refs in formulas', () => {
    expect(extractRefs('$x[[a]]$ and [[b]]\n\n$$\n[[c]]\n$$').map(r => r.target)).toEqual(['b'])
    expect(markdownToHtml('$x[[a]]$')).toBe(`<p>${inline('x[[a]]')}</p>`)
  })
})
