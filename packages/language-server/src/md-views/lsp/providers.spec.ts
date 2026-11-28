import type { CompletionItem, CompletionList, InsertReplaceEdit } from 'vscode-languageserver-types'
import stripIndent from 'strip-indent'
import { describe, it } from 'vitest'
import { TextDocument } from 'vscode-languageserver-textdocument'
import { createTestServices } from '../../test'
import { MarkdownViewCompletionProvider } from './MarkdownViewCompletionProvider'
import { MarkdownViewDefinitionProvider } from './MarkdownViewDefinitionProvider'
import { MarkdownViewHoverProvider } from './MarkdownViewHoverProvider'

const model = `
  specification {
    element actor
    element system
    element container
    relationship async
    relationship sync
    color brand #ff0000
  }
  model {
    customer = actor 'Customer'
    shop = system 'Shop' {
      web = container 'Web' {
        technology 'React'
        description 'The storefront'
      }
      api = container 'API'
    }
  }
  views {
    view index {
      title 'Landscape'
      include *
    }
    dynamic view dsl_checkout {
      title 'DSL checkout'
      customer -> shop.web
    }
  }
`

const otherFlow = `
---
id: other_flow
---
# Other flow

## [[customer]] -> [[shop.web]]
`

const workspace = 'file:///test/workspace/src'
const mdUri = `${workspace}/flows/checkout.c4.md`

async function setup(textWithCursor: string) {
  const offset = textWithCursor.indexOf('|')
  const text = offset >= 0 ? textWithCursor.slice(0, offset) + textWithCursor.slice(offset + 1) : textWithCursor
  const t = createTestServices()
  await t.validate(model)
  const markdownViews = t.services.likec4.MarkdownViews
  markdownViews.upsert(`${workspace}/flows/other.c4.md`, stripIndent(otherFlow).trimStart())
  markdownViews.upsert(mdUri, text)
  const position = TextDocument.create(mdUri, 'markdown', 0, text).positionAt(Math.max(offset, 0))
  const params = { textDocument: { uri: mdUri }, position }
  return {
    t,
    text,
    async complete() {
      const list = await new MarkdownViewCompletionProvider(t.services).getCompletion(params)
      return list
    },
    async labels() {
      const list = await new MarkdownViewCompletionProvider(t.services).getCompletion(params)
      return list?.items.map(i => i.label) ?? null
    },
    definition() {
      return new MarkdownViewDefinitionProvider(t.services).getDefinition(params)
    },
    hover() {
      return new MarkdownViewHoverProvider(t.services).getHover(params)
    },
    [Symbol.asyncDispose]: t[Symbol.asyncDispose],
  }
}

function edit(item: CompletionItem | undefined): InsertReplaceEdit {
  return item!.textEdit as InsertReplaceEdit
}

function find(list: CompletionList | null, label: string): CompletionItem | undefined {
  return list?.items.find(i => i.label === label)
}

