import { describe, expect, it } from 'vitest'
import { withDocHrefs } from './doc-links'

describe('withDocHrefs', () => {
  it('gives the links to docs their URL, and leaves the others', () => {
    const html = '<p><a data-likec4-doc="docs%2Fa%20%26%20b.md">A</a> <a href="https://likec4.dev">B</a></p>'
    expect(withDocHrefs(html, id => `/next/?tab=1&doc=${id}"`)).toBe(
      '<p><a data-likec4-doc="docs%2Fa%20%26%20b.md" href="/next/?tab=1&amp;doc=docs/a &amp; b.md&quot;">A</a> '
        + '<a href="https://likec4.dev">B</a></p>',
    )
  })
})
