import type { ProjectId } from '@likec4/core'
import type { MarkdownViewDiagnostic, MarkdownViewDocument, MarkdownViewResolver } from '../markdown-views'
import type { LikeC4MarkdownViews } from './LikeC4MarkdownViews'
import { _type, Fqn, ViewId } from '@likec4/core/types'
import { TextDocument } from 'langium'
import stripIndent from 'strip-indent'
import { describe, it, vi } from 'vitest'
import { FileChangeType } from 'vscode-languageserver'
import { DiagnosticSeverity } from 'vscode-languageserver-types'
import { URI } from 'vscode-uri'
import { WithFileSystem } from '../filesystem/LikeC4FileSystem'
import { isLikeC4Source } from '../filesystem/utils'
import { createMultiProjectTestServices, createTestServices, mockMethod } from '../test'

// The parser is developed separately: replaced by a minimal fixture parser,
// that produces a fixed structure (steps from `## [[a]] -> [[b]]: title` headings).
// `vi.mock` of the module does not work here: tests share modules (`isolate: false`),
// so the methods of the service (that call the module) are mocked instead
function fixtureParse(text: string, uri: string): MarkdownViewDocument {
  const name = uri.split('/').pop()!.replace(/\.c4\.md$/, '')
  const h1 = /^# (.+)$/m.exec(text)
  const steps = [...text.matchAll(/^## \[\[(.+?)\]\] -> \[\[(.+?)\]\](?:: (.*))?$/gm)].map((m, i) => ({
    source: Fqn(m[1]!),
    target: Fqn(m[2]!),
    title: m[3] ?? null,
    astPath: `/steps@${i}`,
  }))
  const refs = [...text.matchAll(/\[\[([^\]|]+)\]\]/g)].map(m => ({
    kind: 'element' as const,
    target: m[1]!,
    range: { start: m.index + 2, end: m.index + 2 + m[1]!.length },
    fullRange: { start: m.index, end: m.index + m[0].length },
    context: 'prose' as const,
  }))
  const todo = text.indexOf('TODO')
  return {
    uri,
    view: {
      [_type]: 'dynamic',
      id: ViewId(name),
      title: h1?.[1] ?? null,
      description: null,
      tags: null,
      links: null,
      steps,
      rules: [],
      variant: undefined,
    },
    idRange: h1 ? { start: h1.index, end: h1.index + h1[0].length } : { start: 0, end: 0 },
    diagnostics: todo >= 0
      ? [{ range: { start: todo, end: todo + 4 }, severity: 'warning', message: 'TODO found', code: 'todo' }]
      : [],
    refs,
    steps: [],
  }
}

function fixtureValidate(doc: MarkdownViewDocument, resolver: MarkdownViewResolver): MarkdownViewDiagnostic[] {
  return [
    ...doc.refs
      .filter(ref => ref.kind === 'element' && !resolver.hasElement(ref.target))
      .map(ref => ({
        range: ref.range,
        severity: 'error' as const,
        message: `Unknown element: ${ref.target}`,
        code: 'unresolved-ref',
      })),
    ...(doc.view && resolver.viewType(doc.view.id) !== null
      ? [{ range: doc.idRange, severity: 'error' as const, message: `Duplicate view id: ${doc.view.id}` }]
      : []),
  ]
}

function mockParser(markdownViews: LikeC4MarkdownViews) {
  mockMethod(markdownViews, 'parse', fixtureParse)
  mockMethod(markdownViews, 'validateDocument', fixtureValidate)
}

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
    dynamic view dsl_checkout {
      customer -> shop.web
      shop.web -> shop.api
    }
  }
`

const checkout = `
# Checkout flow

## [[customer]] -> [[shop.web]]: Opens cart

## [[shop.web]] -> [[shop.api]]: Places order

