import type { LangiumDocument } from 'langium'
import type { MarkdownViewSource } from './LikeC4MarkdownViews'
import { type DiagramView, type LayoutedView, type ViewChange, type ViewId, Fqn, invariant } from '@likec4/core'
import stripIndent from 'strip-indent'
import { describe, it, vi } from 'vitest'
import { DiagnosticSeverity } from 'vscode-languageserver-types'
import { reportLayoutDrift } from '../Rpc'
import { createTestServices, mockMethod } from '../test'

// Markdown views are read-only for the language server:
// they are located in the Markdown file, never changed, and can be linked from DSL

const model = `
  specification {
    element actor
    element system
    element container
  }
  model {
    customer = actor
    shop = system {
      web = container
      api = container
    }
    customer -> shop.web 'opens'
    shop.web -> shop.api 'calls'
  }
  views {
    view index {
      include *
    }
  }
`

const checkout = `
  # Checkout flow

  The customer checks out.

  ## [[customer]] -> [[shop.web]]: Opens cart

  ## [[shop.web]] -> [[shop.api]]: Places order
`

const checkoutUri = 'file:///test/workspace/src/flows/checkout.c4.md'

async function testServices(dsl = model) {
  const t = createTestServices()
  const document = await t.addDocument(dsl, 'model.c4')
  const markdownViews = t.services.likec4.MarkdownViews
  const source = markdownViews.upsert(checkoutUri, stripIndent(checkout))
  await t.validateAll()
  await markdownViews.validate()
  return {
    ...t,
    document,
    markdownViews,
    source,
    // Pending validation of Markdown views would outlive the test
    [Symbol.asyncDispose]: async () => {
      await markdownViews.validate()
      await t[Symbol.asyncDispose]()
    },
    /**
     * Text of the Markdown document at the range
     */
    textAt(range: { start: { line: number; character: number }; end: { line: number; character: number } }) {
      return source.textDocument.getText(range)
    },
  }
}

function lineOf(source: MarkdownViewSource, needle: string): number {
  const offset = source.text.indexOf(needle)
  return source.textDocument.positionAt(offset).line
}

