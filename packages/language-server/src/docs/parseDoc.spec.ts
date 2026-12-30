import { describe, it } from 'vitest'
import { parseDoc } from './parseDoc'

describe('parseDoc', () => {
  it('takes the title from the front matter and removes it from the text', ({ expect }) => {
    expect(parseDoc(`---\ntitle: 'Payments: how'\ntags: [a]\n---\n# Heading\n`)).toMatchObject({
      title: 'Payments: how',
      md: '# Heading\n',
    })
    expect(parseDoc(`\uFEFF---\r\ntitle: Payments\r\n...\r\nText`)).toMatchObject({ title: 'Payments', md: 'Text' })
    expect(parseDoc(`---\ntitle: 2026\n---\n`).title).toBe('2026')
  })

  it('has no title without one in the front matter', ({ expect }) => {
    expect(parseDoc('# Heading').title).toBeNull()
    expect(parseDoc(`---\ntags: [a]\n---\n# Heading`).title).toBeNull()
    expect(parseDoc(`---\ntitle: ''\n---\n# Heading`).title).toBeNull()
    expect(parseDoc(`---\ntitle: [a, b]\n---\n# Heading`).title).toBeNull()
  })

  it('reads the text when the front matter is not valid', ({ expect }) => {
    expect(parseDoc(`---\ntitle: "open\nfoo: [\n---\nText`)).toMatchObject({ title: null, md: 'Text' })
  })

  it('has offsets of the links in the text without the front matter', ({ expect }) => {
    const { md, refs } = parseDoc(`---\ntitle: A\n---\nCalls [[cloud.api|API]]`)
    expect(refs).toHaveLength(1)
    expect(md.slice(refs[0]!.range.start, refs[0]!.range.end)).toBe('[[cloud.api|API]]')
  })
})