describe('Markdown views LSP', () => {
  describe('completion', () => {
    it('elements after [[', async ({ expect }) => {
      await using s = await setup('# Checkout\n\n## [[shop|')
      const list = await s.complete()
      expect(list?.isIncomplete).toBe(true)
      expect(list?.items.map(i => i.label)).toEqual(['shop', 'shop.web', 'shop.api'])
      const web = find(list, 'shop.web')
      expect(web?.detail).toBe('Web (container)')
      expect(edit(web)).toEqual({
        newText: 'shop.web]]',
        insert: { start: { line: 2, character: 5 }, end: { line: 2, character: 9 } },
        replace: { start: { line: 2, character: 5 }, end: { line: 2, character: 9 } },
      })
    })

    it('substring matches and view namespace', async ({ expect }) => {
      await using s = await setup('# Checkout\n\nNotes [[|')
      const labels = await s.labels()
      expect(labels).toContain('customer')
      expect(labels).toContain('view:')
      await using s2 = await setup('Notes [[ap|]]')
      const list = await s2.complete()
      expect(list?.items.map(i => i.label)).toEqual(['shop.api'])
      // closing brackets are already there
      expect(edit(list?.items[0]).newText).toBe('shop.api')
    })

    it('views after [[view:', async ({ expect }) => {
      await using s = await setup('Notes [[view:|')
      const list = await s.complete()
      expect(list?.items.map(i => i.label).sort()).toEqual(['checkout', 'dsl_checkout', 'index', 'other_flow'])
      expect(find(list, 'index')?.detail).toBe('Landscape (view)')
      expect(find(list, 'other_flow')?.detail).toBe('Other flow (dynamic view)')
    })

    it('view frontmatter keys and values', async ({ expect }) => {
      await using s = await setup('---\nid: checkout\n|\n---\n# Checkout\n')
      expect(await s.labels()).toEqual(['variant', 'tags', 'order', 'links', 'routing'])
      expect(edit(find(await s.complete(), 'variant')).newText).toBe('variant: ')

      await using s2 = await setup('---\nvariant:|\n---\n')
      const list = await s2.complete()
      expect(list?.items.map(i => i.label)).toEqual(['diagram', 'sequence'])
      expect(edit(list?.items[0]).newText).toBe(' diagram')

      await using s3 = await setup('---\nrouting: |\n---\n')
      expect(await s3.labels()).toEqual(['spline', 'ortho'])
    })

    it('step props keys', async ({ expect }) => {
      await using s = await setup('# C\n\n## [[customer]] -> [[shop.web]]\n```yaml\ntitle: x\n|\n```\n')
      expect(await s.labels()).toEqual([
        'technology',
        'description',
        'kind',
        'color',
        'line',
        'head',
        'tail',
        'navigateTo',
      ])
    })

    it('step props values', async ({ expect }) => {
      const step = '# C\n\n## [[customer]] -> [[shop.web]]\n```yaml\n'
      await using line = await setup(step + 'line: |\n```')
      expect(await line.labels()).toEqual(['solid', 'dashed', 'dotted'])

      await using head = await setup(step + 'head: |\n```')
      expect(await head.labels()).toContain('odiamond')

      await using kind = await setup(step + 'kind: |\n```')
      expect(await kind.labels()).toEqual(['async', 'sync'])

      await using color = await setup(step + 'color: |\n```')
      const colors = await color.labels()
      expect(colors).toContain('primary')
      expect(colors).toContain('brand')

      // dynamic views only, not the view itself
      await using nav = await setup(step + 'navigateTo: |\n```')
      expect((await nav.labels())?.sort()).toEqual(['dsl_checkout', 'other_flow'])

      await using title = await setup(step + 'title: |\n```')
      expect(await title.complete()).toBeNull()
    })

    it('structural frontmatter keys', async ({ expect }) => {
      const head = '# C\n\n## [[customer]] -> [[shop.web]]\n\n'
      await using top = await setup(head + '---\n|')
      expect(await top.labels()).toEqual(['par', 'parallel', 'opt', 'loop', 'break', 'alt', 'try'])

      await using inAlt = await setup(head + '---\nalt: x\n---\n## [[customer]] -> [[shop.web]]\n---\n|\n---')
      expect(await inAlt.labels()).toEqual([
        'when',
        'if',
        'else',
        'end',
        'par',
        'parallel',
        'opt',
        'loop',
        'break',
        'alt',
        'try',
      ])

      await using inPar = await setup(head + '---\npar:\n|\n---')
      expect(await inPar.labels()).toEqual(['end', 'opt', 'loop', 'break', 'alt', 'try'])

      await using inTry = await setup(head + '---\ntry:\n|\n---')
      expect((await inTry.labels())?.slice(0, 3)).toEqual(['catch', 'finally', 'end'])
    })

    it('end values: open blocks, innermost first', async ({ expect }) => {
      const text = [
        '# C',
        '---',
        'loop: x',
        '---',
        '## [[customer]] -> [[shop.web]]',
        '---',
        'alt: y',
        'when: z',
        '---',
        '## [[customer]] -> [[shop.web]]',
        '---',
        'end: |',
        '---',
      ].join('\n')
      await using s = await setup(text)
      expect(await s.labels()).toEqual(['alt', 'loop'])
    })

    it('nothing in prose', async ({ expect }) => {
      await using s = await setup('# C\n\nSome te|xt')
      expect(await s.complete()).toBeNull()
    })
  })

  describe('definition', () => {
    const doc = stripIndent(`
      # Checkout

      ## [[customer]] -> [[shop.web]]
      \`\`\`yaml
      navigateTo: other_flow
      \`\`\`

      See [[view:dsl_checkout]] and [[view:other_flow]]
    `).trimStart()

    const cursor = (search: string, shift = 1) => {
      const i = doc.indexOf(search) + shift
      return doc.slice(0, i) + '|' + doc.slice(i)
    }

    it('element ref goes to the DSL element', async ({ expect }) => {
      await using s = await setup(cursor('shop.web', 2))
      const links = s.definition()
      expect(links).toHaveLength(1)
      expect(links![0]).toMatchObject({
        targetUri: 'file:///test/workspace/src/1.c4',
        originSelectionRange: { start: { line: 2, character: 21 }, end: { line: 2, character: 29 } },
      })
      // The target is the name of `web`
      const dsl = s.t.services.shared.workspace.LangiumDocuments.all.toArray()
        .find(d => d.uri.toString() === links![0]!.targetUri)!
      expect(dsl.textDocument.getText(links![0]!.targetSelectionRange)).toBe('web')
    })

    it('view ref goes to the DSL view', async ({ expect }) => {
      await using s = await setup(cursor('dsl_checkout'))
      const links = s.definition()
      expect(links).toHaveLength(1)
      expect(links![0]!.targetUri).toBe('file:///test/workspace/src/1.c4')
    })

    it('view ref and navigateTo go to the Markdown view', async ({ expect }) => {
      for (const at of [cursor('other_flow'), cursor('view:other_flow', 6)]) {
        await using s = await setup(at)
        const links = s.definition()
        expect(links).toHaveLength(1)
        expect(links![0]).toMatchObject({
          targetUri: `${workspace}/flows/other.c4.md`,
          // `id:` value in the frontmatter
          targetSelectionRange: { start: { line: 1, character: 4 }, end: { line: 1, character: 14 } },
        })
      }
    })

    it('nothing outside refs', async ({ expect }) => {
      await using s = await setup(cursor('Checkout'))
      expect(s.definition()).toBeNull()
    })
  })

  describe('hover', () => {
    it('element', async ({ expect }) => {
      await using s = await setup('# Checkout\n\n## [[customer]] -> [[shop.w|eb]]\n')
      const hover = await s.hover()
      expect(hover?.contents).toEqual({
        kind: 'markdown',
        value: [
          '<sup>`shop.web`</sup>  ',
          '### Web  ',
          'element kind `container` · technology: React',
          '',
          'The storefront',
        ].join('\n'),
      })
      expect(hover?.range).toEqual({ start: { line: 2, character: 19 }, end: { line: 2, character: 31 } })
    })

    it('view', async ({ expect }) => {
      await using s = await setup('# Checkout\n\nSee [[view:in|dex]]\n')
      const hover = await s.hover()
      expect(hover?.contents).toEqual({
        kind: 'markdown',
        value: '<sup>`index`</sup>  \n### Landscape  \nelement view',
      })
    })

    it('unknown element', async ({ expect }) => {
      await using s = await setup('# Checkout\n\nSee [[shop.unkn|own]]\n')
      expect(await s.hover()).toBeNull()
    })
  })
})