describe('Markdown views are read-only', () => {
  describe('locate', () => {
    it('locates the view in the Markdown file', async ({ expect }) => {
      await using t = await testServices()
      const locator = t.services.likec4.ModelLocator

      const location = locator.locateView('checkout' as ViewId)
      expect(location).not.toBeNull()
      expect(location!.uri).toBe(checkoutUri)
      // View id comes from the file name: located at the H1
      expect(t.textAt(location!.range)).toBe('# Checkout flow')

      expect(locator.locateMarkdownView('checkout' as ViewId)).toBe(t.source)
      // DSL view
      expect(locator.locateMarkdownView('index' as ViewId)).toBeNull()
      expect(locator.locateView('index' as ViewId)?.uri).toBe(t.document.uri.toString())
      // Not found
      expect(locator.locateView('unknown' as ViewId)).toBeNull()
    })

    it('locates the step heading', async ({ expect }) => {
      await using t = await testServices()
      const locator = t.services.likec4.ModelLocator
      const computed = await t.buildLikeC4Model()
      const edges = computed.view('checkout').$view.edges
      expect(edges).toHaveLength(2)

      const second = edges[1]?.astPath
      invariant(second, 'step astPath')
      const location = locator.locateDynamicViewStep({ view: 'checkout' as ViewId, astPath: second })
      expect(location).not.toBeNull()
      expect(location!.uri).toBe(checkoutUri)
      expect(location!.range.start.line).toBe(lineOf(t.source, '## [[shop.web]]'))
      expect(t.textAt(location!.range)).toBe('## [[shop.web]] -> [[shop.api]]: Places order')

      // Also through the language services (used by the vite plugin)
      expect(
        t.services.likec4.LanguageServices.locate({ view: 'checkout' as ViewId, astPath: second }),
      ).toEqual(location)

      // Unknown step
      expect(locator.locateDynamicViewStep({ view: 'checkout' as ViewId, astPath: '/nope' })).toBeNull()
    })

    it('DSL view wins on id conflict', async ({ expect }) => {
      await using t = await testServices(
        model.replace('view index {', 'dynamic view checkout {\n      customer -> shop.web\n    }\n    view index {'),
      )
      const locator = t.services.likec4.ModelLocator
      expect(locator.locateMarkdownView('checkout' as ViewId)).toBeNull()
      expect(locator.locateView('checkout' as ViewId)?.uri).toBe(t.document.uri.toString())
    })
  })

  it('reports layout drift at the Markdown view', async ({ expect }) => {
    await using t = await testServices()
    const { diagram } = (await t.services.likec4.Views.layoutView({ viewId: 'checkout' as ViewId }))!
    const drifted: DiagramView = { ...diagram, hasLayoutDrift: true }
    const missing: DiagramView = { ...drifted, id: 'missing' as ViewId }

    const result = reportLayoutDrift(t.services.likec4.ModelLocator, [drifted, missing, diagram])
    expect(result).toEqual([
      {
        uri: checkoutUri,
        viewId: 'checkout',
        severity: DiagnosticSeverity.Warning,
        message: `Layout drift detected for view 'checkout'`,
        range: t.services.likec4.ModelLocator.locateView('checkout' as ViewId)!.range,
      },
    ])
  })

  describe('writeback', () => {
    it('rejects changes of the sources', async ({ expect }) => {
      await using t = await testServices()
      const changes = t.services.likec4.ModelChanges
      const before = t.source.text

      const rejected: ViewChange[] = [
        { op: 'change-property', title: 'New title' },
        { op: 'change-autolayout', layout: { direction: 'LR' } },
        { op: 'change-routing', routing: 'ortho' },
        { op: 'change-element-style', targets: [Fqn('customer')], style: { color: 'red' } },
      ]
      for (const change of rejected) {
        const result = await changes.applyChange({ viewId: 'checkout' as ViewId, change })
        expect(result, change.op).toEqual({
          success: false,
          error: expect.stringContaining('not supported for Markdown views'),
        })
      }
      expect(t.markdownViews.get(checkoutUri)?.text).toBe(before)
    })

    it('saves and resets manual layout snapshots', async ({ expect }) => {
      await using t = await testServices()
      const manualLayouts = t.services.shared.workspace.ManualLayouts
      const location = {
        uri: 'file:///test/workspace/src/.likec4/checkout.likec4.snap',
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 0 },
        },
      }
      const write = mockMethod(manualLayouts, 'write', async () => location)
      const remove = mockMethod(manualLayouts, 'remove', async () => location)

      const { diagram } = (await t.services.likec4.Views.layoutView({ viewId: 'checkout' as ViewId }))!
      const layout: LayoutedView = { ...diagram, _layout: 'manual' }

      const saved = await t.services.likec4.ModelChanges.applyChange({
        viewId: 'checkout' as ViewId,
        change: { op: 'save-view-snapshot', layout },
      })
      expect(saved).toEqual({ success: true, location })
      expect(write).toHaveBeenCalledOnce()
      expect(write.mock.calls[0]![1]).toHaveProperty('id', 'checkout')

      const reset = await t.services.likec4.ModelChanges.applyChange({
        viewId: 'checkout' as ViewId,
        change: { op: 'reset-manual-layout' },
      })
      expect(reset).toEqual({ success: true, location })
      expect(remove).toHaveBeenCalledOnce()
      expect(remove.mock.calls[0]![1]).toBe('checkout')
    })

    it('reports references from Markdown views in the removal impact', async ({ expect }) => {
      await using t = await testServices()
      const report = await t.services.likec4.RemovalImpact.analyze(['shop.api'])
      const markdown = report?.references.filter(r => r.location.uri === checkoutUri)
      expect(markdown).toEqual([
        expect.objectContaining({
          kind: 'other',
          resolution: 'manual',
          text: '## [[shop.web]] -> [[shop.api]]: Places order',
        }),
      ])
      expect(t.textAt(markdown![0]!.location.range)).toBe('[[shop.api]]')
    })
  })

  describe('links from DSL', () => {
    const withLink = model.replace(
      `customer = actor`,
      `customer = actor {
      description '''
        See [[view:checkout]] and [[view:nope]]
      '''
    }`,
    )

    function warnings(document: LangiumDocument) {
      return (document.diagnostics ?? [])
        .filter(d => d.severity === DiagnosticSeverity.Warning)
        .map(d => d.message)
    }

    it('[[view:id]] resolves to Markdown views', async ({ expect }) => {
      await using t = await testServices(withLink)
      expect(warnings(t.document)).toEqual([`View 'nope' not found`])
    })

    it('[[view:id]] is validated again when Markdown views change', async ({ expect }) => {
      await using t = await testServices(withLink)
      t.markdownViews.upsert(
        'file:///test/workspace/src/flows/nope.c4.md',
        '# Nope\n\n## [[customer]] -> [[shop.web]]\n',
      )
      await vi.waitFor(() => {
        const document = t.services.shared.workspace.LangiumDocuments.getDocument(t.document.uri)!
        expect(warnings(document)).toEqual([])
      })
      t.markdownViews.remove([checkoutUri])
      await vi.waitFor(() => {
        const document = t.services.shared.workspace.LangiumDocuments.getDocument(t.document.uri)!
        expect(warnings(document)).toEqual([`View 'checkout' not found`])
      })
    })

    it('completes Markdown views after [[view:', async ({ expect }) => {
      const text = withLink.replace('[[view:checkout]]', '[[view:che')
      await using t = await testServices(text)
      const source = t.document.textDocument.getText()
      const offset = source.indexOf('[[view:che') + '[[view:che'.length
      const completion = await t.services.lsp.CompletionProvider!.getCompletion(t.document, {
        textDocument: { uri: t.document.uri.toString() },
        position: t.document.textDocument.positionAt(offset),
      })
      expect(completion?.items.map(i => [i.label, i.detail, i.textEdit?.newText])).toEqual([
        ['checkout', 'Checkout flow (dynamic view (markdown))', 'checkout]]'],
      ])
    })

    it('goes to the Markdown view definition', async ({ expect }) => {
      await using t = await testServices(withLink)
      const source = t.document.textDocument.getText()
      const offset = source.indexOf('[[view:checkout]]') + '[[view:'.length + 1
      const links = await t.services.lsp.DefinitionProvider!.getDefinition(t.document, {
        textDocument: { uri: t.document.uri.toString() },
        position: t.document.textDocument.positionAt(offset),
      })
      expect(links).toHaveLength(1)
      const [link] = links!
      expect(link!.targetUri).toBe(checkoutUri)
      expect(t.textAt(link!.targetSelectionRange)).toBe('# Checkout flow')
      expect(t.document.textDocument.getText(link!.originSelectionRange!)).toBe('checkout')
    })
  })
})
