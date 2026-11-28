import { describe, it } from 'vitest'
import { findCompletionContext } from './context'

/**
 * Text with the cursor marked by `|`
 */
function at(textWithCursor: string) {
  const offset = textWithCursor.indexOf('|')
  if (offset < 0) {
    throw new Error('No cursor')
  }
  const text = textWithCursor.slice(0, offset) + textWithCursor.slice(offset + 1)
  return { text, offset, context: findCompletionContext(text, offset) }
}

describe('findCompletionContext', () => {
  describe('refs', () => {
    it('after [[ in a step heading', ({ expect }) => {
      const { context, offset } = at('# Title\n\n## [[cus|')
      expect(context).toEqual({
        kind: 'ref',
        ref: 'element',
        typed: 'cus',
        start: offset - 3,
        refStart: offset - 3,
        replaceEnd: offset,
        needsClosing: true,
      })
    })

    it('in the middle of a ref (replace mode, no closing)', ({ expect }) => {
      const { context, offset } = at('Notes [[shop.w|eb]] text')
      expect(context).toMatchObject({
        kind: 'ref',
        ref: 'element',
        typed: 'shop.w',
        replaceEnd: offset + 2,
        needsClosing: false,
      })
    })

    it('before a label', ({ expect }) => {
      const { context } = at('Notes [[shop|]] and [[a|label]]')
      expect(context).toMatchObject({ kind: 'ref', needsClosing: false })
      expect(at('Notes [[shop|label]]').context).toMatchObject({ kind: 'ref', typed: 'shop', needsClosing: false })
    })

    it('after [[view:', ({ expect }) => {
      const { context, offset } = at('See [[view:in|')
      expect(context).toMatchObject({
        kind: 'ref',
        ref: 'view',
        typed: 'in',
        start: offset - 2,
        refStart: offset - 7,
      })
    })

    it('unknown namespace: nothing', ({ expect }) => {
      expect(at('See [[foo:x|').context).toBeNull()
    })

    it('in the view description and in notes', ({ expect }) => {
      expect(at('# T\n\nDescription [[|').context).toMatchObject({ kind: 'ref', typed: '' })
      expect(at('# T\n\n## [[a]] -> [[b]]\n\nNotes [[sh|').context).toMatchObject({ kind: 'ref', typed: 'sh' })
    })

    it('in a step props value', ({ expect }) => {
      expect(at('## [[a]] -> [[b]]\n```yaml\ndescription: uses [[sh|\n```').context).toMatchObject({
        kind: 'ref',
        typed: 'sh',
      })
    })

    it('not in code', ({ expect }) => {
      expect(at('Text `[[sh|`').context).toBeNull()
      expect(at('```\n[[sh|\n```').context).toBeNull()
      expect(at('## [[a]] -> [[b]]\n\nNotes\n\n```yaml\n[[sh|\n```').context).toBeNull()
      expect(at('Escaped \\[[sh|').context).toBeNull()
    })
  })

  describe('view frontmatter', () => {
    it('keys, present keys excluded by the provider', ({ expect }) => {
      const { context, offset } = at('---\nid: checkout\nva|\n---\n# Title')
      expect(context).toEqual({
        kind: 'key',
        region: 'view',
        typed: 'va',
        start: offset - 2,
        replaceEnd: offset,
        withColon: true,
        present: ['id'],
        openBlocks: [],
      })
    })

    it('key on an empty line of an unclosed frontmatter', ({ expect }) => {
      expect(at('---\nid: x\n|').context).toMatchObject({ kind: 'key', region: 'view', typed: '' })
    })

    it('key before an existing colon', ({ expect }) => {
      expect(at('---\nvar|: diagram\n---').context).toMatchObject({ kind: 'key', withColon: false })
    })

    it('values', ({ expect }) => {
      const { context, offset } = at('---\nvariant: seq|\n---')
      expect(context).toEqual({
        kind: 'value',
        region: 'view',
        key: 'variant',
        typed: 'seq',
        start: offset - 3,
        replaceEnd: offset,
        needsSpace: false,
        openBlocks: [],
      })
      expect(at('---\nrouting:|\n---').context).toMatchObject({ kind: 'value', key: 'routing', needsSpace: true })
    })

    it('not on the delimiters', ({ expect }) => {
      expect(at('--|-\nid: x\n---').context).toBeNull()
      expect(at('---\nid: x\n---|').context).toBeNull()
    })
  })

  describe('step props', () => {
    it('keys in the first yaml fence after a step', ({ expect }) => {
      const { context } = at('## [[a]] -> [[b]]\n\n```yaml\ntitle: x\nco|\n```\n')
      expect(context).toMatchObject({ kind: 'key', region: 'props', typed: 'co', present: ['title'] })
    })

    it('keys in an unclosed fence', ({ expect }) => {
      expect(at('## [[a]] -> [[b]]\n```yaml\n|').context).toMatchObject({ kind: 'key', region: 'props' })
    })

    it('values', ({ expect }) => {
      expect(at('## [[a]] -> [[b]]\n```yaml\nline: da|\n```').context).toMatchObject({
        kind: 'value',
        region: 'props',
        key: 'line',
        typed: 'da',
      })
      expect(at('## [[a]] -> [[b]]\n```yaml\nnavigateTo: |\n```').context).toMatchObject({
        kind: 'value',
        key: 'navigateTo',
        typed: '',
        needsSpace: false,
      })
    })

    it('not a value that is free text', ({ expect }) => {
      expect(at('## [[a]] -> [[b]]\n```yaml\ntitle: Some ti|\n```').context).toBeNull()
    })

    it('a yaml fence that is not right after the heading is code', ({ expect }) => {
      expect(at('## [[a]] -> [[b]]\n\nNotes\n\n```yaml\nli|\n```').context).toBeNull()
      expect(at('# Title\n\n```yaml\nli|\n```').context).toBeNull()
    })
  })

  describe('structural frontmatter', () => {
    const steps = '# Title\n\n## [[a]] -> [[b]]\n\n'

    it('keys of a new block (not closed yet)', ({ expect }) => {
      expect(at(steps + '---\n|').context).toMatchObject({
        kind: 'key',
        region: 'structural',
        typed: '',
        openBlocks: [],
      })
      expect(at(steps + '---\npa|').context).toMatchObject({ kind: 'key', region: 'structural', typed: 'pa' })
    })

    it('keys inside a closed block', ({ expect }) => {
      expect(at(steps + '---\nalt: x\n|\n---\n').context).toMatchObject({
        kind: 'key',
        region: 'structural',
        openBlocks: [{ key: 'alt' }],
      })
    })

    it('open blocks, innermost first', ({ expect }) => {
      const text = [
        '# Title',
        '---',
        'par: x',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'alt: y',
        'when: z',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'end: |',
        '---',
      ].join('\n')
      expect(at(text).context).toMatchObject({
        kind: 'value',
        key: 'end',
        openBlocks: [{ key: 'alt' }, { key: 'par' }],
      })
    })

    it('closed blocks are not open', ({ expect }) => {
      const text = [
        '# Title',
        '---',
        'loop: a',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'end: loop',
        'opt: b',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'try:',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'end:',
        '  - try',
        '  - |',
      ].join('\n')
      expect(at(text).context).toMatchObject({
        kind: 'value',
        key: 'end',
        openBlocks: [{ key: 'opt' }],
      })
    })

    it('flow sequence of end', ({ expect }) => {
      const text =
        '# Title\n---\npar:\n---\n## [[a]] -> [[b]]\n---\nalt:\nif:\n---\n## [[a]] -> [[b]]\n---\nend: [alt, p|]\n---'
      expect(at(text).context).toMatchObject({
        kind: 'value',
        key: 'end',
        typed: 'p',
        openBlocks: [{ key: 'par' }],
      })
    })

    it('prose after a closed block is not a block', ({ expect }) => {
      expect(at(steps + '---\nopt:\n---\nSome|').context).toBeNull()
    })

    it('a horizontal rule followed by a blank line is not a block', ({ expect }) => {
      expect(at(steps + '---\n\nte|').context).toBeNull()
    })
  })

  it('nothing in prose', ({ expect }) => {
    expect(at('# Title\n\nSome te|xt').context).toBeNull()
    expect(at('# Title\n\nkey: |').context).toBeNull()
  })
})
