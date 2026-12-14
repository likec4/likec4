import { describe, it } from 'vitest'
import { stripFrontMatter } from './stripFrontMatter'

describe('stripFrontMatter', () => {
  it('removes the front matter at the start of the file', ({ expect }) => {
    expect(stripFrontMatter('---\ntitle: A\ntags: [b]\n---\n# Title\n\nText')).toBe('# Title\n\nText')
  })

  it('removes an empty front matter', ({ expect }) => {
    expect(stripFrontMatter('---\n---\n# Title')).toBe('# Title')
  })

  it('accepts `...` as the closing line', ({ expect }) => {
    expect(stripFrontMatter('---\ntitle: A\n...\n# Title')).toBe('# Title')
  })

  it('removes a front matter that ends the file', ({ expect }) => {
    expect(stripFrontMatter('---\ntitle: A\n---')).toBe('')
  })

  it('handles CRLF line endings', ({ expect }) => {
    expect(stripFrontMatter('---\r\ntitle: A\r\n---\r\n# Title\r\n')).toBe('# Title\r\n')
  })

  it('handles a BOM before the front matter', ({ expect }) => {
    expect(stripFrontMatter('\uFEFF---\ntitle: A\n---\n# Title')).toBe('# Title')
  })

  it('keeps the file without front matter as it is', ({ expect }) => {
    const md = '# Title\n\nSome **markdown**\n'
    expect(stripFrontMatter(md)).toBe(md)
  })

  it('keeps a `---` that is not on the first line (horizontal rule)', ({ expect }) => {
    const md = '# Title\n\n---\n\nText\n\n---\n'
    expect(stripFrontMatter(md)).toBe(md)
    const withBlank = '\n---\ntitle: A\n---\nText'
    expect(stripFrontMatter(withBlank)).toBe(withBlank)
  })

  it('keeps a front matter that is not closed', ({ expect }) => {
    const md = '---\ntitle: A\n\nText without closing line\n'
    expect(stripFrontMatter(md)).toBe(md)
  })

  it('keeps a first line that only starts with `---`', ({ expect }) => {
    const md = '--- not a fence\ntitle: A\n---\nText'
    expect(stripFrontMatter(md)).toBe(md)
  })

  it('treats Markdown between two `---` lines at the start as a front matter, like gray-matter', ({ expect }) => {
    expect(stripFrontMatter('---\n# a\n---\nT')).toBe('T')
  })
})