TODO: see [[shop.unknown]]
`

const root = URI.parse('file:///test/workspace')
const at = (path: string) => URI.parse(`${root.toString()}/${path}`)

/**
 * Workspace with an in-memory file system
 */
async function testWorkspace(files: Record<string, string>) {
  const fsFiles = new Map(Object.entries(files).map(([path, content]) => [at(path).toString(), stripIndent(content)]))
  const t = createTestServices({
    workspace: root.toString(),
    context: WithFileSystem(),
  })
  const fs = t.services.shared.workspace.FileSystemProvider
  mockMethod(fs, 'readDirectory').mockImplementation(async (folder) => {
    const prefix = folder.toString() + '/'
    return [...fsFiles.keys()]
      .filter(uri => uri.startsWith(prefix) && isLikeC4Source(uri))
      .map(uri => ({ isFile: true, isDirectory: false, uri: URI.parse(uri) }))
  })
  mockMethod(fs, 'readFile').mockImplementation(async uri => {
    const content = fsFiles.get(uri.toString())
    if (content === undefined) {
      throw new Error(`File not found: ${uri.toString()}`)
    }
    return content
  })
  mockParser(t.services.likec4.MarkdownViews)
  await t.initialize()

  const services = t.services
  const markdownViews = services.likec4.MarkdownViews
  const updateHandler = services.shared.lsp.DocumentUpdateHandler

  const notified = new Set<ProjectId>()
  services.likec4.ModelBuilder.onModelParsed(projectId => notified.add(projectId))

  return {
    services,
    markdownViews,
    notified,
    async computeModel() {
      await t.validateAll()
      return await services.likec4.ModelBuilder.computeModel()
    },
    writeFile(path: string, content: string, type: FileChangeType = FileChangeType.Changed) {
      fsFiles.set(at(path).toString(), stripIndent(content))
      updateHandler.didChangeWatchedFiles({ changes: [{ uri: at(path).toString(), type }] })
    },
    deleteFile(path: string) {
      fsFiles.delete(at(path).toString())
      updateHandler.didChangeWatchedFiles({ changes: [{ uri: at(path).toString(), type: FileChangeType.Deleted }] })
    },
    [Symbol.asyncDispose]: t[Symbol.asyncDispose],
  }
}

describe('Markdown views (*.c4.md)', () => {
  it('are discovered in the workspace and merged into the model', async ({ expect }) => {
    await using t = await testWorkspace({
      'src/model.c4': model,
      'src/flows/checkout.c4.md': checkout,
    })
    const uri = at('src/flows/checkout.c4.md')

    // Not a Langium document
    expect(t.services.shared.workspace.LangiumDocuments.hasDocument(uri)).toBe(false)
    expect(t.markdownViews.has(uri)).toBe(true)

    const likec4model = await t.computeModel()
    const view = likec4model.view('checkout').$view
    expect(view).toMatchObject({
      [_type]: 'dynamic',
      id: 'checkout',
      title: 'Checkout flow',
      sourcePath: 'src/flows/checkout.c4.md',
    })
    const parsed = await t.services.likec4.ModelBuilder.parseModel()
    expect(parsed?.$data.views['checkout' as never]).toHaveProperty('docUri', uri.toString())
    expect(view.nodes.map(n => n.id)).toEqual(['customer', 'shop.web', 'shop.api'])
    expect(view.edges.map(e => e.label)).toEqual(['Opens cart', 'Places order'])

    // DSL view is still there
    expect(likec4model.view('dsl_checkout').$view.edges).toHaveLength(2)
  })

  it('publishes syntax and semantic diagnostics with positions', async ({ expect }) => {
    await using t = await testWorkspace({
      'src/model.c4': model,
      'src/flows/checkout.c4.md': checkout,
    })
    const uri = at('src/flows/checkout.c4.md')
    await t.computeModel()
    await t.markdownViews.validate()

    const diagnostics = t.markdownViews.diagnostics(uri)
    const text = TextDocument.create(uri.toString(), 'markdown', 0, stripIndent(checkout))
    const lines = text.getText().split('\n')
    const todoLine = lines.findIndex(l => l.startsWith('TODO'))
    expect(diagnostics).toEqual([
      {
        severity: DiagnosticSeverity.Warning,
        message: 'TODO found',
        code: 'todo',
        source: 'likec4',
        range: {
          start: { line: todoLine, character: 0 },
          end: { line: todoLine, character: 4 },
        },
      },
      {
        severity: DiagnosticSeverity.Error,
        message: 'Unknown element: shop.unknown',
        code: 'unresolved-ref',
        source: 'likec4',
        range: {
          start: { line: todoLine, character: 'TODO: see [['.length },
          end: { line: todoLine, character: 'TODO: see [[shop.unknown'.length },
        },
      },
    ])

    // Diagnostics are updated when the model changes
    t.writeFile(
      'src/model.c4',
      model.replace('api = container', 'api = container\n      unknown = container'),
    )
    await vi.waitFor(async () => {
      await t.markdownViews.validate()
      if (t.markdownViews.diagnostics(uri).length !== 1) {
        throw new Error('diagnostics are not updated')
      }
    })
    expect(t.markdownViews.diagnostics(uri)[0]).toHaveProperty('message', 'TODO found')

    // Cleared when the file is deleted
    t.deleteFile('src/flows/checkout.c4.md')
    expect(t.markdownViews.diagnostics(uri)).toEqual([])
  })

  it('updates the model when the file changes, and removes the view when deleted', async ({ expect }) => {
    await using t = await testWorkspace({
      'src/model.c4': model,
      'src/flows/checkout.c4.md': checkout,
    })
    const dslViewBefore = (await t.computeModel()).view('dsl_checkout').$view
    t.notified.clear()

    t.writeFile('src/flows/checkout.c4.md', checkout.replace('# Checkout flow', '# Checkout v2'))
    await vi.waitFor(async () => {
      const m = await t.services.likec4.ModelBuilder.computeModel()
      expect(m.findView('checkout')?.title).toBe('Checkout v2')
    })
    expect(t.notified.has('default' as ProjectId)).toBe(true)

    // New file
    t.writeFile(
      'src/flows/refund.c4.md',
      '# Refund\n\n## [[shop.api]] -> [[customer]]: Refunds',
      FileChangeType.Created,
    )
    await vi.waitFor(async () => {
      const m = await t.services.likec4.ModelBuilder.computeModel()
      expect(m.findView('refund')?.title).toBe('Refund')
    })

    // Deleted
    t.notified.clear()
    t.deleteFile('src/flows/checkout.c4.md')
    await vi.waitFor(() => {
      expect(t.notified.size).toBeGreaterThan(0)
    })
    const after = await t.services.likec4.ModelBuilder.computeModel()
    expect(after.findView('checkout')).toBeNull()
    expect(after.findView('refund')).not.toBeNull()

    // DSL documents are not affected
    expect(after.view('dsl_checkout').$view).toEqual(dslViewBefore)
    const dslDocs = t.services.shared.workspace.LangiumDocuments.userDocuments.toArray()
    expect(dslDocs.map(d => d.uri.path)).toEqual(['/test/workspace/src/model.c4'])
    expect(dslDocs[0]!.diagnostics).toEqual([])
  })

  it('uses the text of an open editor while open', async ({ expect }) => {
    await using t = await testWorkspace({
      'src/model.c4': model,
      'src/flows/checkout.c4.md': checkout,
    })
    await t.computeModel()
    const uri = at('src/flows/checkout.c4.md').toString()
    const textDocuments = t.services.shared.workspace.TextDocuments!
    const opened = TextDocument.create(uri, 'markdown', 1, checkout.replace('# Checkout flow', '# Unsaved'))
    textDocuments.set(opened)
    t.services.shared.lsp.DocumentUpdateHandler.didChangeContent({ document: opened })
    await vi.waitFor(async () => {
      const m = await t.services.likec4.ModelBuilder.computeModel()
      expect(m.findView('checkout')?.title).toBe('Unsaved')
    })

    // File system changes are ignored while open
    t.writeFile('src/flows/checkout.c4.md', checkout.replace('# Checkout flow', '# Saved elsewhere'))
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(t.markdownViews.get(uri)?.parsed.view?.title).toBe('Unsaved')

    // Closed: back to the file system
    textDocuments.delete(uri)
    t.services.shared.lsp.DocumentUpdateHandler.didCloseDocument({ document: opened })
    await vi.waitFor(async () => {
      const m = await t.services.likec4.ModelBuilder.computeModel()
      expect(m.findView('checkout')?.title).toBe('Saved elsewhere')
    })
  })

  it('belongs to the project that includes it', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      a: { model },
      b: { model },
    })
    const markdownViews = t.services.likec4.MarkdownViews
    mockParser(markdownViews)
    markdownViews.upsert('file:///test/workspace/src/b/flows/checkout.c4.md', stripIndent(checkout))

    const b = await t.buildLikeC4Model('b')
    expect(b.findView('checkout')).not.toBeNull()
    expect(b.view('checkout').$view.sourcePath).toBe('flows/checkout.c4.md')

    const a = await t.buildLikeC4Model('a')
    expect(a.findView('checkout')).toBeNull()
  })

  it('DSL view wins on id conflict, and the conflict is reported', async ({ expect }) => {
    await using t = await testWorkspace({
      'src/model.c4': model,
      'src/flows/dsl_checkout.c4.md': checkout,
    })
    await t.computeModel()
    const parsed = await t.services.likec4.ModelBuilder.parseModel()
    expect(parsed?.$data.views['dsl_checkout' as never]).toHaveProperty('docUri', at('src/model.c4').toString())

    await t.markdownViews.validate()
    expect(t.markdownViews.diagnostics(at('src/flows/dsl_checkout.c4.md')).map(d => d.message)).toContain(
      'Duplicate view id: dsl_checkout',
    )
  })
})
