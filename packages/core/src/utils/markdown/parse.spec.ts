import { describe, expect, it } from 'vitest'
import { parseMarkdown } from './parse'

describe('parseMarkdown', () => {
  it('returns mdast with positions', () => {
    const md = '# Title\n\n## [[a.b]] -> [[c]]\n\n```yaml\nk: v\n```\n'
    const root = parseMarkdown(md)
    expect(root.type).toBe('root')
    expect(root.children.map(n => n.type)).toEqual(['heading', 'heading', 'code'])
    const [h1, h2, code] = root.children
    expect(h1).toMatchObject({ depth: 1, position: { start: { offset: 0 }, end: { offset: 7 } } })
    expect(md.slice(h2?.position?.start.offset, h2?.position?.end.offset)).toBe('## [[a.b]] -> [[c]]')
    expect(code).toMatchObject({ lang: 'yaml', value: 'k: v' })
  })

  it('parses refs as likec4Ref nodes', () => {
    const root = parseMarkdown('see [[a.b|AB]]')
    expect(root.children[0]).toMatchObject({
      type: 'paragraph',
      children: [
        { type: 'text', value: 'see ' },
        { type: 'likec4Ref', value: 'AB', ref: { target: 'a.b', label: 'AB', range: { start: 4, end: 14 } } },
      ],
    })
  })
})
