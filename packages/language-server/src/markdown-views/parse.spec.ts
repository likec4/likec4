import { describe, expect, it } from 'vitest'
import { md, parse } from './__test__/helpers'
import { viewIdFromUri } from './parse'
import { parseMarkdownView } from './index'

/**
 * Diagnostics without messages
 */
function problems(text: string, uri?: string) {
  return parse(text, uri).diagnostics().map(({ severity, code, text }) => ({ severity, code, text }))
}

describe('parseMarkdownView', () => {
  describe('view frontmatter and id', () => {
    it('parses all keys', () => {
      const { view, diagnostics } = parse(md(
        '---',
        'id: my-view',
        'variant: sequence',
        'tags: [a, "#b", a]',
        'order: 2',
        'links:',
        '  - https://a.example',
        '  - { url: https://b.example, title: B }',
        'routing: ortho',
        '---',
      ))
      expect(diagnostics()).toEqual([])
      expect(view).toEqual({
        _type: 'dynamic',
        id: 'my-view',
        title: null,
        description: null,
        order: 2,
        routing: 'ortho',
        tags: ['a', 'b'],
        links: [{ url: 'https://a.example' }, { title: 'B', url: 'https://b.example' }],
        steps: [],
        rules: [],
        variant: 'sequence',
      })
    })

    it('takes id from the file name', () => {
      expect(parse('# Title').view?.id).toBe('checkout')
      expect(parse('# Title', 'file:///a/b/Order_Flow.C4.MD').view?.id).toBe('Order_Flow')
      expect(parse('', 'file:///a/b/my%2Dview.c4.md').view?.id).toBe('my-view')
      expect(viewIdFromUri('C:\\views\\x.c4.md')).toBe('x')
    })

    it('id from frontmatter wins over the file name', () => {
      const { view, doc, slice } = parse(md('---', 'id: "other"', '---', '# Title'))
      expect(view?.id).toBe('other')
      expect(slice(doc.idRange)).toBe('other')
    })

    it('idRange is the H1 if there is no id in frontmatter, otherwise the first line', () => {
      const withH1 = parse(md('---', 'variant: diagram', '---', '', '# Title [[a]]', 'text'))
      expect(withH1.slice(withH1.doc.idRange)).toBe('# Title [[a]]')
      const noH1 = parse(md('first line', '', 'second'))
      expect(noH1.slice(noH1.doc.idRange)).toBe('first line')
      expect(parse('').doc.idRange).toEqual({ start: 0, end: 0 })
    })

    it('reports invalid id from frontmatter', () => {
      const { view, diagnostics } = parse(md('---', 'id: 1bad id', '---'))
      expect(view).toBeNull()
      expect(diagnostics()).toEqual([
        { severity: 'error', code: 'invalid-view-id', message: 'Invalid view id "1bad id"', text: '1bad id' },
      ])
    })

    it('reports invalid id from the file name at the H1', () => {
      expect(problems('# My view', 'file:///views/1-view.c4.md')).toEqual([
        { severity: 'error', code: 'invalid-view-id', text: '# My view' },
      ])
      expect(problems('some text', 'file:///views/my%20view.c4.md')).toEqual([
        { severity: 'error', code: 'invalid-view-id', text: 'some text' },
      ])
    })

    it('reports unknown keys and invalid values', () => {
      expect(problems(md(
        '---',
        'title: nope',
        'variant: table',
        'routing: curved',
        'order: first',
        'tags: [ok, "with space"]',
        'links: [{ href: x }]',
        '---',
      ))).toEqual([
        { severity: 'error', code: 'unknown-key', text: 'title' },
        { severity: 'error', code: 'invalid-value', text: 'table' },
        { severity: 'error', code: 'invalid-value', text: 'curved' },
        { severity: 'error', code: 'invalid-value', text: 'first' },
        { severity: 'error', code: 'invalid-value', text: '"with space"' },
        { severity: 'error', code: 'invalid-value', text: '{ href: x }' },
      ])
    })

    it('structural keys in the view frontmatter have a hint', () => {
      const { diagnostics } = parse(md('---', 'opt: x', '---', '## [[a]] -> [[b]]'))
      expect(diagnostics()).toEqual([{
        severity: 'error',
        code: 'unknown-key',
        message: expect.stringContaining('add a heading or text before the structural frontmatter'),
        text: 'opt',
      }])
    })

    it('reports YAML syntax errors', () => {
      const { view, diagnostics } = parse(md('---', 'id: a', 'id: b', '---'))
      expect(diagnostics()).toEqual([
        { severity: 'error', code: 'yaml-syntax', message: 'Invalid YAML: Map keys must be unique', text: 'i' },
      ])
      // falls back to the file name
      expect(view?.id).toBe('checkout')
    })

    it('reports non-map frontmatter', () => {
      expect(problems(md('---', '- a', '- b', '---'))).toEqual([
        { severity: 'error', code: 'invalid-yaml', text: '- a\n- b\n' },
      ])
    })

    it('reports unclosed view frontmatter', () => {
      const { view, diagnostics } = parse(md('---', 'id: x', '', '# Title'))
      expect(diagnostics()).toEqual([
        expect.objectContaining({ severity: 'error', code: 'unclosed-frontmatter', text: '---' }),
      ])
      expect(view?.title).toBe('Title')
    })

    it('view frontmatter only on the first line', () => {
      const { view } = parse(md('', '---', 'id: x', '---'))
      expect(view?.id).toBe('checkout')
    })
  })

  describe('title and description', () => {
    it('H1 is the title (plain text, refs as target or label)', () => {
      const { view } = parse(md('# The **[[shop.api]]** and [[a|Alpha]] `code`', '', 'Description'))
      expect(view?.title).toBe('The shop.api and Alpha code')
      expect(view?.description).toEqual({ md: 'Description' })
    })

    it('description is Markdown between H1 and the first step, trailing --- trimmed', () => {
      const { view } = parse(md(
        '# Title',
        '',
        'Para one with [[a.b]].',
        '',
        '### Sub',
        '',
        '- item',
        '',
        '---',
        '',
        '## [[a]] -> [[b]]',
      ))
      expect(view?.description).toEqual({ md: 'Para one with [[a.b]].\n\n### Sub\n\n- item' })
    })

    it('description ends at structural frontmatter', () => {
      const { view } = parse(md(
        '# Title',
        'Desc',
        '---',
        'opt:',
        '---',
        'prose',
        '## [[a]] -> [[b]]',
        '---',
        'end: opt',
        '---',
      ))
      expect(view?.description).toEqual({ md: 'Desc' })
    })

    it('without H1, description starts after the view frontmatter', () => {
      const { view } = parse(md('---', 'id: v', '---', '', 'Just text', '', '## [[a]] -> [[b]]'))
      expect(view?.title).toBeNull()
      expect(view?.description).toEqual({ md: 'Just text' })
    })

    it('text before H1 is not part of the description', () => {
      const { view, refs } = parse(md('Intro [[x]]', '', '# Title', '', 'Desc'))
      expect(view?.title).toBe('Title')
      expect(view?.description).toEqual({ md: 'Desc' })
      expect(refs()).toMatchObject([{ target: 'x', context: 'prose' }])
    })

    it('empty description is null', () => {
      expect(parse(md('# Title', '', '---', '', '## [[a]] -> [[b]]')).view?.description).toBeNull()
      expect(parse('').view).toMatchObject({ title: null, description: null, steps: [] })
    })

    it('warns about other H1 headings', () => {
      const text = md('# Title', '# Second', '## [[a]] -> [[b]]', '# In notes')
      expect(problems(text)).toEqual([
        { severity: 'warning', code: 'extra-h1', text: '# Second' },
        { severity: 'warning', code: 'extra-h1', text: '# In notes' },
      ])
      const { view } = parse(text)
      expect(view?.title).toBe('Title')
      expect(view?.description).toEqual({ md: '# Second' })
      expect(view?.steps).toMatchObject([{ notes: { md: '# In notes' } }])
    })

    it('H1 after the first step is not the title', () => {
      const text = md('## [[a]] -> [[b]]', '', '# Late title')
      expect(parse(text).view?.title).toBeNull()
      expect(problems(text)).toEqual([{ severity: 'warning', code: 'extra-h1', text: '# Late title' }])
    })
  })

  describe('steps', () => {
    it('parses forward step', () => {
      const { view, diagnostics } = parse('## [[shop.customer]] -> [[shop.web]]: Opens cart')
      expect(diagnostics()).toEqual([])
      expect(view?.steps).toEqual([
        { source: 'shop.customer', target: 'shop.web', title: 'Opens cart', astPath: '/steps@0' },
      ])
    })

    it('parses backward step (swaps source and target)', () => {
      const { view, refs } = parse('## [[shop.api]] <- [[shop.payments]]: Declined')
      expect(view?.steps).toEqual([
        { source: 'shop.payments', target: 'shop.api', title: 'Declined', isBackward: true, astPath: '/steps@0' },
      ])
      // contexts follow the step, not the written order
      expect(refs()).toMatchObject([
        { target: 'shop.api', context: 'step-target' },
        { target: 'shop.payments', context: 'step-source' },
      ])
    })

    it('title is optional, label is ignored, extra spaces allowed', () => {
      const { view } = parse(md(
        '##   [[a|Alpha]]->[[b]]  ',
        '## [[a]]   <-   [[b|Beta]]   :   ',
        '## [[a]] -> [[b]]: Title with: colon and [[c|C]] ##',
      ))
      expect(view?.steps).toEqual([
        { source: 'a', target: 'b', astPath: '/steps@0' },
        { source: 'b', target: 'a', isBackward: true, astPath: '/steps@1' },
        { source: 'a', target: 'b', title: 'Title with: colon and C', astPath: '/steps@2' },
      ])
    })

    it('self-step is allowed', () => {
      expect(parse('## [[a]] -> [[a]]').view?.steps).toEqual([{ source: 'a', target: 'a', astPath: '/steps@0' }])
    })

    it('parses step properties from the first yaml fence', () => {
      const { view, diagnostics, slice, doc } = parse(md(
        '## [[a]] -> [[b]]',
        '',
        '```yaml',
        'title: From props',
        'technology: gRPC',
        'description: Calls **[[b]]**',
        'kind: async',
        'color: red',
        'line: dotted',
        'head: diamond',
        'tail: odot',
        'navigateTo: other',
        '```',
      ))
      expect(diagnostics()).toEqual([])
      expect(view?.steps).toEqual([{
        source: 'a',
        target: 'b',
        title: 'From props',
        technology: 'gRPC',
        description: { md: 'Calls **[[b]]**' },
        kind: 'async',
        color: 'red',
        line: 'dotted',
        head: 'diamond',
        tail: 'odot',
        navigateTo: 'other',
        astPath: '/steps@0',
      }])
      expect(doc.refs.map(r => [r.context, slice(r.range), slice(r.fullRange)])).toEqual([
        ['step-source', 'a', '[[a]]'],
        ['step-target', 'b', '[[b]]'],
        ['step-props', 'b', '[[b]]'],
        ['step-props', 'other', 'other'],
      ])
    })

    it('heading title wins over props title', () => {
      const { view } = parse(md('## [[a]] -> [[b]]: Heading', '```yaml', 'title: Props', '```'))
      expect(view?.steps[0]?.title).toBe('Heading')
    })

    it('reports unknown and invalid step properties', () => {
      expect(problems(md(
        '## [[a]] -> [[b]]',
        '```yaml',
        'label: x',
        'line: wavy',
        'head: arrow',
        'title: [a, b]',
        'navigateTo: "v"',
        '```',
      ))).toEqual([
        { severity: 'error', code: 'unknown-key', text: 'label' },
        { severity: 'error', code: 'invalid-value', text: 'wavy' },
        { severity: 'error', code: 'invalid-value', text: 'arrow' },
        { severity: 'error', code: 'invalid-value', text: '[a, b]' },
      ])
    })

    it('reports YAML errors in step properties', () => {
      expect(problems(md('## [[a]] -> [[b]]', '```yaml', 'title: [', '```'))).toMatchObject([
        { severity: 'error', code: 'yaml-syntax' },
      ])
    })

    it('yaml fence that is not the first block is notes', () => {
      const { view } = parse(md('## [[a]] -> [[b]]', '', 'Text', '', '```yaml', 'title: x', '```'))
      expect(view?.steps).toEqual([{
        source: 'a',
        target: 'b',
        notes: { md: 'Text\n\n```yaml\ntitle: x\n```' },
        astPath: '/steps@0',
      }])
    })

    it('other fences right after the heading are notes', () => {
      const { view } = parse(md('## [[a]] -> [[b]]', '```json', '{}', '```'))
      expect(view?.steps[0]?.notes).toEqual({ md: '```json\n{}\n```' })
    })

    it('notes end at the next H2 or structural frontmatter, trailing --- trimmed', () => {
      const { view } = parse(md(
        '## [[a]] -> [[b]]',
        '',
        'Notes of the first',
        '',
        '### H3 is prose',
        '',
        '> [!NOTE]',
        '> quote',
        '',
        '---',
        '',
        '## [[b]] -> [[c]]',
        'Second notes',
        '',
        '***',
        '---',
        'opt:',
        '---',
        '## [[c]] -> [[d]]',
        '---',
        'end: opt',
        '---',
        '## [[d]] -> [[e]]',
        '',
        '---',
        '',
      ))
      expect(view?.steps).toMatchObject([
        { notes: { md: 'Notes of the first\n\n### H3 is prose\n\n> [!NOTE]\n> quote' } },
        { notes: { md: 'Second notes' } },
        { _type: 'opt', steps: [{ source: 'c', target: 'd' }] },
        { source: 'd', target: 'e' },
      ])
      expect(view?.steps[2]?.steps?.[0]).not.toHaveProperty('notes')
      expect(view?.steps[3]).not.toHaveProperty('notes')
    })

    it('H2 inside lists and quotes is notes', () => {
      const { view, diagnostics } = parse(md('## [[a]] -> [[b]]', '', '> ## Quoted', '', '- ## Listed'))
      expect(diagnostics()).toEqual([])
      expect(view?.steps[0]?.notes).toEqual({ md: '> ## Quoted\n\n- ## Listed' })
    })

    it('handles CRLF', () => {
      const text =
        '---\r\nid: crlf\r\n---\r\n# Title\r\n\r\n## [[a]] -> [[b]]: T\r\n```yaml\r\ntechnology: x\r\n```\r\nNotes\r\n---\r\nopt: o\r\n---\r\n## [[b]] -> [[c]]\r\n---\r\nend: opt\r\n---\r\n'
      const { view, diagnostics, steps } = parse(text)
      expect(diagnostics()).toEqual([])
      expect(view).toMatchObject({
        id: 'crlf',
        title: 'Title',
        steps: [
          { source: 'a', target: 'b', title: 'T', technology: 'x', notes: { md: 'Notes' } },
          { _type: 'opt', title: 'o', steps: [{ source: 'b', target: 'c' }] },
        ],
      })
      expect(steps().map(s => s.heading)).toEqual(['## [[a]] -> [[b]]: T', '## [[b]] -> [[c]]'])
    })

    describe('invalid headings', () => {
      it.each([
        ['plain text', '## Overview', 'invalid-step-heading', '## Overview'],
        ['text before ref', '## Step 1: [[a]] -> [[b]]', 'invalid-step-heading', '## Step 1: [[a]] -> [[b]]'],
        ['missing target', '## [[a]] ->', 'invalid-step-heading', '## [[a]] ->'],
        ['empty', '##', 'invalid-step-heading', '##'],
        ['kind in heading', '## [[a]] -[async]-> [[b]]', 'invalid-step-heading', ' -[async]-> '],
        ['no arrow', '## [[a]] [[b]]', 'invalid-step-heading', ' '],
        ['view ref', '## [[view:x]] -> [[b]]', 'invalid-step-heading', '[[view:x]]'],
        ['chain', '## [[a]] -> [[b]] -> [[c]]', 'step-chain', ' -> [[c]]'],
        ['backward chain', '## [[a]] <- [[b]] <- [[c]]: t', 'step-chain', ' <- [[c]]'],
        ['text after target', '## [[a]] -> [[b]] title', 'invalid-step-heading', ' title'],
      ])('%s', (_, heading, code, text) => {
        const { view } = parse(md(heading, '', 'notes [[x]]'))
        expect(problems(md(heading, '', 'notes [[x]]'))).toEqual([{ severity: 'error', code, text }])
        expect(view?.steps).toEqual([])
      })

      it('content after invalid heading is not attached to the previous step', () => {
        const { view, refs } = parse(md('## [[a]] -> [[b]]', 'notes', '## Bad', 'after [[x]]'))
        expect(view?.steps).toEqual([{ source: 'a', target: 'b', notes: { md: 'notes' }, astPath: '/steps@0' }])
        expect(refs()).toContainEqual(expect.objectContaining({ target: 'x', context: 'prose' }))
      })

      it('hints about setext headings', () => {
        const { diagnostics } = parse(md('## [[a]] -> [[b]]', 'Some notes', '---', '', 'more'))
        expect(diagnostics()).toEqual([{
          severity: 'error',
          code: 'invalid-step-heading',
          message: expect.stringContaining('add a blank line before "---"'),
          text: 'Some notes\n---',
        }])
      })
    })
  })

  describe('structural frontmatter', () => {
    const steps = (text: string) => parse(text).view?.steps

    it('parses par/parallel, opt, loop, break', () => {
      const text = md(
        '# T',
        '---',
        'par: P',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'end: par',
        'parallel:',
        '---',
        '## [[a]] -> [[c]]',
        '---',
        'end: parallel',
        'opt: O',
        '---',
        '## [[a]] -> [[d]]',
        '---',
        'end: opt',
        'loop: 3 times',
        '---',
        '## [[a]] -> [[e]]',
        '---',
        'end: loop',
        'break: 42',
        '---',
        '## [[a]] -> [[f]]',
        '---',
        'end: break',
        '---',
      )
      expect(parse(text).diagnostics()).toEqual([])
      expect(steps(text)).toEqual([
        { _type: 'par', title: 'P', steps: [{ source: 'a', target: 'b', astPath: '/steps@0/steps@0' }] },
        { _type: 'par', steps: [{ source: 'a', target: 'c', astPath: '/steps@1/steps@0' }] },
        { _type: 'opt', title: 'O', steps: [{ source: 'a', target: 'd', astPath: '/steps@2/steps@0' }] },
        { _type: 'loop', title: '3 times', steps: [{ source: 'a', target: 'e', astPath: '/steps@3/steps@0' }] },
        { _type: 'break', title: '42', steps: [{ source: 'a', target: 'f', astPath: '/steps@4/steps@0' }] },
      ])
    })

    it('parses alt with when/if/else and nested blocks', () => {
      const text = md(
        '## [[x]] -> [[y]]',
        '---',
        'alt: Outer',
        'when: First',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'alt:',
        'if: Inner',
        '---',
        '## [[b]] -> [[c]]',
        '---',
        'else:',
        '---',
        '## [[b]] -> [[d]]',
        '---',
        'end: alt',
        '---',
        '## [[a]] -> [[e]]',
        '---',
        'else: Otherwise',
        '---',
        '## [[a]] -> [[f]]',
        '---',
        'end: alt',
        '---',
      )
      expect(parse(text).diagnostics()).toEqual([])
      expect(steps(text)).toMatchInlineSnapshot(`
        [
          {
            "astPath": "/steps@0",
            "source": "x",
            "target": "y",
          },
          {
            "_type": "alt",
            "branches": [
              {
                "_type": "when",
                "steps": [
                  {
                    "astPath": "/steps@1/branches@0/steps@0",
                    "source": "a",
                    "target": "b",
                  },
                  {
                    "_type": "alt",
                    "branches": [
                      {
                        "_type": "if",
                        "steps": [
                          {
                            "astPath": "/steps@1/branches@0/steps@1/branches@0/steps@0",
                            "source": "b",
                            "target": "c",
                          },
                        ],
                        "title": "Inner",
                      },
                      {
                        "_type": "else",
                        "steps": [
                          {
                            "astPath": "/steps@1/branches@0/steps@1/branches@1/steps@0",
                            "source": "b",
                            "target": "d",
                          },
                        ],
                      },
                    ],
                  },
                  {
                    "astPath": "/steps@1/branches@0/steps@2",
                    "source": "a",
                    "target": "e",
                  },
                ],
                "title": "First",
              },
              {
                "_type": "else",
                "steps": [
                  {
                    "astPath": "/steps@1/branches@1/steps@0",
                    "source": "a",
                    "target": "f",
                  },
                ],
                "title": "Otherwise",
              },
            ],
            "title": "Outer",
          },
        ]
      `)
    })

    it('parses try/catch/finally', () => {
      const text = md(
        '# T',
        '---',
        'try: Attempt',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'catch: Failure',
        '---',
        '## [[a]] -> [[c]]',
        '---',
        'finally:',
        '---',
        '## [[a]] -> [[d]]',
        '---',
        'end: try',
        '---',
        '---',
        'try:',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'finally: Cleanup',
        '---',
        '## [[a]] -> [[d]]',
        '---',
        'end: try',
        '---',
      )
      expect(parse(text).diagnostics()).toEqual([])
      expect(steps(text)).toEqual([
        {
          _type: 'try',
          try: { title: 'Attempt', steps: [{ source: 'a', target: 'b', astPath: '/steps@0/try/steps@0' }] },
          catch: { title: 'Failure', steps: [{ source: 'a', target: 'c', astPath: '/steps@0/catch/steps@0' }] },
          finally: { steps: [{ source: 'a', target: 'd', astPath: '/steps@0/finally/steps@0' }] },
        },
        {
          _type: 'try',
          try: { steps: [{ source: 'a', target: 'b', astPath: '/steps@1/try/steps@0' }] },
          finally: { title: 'Cleanup', steps: [{ source: 'a', target: 'd', astPath: '/steps@1/finally/steps@0' }] },
        },
      ])
    })

    it('closes several blocks with end: [a, b], innermost first', () => {
      const text = md(
        '# T',
        '---',
        'alt:',
        'when: w',
        'par:',
        '---',
        '## [[a]] -> [[b]]',
        '## [[a]] -> [[c]]',
        '---',
        'end: [par, alt]',
        '---',
        '## [[a]] -> [[d]]',
      )
      expect(parse(text).diagnostics()).toEqual([])
      expect(steps(text)).toEqual([
        {
          _type: 'alt',
          branches: [{
            _type: 'when',
            title: 'w',
            steps: [{
              _type: 'par',
              steps: [
                { source: 'a', target: 'b', astPath: '/steps@0/branches@0/steps@0/steps@0' },
                { source: 'a', target: 'c', astPath: '/steps@0/branches@0/steps@0/steps@1' },
              ],
            }],
          }],
        },
        { source: 'a', target: 'd', astPath: '/steps@1' },
      ])
    })

    it('end as a block list', () => {
      const text = md(
        '# T',
        '---',
        'opt:',
        'loop:',
        '---',
        '## [[a]] -> [[b]]',
        '---',
        'end:',
        '  - loop',
        '  - opt',
        '---',
      )
      expect(parse(text).diagnostics()).toEqual([])
      expect(steps(text)).toMatchObject([{ _type: 'opt', steps: [{ _type: 'loop' }] }])
    })

    it('prose after structural frontmatter is ignored', () => {
      const { view, refs } = parse(md(
        '# T',
        '---',
        'opt:',
        '---',
        'Some prose [[p]]',
        '## [[a]] -> [[b]]',
        '---',
        'end: opt',
        '---',
        'More prose',
      ))
      expect(view?.steps).toEqual([{
        _type: 'opt',
        steps: [{ source: 'a', target: 'b', astPath: '/steps@0/steps@0' }],
      }])
      expect(refs()).toMatchObject([{ target: 'p', context: 'prose' }, {}, {}])
    })

    it('bare --- is a horizontal rule', () => {
      const text = md(
        '## [[a]] -> [[b]]',
        '',
        'Notes',
        '',
        '---',
        '',
        'opt: not a key',
        '',
        '---',
        'just: text',
        'without closing',
        '',
      )
      const { view, diagnostics } = parse(text)
      expect(diagnostics()).toEqual([])
      expect(view?.steps[0]?.notes).toEqual({
        md: 'Notes\n\n---\n\nopt: not a key\n\n---\njust: text\nwithout closing',
      })
    })

    it('warns about structural frontmatter without closing ---', () => {
      expect(problems(md('## [[a]] -> [[b]]', '', '---', 'end: alt', '', 'text'))).toEqual([
        { severity: 'warning', code: 'unclosed-frontmatter', text: '---\nend: alt' },
      ])
    })

    it('ignores --- inside code fences', () => {
      const { view, diagnostics } = parse(md(
        '## [[a]] -> [[b]]',
        '````md',
        '---',
        'opt: x',
        '---',
        '```',
        '---',
        '```',
        '````',
      ))
      expect(diagnostics()).toEqual([])
      expect(view?.steps).toMatchObject([{ notes: { md: '````md\n---\nopt: x\n---\n```\n---\n```\n````' } }])
    })

    describe('errors', () => {
      it('unknown key', () => {
        expect(problems(md('# T', '---', 'opt:', 'switch: x', '---', '## [[a]] -> [[b]]', '---', 'end: opt', '---')))
          .toEqual([{ severity: 'error', code: 'unknown-key', text: 'switch' }])
      })

      it('invalid title', () => {
        expect(problems(md('# T', '---', 'opt: { a: 1 }', '---', '## [[a]] -> [[b]]', '---', 'end: opt', '---')))
          .toEqual([{ severity: 'error', code: 'invalid-value', text: '{ a: 1 }' }])
      })

      it('YAML syntax error', () => {
        expect(problems(md('# T', '---', 'opt: [', '---'))).toMatchObject([{ severity: 'error', code: 'yaml-syntax' }])
      })

      it('unclosed block (end is mandatory at the end of file)', () => {
        const text = md('# T', '---', 'opt: o', 'loop: l', '---', '## [[a]] -> [[b]]')
        expect(problems(text)).toEqual([
          { severity: 'error', code: 'unclosed-block', text: 'loop' },
          { severity: 'error', code: 'unclosed-block', text: 'opt' },
        ])
        // still produces the steps
        expect(steps(text)).toMatchObject([{ _type: 'opt', steps: [{ _type: 'loop', steps: [{ source: 'a' }] }] }])
      })

      it('nested par', () => {
        const text = md(
          '# T',
          '---',
          'par:',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'parallel:',
          '---',
          '## [[a]] -> [[c]]',
          '---',
          'end: [par, par]',
          '---',
        )
        expect(problems(text)).toEqual([{ severity: 'error', code: 'nested-parallel', text: 'parallel' }])
        expect(steps(text)).toEqual([{
          _type: 'par',
          steps: [{ source: 'a', target: 'b', astPath: '/steps@0/steps@0' }],
        }])
        expect(parse(text).steps().map(s => s.astPath)).toEqual(['/steps@0/steps@0'])
      })

      it('same key twice in one frontmatter is a YAML error', () => {
        expect(problems(md('# T', '---', 'par:', 'opt:', 'par:', '---'))).toContainEqual(
          { severity: 'error', code: 'yaml-syntax', text: 'par:' },
        )
      })

      it('par inside a block inside par is allowed', () => {
        const text = md(
          '# T',
          '---',
          'par:',
          'opt:',
          '---',
          '---',
          'par:',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'end: [par, opt, par]',
          '---',
        )
        expect(problems(text)).toEqual([])
      })

      it.each([
        ['when', md('# T', '---', 'when: x', '---', '## [[a]] -> [[b]]'), 'when'],
        ['else inside opt inside alt', md('# T', '---', 'alt:', 'when:', 'opt:', 'else:', '---'), 'else'],
        ['catch', md('# T', '---', 'catch: x', '---'), 'catch'],
        [
          'finally',
          md('# T', '---', 'opt:', 'finally:', '---', '## [[a]] -> [[b]]', '---', 'end: opt', '---'),
          'finally',
        ],
      ])('branch outside its block: %s', (_, text, key) => {
        expect(problems(text)).toContainEqual({ severity: 'error', code: 'branch-outside-block', text: key })
      })

      it('catch/finally order', () => {
        const text = md(
          '# T',
          '---',
          'try:',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'finally:',
          '---',
          '## [[a]] -> [[c]]',
          '---',
          'catch:',
          '---',
          '---',
          'end: try',
          '---',
        )
        expect(problems(text)).toEqual([{ severity: 'error', code: 'branch-outside-block', text: 'catch' }])
      })

      it('alt without branches', () => {
        expect(problems(md('# T', '---', 'alt: x', 'end: alt', '---'))).toEqual([
          { severity: 'error', code: 'alt-without-branches', text: 'alt' },
        ])
      })

      it('steps directly inside alt', () => {
        const text = md(
          '# T',
          '---',
          'alt:',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'when:',
          '---',
          '## [[a]] -> [[c]]',
          '---',
          'end: alt',
          '---',
        )
        expect(problems(text)).toEqual([
          { severity: 'error', code: 'step-outside-branch', text: '## [[a]] -> [[b]]' },
        ])
        expect(steps(text)).toEqual([{
          _type: 'alt',
          branches: [{ _type: 'when', steps: [{ source: 'a', target: 'c', astPath: '/steps@0/branches@0/steps@0' }] }],
        }])
      })

      it('blocks directly inside alt', () => {
        const text = md('# T', '---', 'alt:', 'opt:', '---', '## [[a]] -> [[b]]', '---', 'end: [opt, alt]', '---')
        expect(problems(text)).toEqual([
          { severity: 'error', code: 'branch-outside-block', text: 'opt' },
          { severity: 'error', code: 'alt-without-branches', text: 'alt' },
        ])
        expect(steps(text)).toEqual([])
        expect(parse(text).doc.steps).toEqual([])
      })

      it('empty block and empty branch', () => {
        expect(problems(md('# T', '---', 'opt: x', 'end: opt', '---'))).toEqual([
          { severity: 'error', code: 'empty-block', text: 'opt' },
        ])
        const text = md(
          '# T',
          '---',
          'alt:',
          'when: a',
          'else: b',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'end: alt',
          'try:',
          'catch:',
          '---',
          '## [[a]] -> [[b]]',
          '---',
          'end: try',
          '---',
        )
        expect(problems(text)).toEqual([
          { severity: 'error', code: 'empty-block', text: 'when' },
          { severity: 'error', code: 'empty-block', text: 'try' },
        ])
        expect(steps(text)).toEqual([{
          _type: 'alt',
          // empty branch is dropped, so astPath matches the index in the produced view
          branches: [{
            _type: 'else',
            title: 'b',
            steps: [{ source: 'a', target: 'b', astPath: '/steps@0/branches@0/steps@0' }],
          }],
        }])
      })

      it('does not cascade empty-block errors', () => {
        expect(problems(md('# T', '---', 'opt:', 'loop:', 'end: [loop, opt]', '---'))).toEqual([
          { severity: 'error', code: 'empty-block', text: 'loop' },
        ])
      })

      it('end mismatch', () => {
        const text = md('# T', '---', 'opt:', 'loop:', '---', '## [[a]] -> [[b]]', '---', 'end: [opt, loop]', '---')
        expect(problems(text)).toEqual([
          { severity: 'error', code: 'end-mismatch', text: 'opt' },
          { severity: 'error', code: 'unclosed-block', text: 'loop' },
          { severity: 'error', code: 'unclosed-block', text: 'opt' },
        ])
      })

      it('end without open block', () => {
        expect(problems(md('# T', '---', 'end: alt', '---'))).toEqual([
          { severity: 'error', code: 'nothing-to-close', text: 'alt' },
        ])
      })

      it('end without value', () => {
        expect(problems(md('# T', '---', 'opt:', '---', '## [[a]] -> [[b]]', '---', 'end:', '---'))).toEqual([
          { severity: 'error', code: 'end-mismatch', text: 'end' },
          { severity: 'error', code: 'unclosed-block', text: 'opt' },
        ])
      })
    })
  })

  describe('refs', () => {
    it('classifies refs by context', () => {
      const { refs } = parse(md(
        'before [[p.one]]',
        '# Title [[t]]',
        'desc [[d]] and [[view:v1|V]]',
        '## [[a]] -> [[b]]: with [[c]]',
        '```yaml',
        'description: see [[view:v2]]',
        '```',
        'notes [[n]] `[[not.ref]]`',
        '---',
        'opt:',
        '---',
        'prose [[p.two]]',
        '## [[a]] -> [[b]]',
        '---',
        'end: opt',
        '---',
        '[[deployment:x]]',
      ))
      expect(refs().map(r => [r.context, r.kind, r.text, r.full])).toEqual([
        ['prose', 'element', 'p.one', '[[p.one]]'],
        ['view-title', 'element', 't', '[[t]]'],
        ['view-description', 'element', 'd', '[[d]]'],
        ['view-description', 'view', 'v1', '[[view:v1|V]]'],
        ['step-source', 'element', 'a', '[[a]]'],
        ['step-target', 'element', 'b', '[[b]]'],
        ['step-props', 'element', 'c', '[[c]]'],
        ['step-props', 'view', 'v2', '[[view:v2]]'],
        ['step-notes', 'element', 'n', '[[n]]'],
        ['prose', 'element', 'p.two', '[[p.two]]'],
        ['step-source', 'element', 'a', '[[a]]'],
        ['step-target', 'element', 'b', '[[b]]'],
      ])
    })

    it('warns about unknown namespaces', () => {
      expect(problems('# T\n\n[[deployment:prod]]')).toEqual([
        { severity: 'warning', code: 'unknown-ref-namespace', text: '[[deployment:prod]]' },
      ])
    })

    it('navigateTo range is inside quotes', () => {
      const { refs } = parse(md('## [[a]] -> [[b]]', '```yaml', 'navigateTo: \'other\'', '```'))
      expect(refs()[2]).toEqual({ kind: 'view', context: 'step-props', target: 'other', text: 'other', full: 'other' })
    })
  })

  describe('step locations', () => {
    it('heading and section ranges', () => {
      const { steps } = parse(md(
        '## [[a]] -> [[b]]',
        '```yaml',
        'title: t',
        '```',
        '',
        '---',
        '## [[b]] -> [[c]]: notes',
        'Notes',
        '',
        '---',
        '',
        '---',
        'opt:',
        '---',
        '## [[c]] -> [[d]]',
        '',
        '---',
        'end: opt',
        '---',
      ))
      expect(steps()).toEqual([
        { astPath: '/steps@0', heading: '## [[a]] -> [[b]]', text: '## [[a]] -> [[b]]\n```yaml\ntitle: t\n```' },
        { astPath: '/steps@1', heading: '## [[b]] -> [[c]]: notes', text: '## [[b]] -> [[c]]: notes\nNotes' },
        { astPath: '/steps@2/steps@0', heading: '## [[c]] -> [[d]]', text: '## [[c]] -> [[d]]' },
      ])
    })
  })

  describe('robustness', () => {
    it.each([
      [''],
      ['---'],
      ['---\n---'],
      ['---\n---\n---\n---'],
      ['##'],
      ['## [[a]] ->'],
      ['```yaml\n'],
      ['## [[a]] -> [[b]]\n```yaml\n'],
      ['## [[a]] -> [[b]]\n```yaml\n: :\n```'],
      ['---\nend: [[a]]\n---'],
      ['\uFEFF---\nid: bom\n---\n# T'],
      ['---\nopt:\n---\n---\nalt:\n---\n---\nwhen:\n---'],
      ['[[a\n[[b]] ## [[c]]'],
    ])('never throws: %j', text => {
      expect(() => parseMarkdownView(text, 'file:///x.c4.md')).not.toThrow()
      const doc = parseMarkdownView(text, 'file:///x.c4.md')
      for (const d of doc.diagnostics) {
        expect(d.range.start).toBeGreaterThanOrEqual(0)
        expect(d.range.end).toBeGreaterThanOrEqual(d.range.start)
        expect(d.range.end).toBeLessThanOrEqual(text.length)
      }
    })

    it('BOM before view frontmatter', () => {
      expect(parse('\uFEFF---\nid: bom\n---\n# T').view?.id).toBe('bom')
    })
  })
})
