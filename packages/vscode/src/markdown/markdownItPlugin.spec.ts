import type { LayoutedLikeC4ModelData, ProjectId } from '@likec4/core/types'
import type { ResolvedProject } from './resolveProject.ts'
import type { ProjectSnapshot, RenderDeps } from './types.ts'
import MarkdownIt from 'markdown-it'
import { describe, expect, it, vi } from 'vitest'
import { jsonForScript } from './html.ts'
import { likec4MarkdownIt, modelElementId } from './markdownItPlugin.ts'

function makeProject(id: string, folderUri: string, name = id): ResolvedProject {
  const parsed = new URL(folderUri)
  return {
    id: id as ProjectId,
    name,
    folderUri,
    scheme: parsed.protocol.slice(0, -1),
    authority: parsed.host,
    folderPath: parsed.pathname,
    docs: [`${folderUri}/model.c4`],
  }
}

function makeSnapshot(projectId: string, viewIds: string[], hash = 'h1', extraSize = 0): ProjectSnapshot {
  const views: Record<string, unknown> = {}
  for (const id of viewIds) {
    views[id] = { id, title: `${id} </script>`, padding: 'a'.repeat(extraSize) }
  }
  const data = {
    $data: '1',
    projectId,
    views,
    elements: {},
    relations: {},
  } as unknown as LayoutedLikeC4ModelData
  const modelJson = jsonForScript(data)
  return {
    hash,
    state: 'ok',
    viewIds: new Set(viewIds),
    data,
    modelJson,
    modelBytes: Buffer.byteLength(modelJson),
  }
}

function createDeps(overrides: Partial<RenderDeps> = {}): {
  deps: RenderDeps
  project: ResolvedProject
  snap: ProjectSnapshot
  recordReferences: ReturnType<typeof vi.fn>
} {
  const project = makeProject('shop', 'file:///ws/shop')
  const snap = makeSnapshot('shop', ['index', 'checkout'])
  const recordReferences = vi.fn<(docKey: string, projects: ReadonlyArray<ResolvedProject>) => void>()
  const deps: RenderDeps = {
    enabled: () => true,
    maxModelBytes: () => 5 * 1024 * 1024,
    maxHeight: () => 500,
    colorScheme: () => 'auto',
    panZoom: () => false,
    resolve: () => ({ ok: true, project }),
    snapshot: () => snap,
    recordReferences,
    ...overrides,
  }
  return { deps, project, snap, recordReferences }
}

describe('likec4MarkdownIt', () => {
  it('renders shared model once and unique view hosts for valid blocks', () => {
    const { deps, project, recordReferences } = createDeps()
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }

    const html = md.render(
      [
        '```likec4-view',
        'index',
        '```',
        '',
        '```likec4-view dynamic-variant=sequence browser=false',
        'index',
        '```',
      ].join('\n'),
      env,
    )

    const modelId = modelElementId(project)
    expect(html.match(/class="likec4-model"/g)).toHaveLength(1)
    expect(html).toContain(`id="${modelId}"`)
    expect(html).toContain(`-index-1"`)
    expect(html).toContain(`-index-2"`)
    expect(html).not.toContain('</script><script>')
    expect(html).toContain('\\u003c/script\\u003e')
    expect(recordReferences).toHaveBeenCalledWith('file:///ws/shop/README.md', [project])
  })

  it('delegates to prior fence rules and preserves non-likec4 blocks and tilde fences', () => {
    const { deps } = createDeps()
    const md = new MarkdownIt()
    const mermaidSpy = vi.fn<() => string>(() => '<div class="mermaid">ok</div>\n')
    const prev = md.renderer.rules.fence
    md.renderer.rules.fence = (tokens, idx, options, env, self) => {
      if (tokens[idx]!.info === 'mermaid') {
        return mermaidSpy()
      }
      return prev ? prev(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
    }

    likec4MarkdownIt(md, deps)

    const html = md.render(['```mermaid', 'graph TD; A-->B', '```', '', '~~~likec4-view', 'index', '~~~'].join('\n'))
    expect(mermaidSpy).toHaveBeenCalledTimes(1)
    expect(html).toContain('<div class="mermaid">ok</div>')
    expect(html).toContain('<pre><code class="language-likec4-view">')
  })

  it('falls back to original fence rule when disabled', () => {
    const { deps } = createDeps({ enabled: () => false })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const html = md.render('```likec4-view\nindex\n```\n')
    expect(html).not.toContain('class="likec4-view"')
    expect(html).toContain('<pre><code class="language-likec4-view">index\n</code></pre>')
  })

  it('emits structured error hosts for invalid block syntax, invalid id, missing view, and loading states', () => {
    const { deps } = createDeps()
    const md = likec4MarkdownIt(new MarkdownIt(), deps)

    const errHtml = md.render(
      ['```likec4-view', 'one', 'two', '```', '', '```likec4-view', '1bad', '```', '', '```likec4-view', 'nope', '```']
        .join('\n'),
    )
    expect(errHtml).toContain('likec4-error-1')
    expect(errHtml).toContain('likec4-error-2')
    expect(errHtml).toContain('Invalid view id')
    expect(errHtml).toContain('View \\"nope\\" not found')
    expect(errHtml).toContain('<div class="likec4-notice likec4-notice-error" role="alert">')
    expect(errHtml).toContain('View &quot;nope&quot; not found')

    const pendingMark = vi.fn<(docKey: string) => void>()
    const { deps: pendingDeps } = createDeps({
      resolve: () => 'pending',
      markPendingDiscovery: pendingMark,
    })
    const pendingMd = likec4MarkdownIt(new MarkdownIt(), pendingDeps)
    const pendingHtml = pendingMd.render('```likec4-view\nindex\n```\n', {
      currentDocument: { scheme: 'file', authority: '', path: '/ws/README.md' },
    })
    expect(pendingHtml).toContain('"state":"loading"')
    expect(pendingHtml).toContain(
      '<div class="likec4-notice likec4-notice-info" role="status">Loading LikeC4 model…</div>',
    )
    expect(pendingMark).toHaveBeenCalledWith('file:///ws/README.md')

    const snapPendingDeps = createDeps({ snapshot: () => undefined })
    const snapPendingMd = likec4MarkdownIt(new MarkdownIt(), snapPendingDeps.deps)
    const snapPendingHtml = snapPendingMd.render('```likec4-view\nindex\n```\n')
    expect(snapPendingHtml).toContain('"state":"loading"')
    expect(snapPendingHtml).toContain(
      '<div class="likec4-notice likec4-notice-info" role="status">Loading LikeC4 model…</div>',
    )
  })

  it('trims unreferenced views when payload exceeds maxModelBytes and avoids state leak across shared env', () => {
    const project = makeProject('shop', 'file:///ws/shop')
    const bigSnap = makeSnapshot('shop', ['index', 'unused'], 'big', 2000)
    const deps: RenderDeps = {
      enabled: () => true,
      maxModelBytes: () => 500,
      maxHeight: () => 500,
      colorScheme: () => 'auto',
      panZoom: () => false,
      resolve: () => ({ ok: true, project }),
      snapshot: () => bigSnap,
      recordReferences: vi.fn<(docKey: string, projects: ReadonlyArray<ResolvedProject>) => void>(),
    }
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const sharedEnv = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }

    const first = md.render('```likec4-view\nindex\n```\n', sharedEnv)
    expect(first).toContain('"trimmed":true')
    expect(first).not.toContain('"unused"')

    const second = md.render('```likec4-view\nindex\n```\n', sharedEnv)
    expect(second).toContain('class="likec4-model"')
    expect(second).toContain('-index-1"')
  })

  it('passes stale and trimmed data cleanly to renderHostBody', () => {
    const { deps, snap } = createDeps({
      snapshot: () => ({
        ...snap,
        state: 'stale',
        message: 'model.c4:3: syntax error',
      }),
      renderHostBody: (_s, viewId, opts, hostId, data) =>
        `<div class="notice">${data.state}:${data.message}</div><svg data-host="${hostId}" data-view="${viewId}" data-scheme="${opts.scheme}"/>`,
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const html = md.render('```likec4-view color-scheme=light\nindex\n```\n')
    expect(html).toContain('"state":"stale"')
    expect(html).toContain('stale:model.c4:3: syntax error')
    expect(html).toContain('data-scheme="light"')
  })

  it('includes a view-set digest in modelHash for :v and :t payloads', () => {
    const { deps } = createDeps()
    const md = likec4MarkdownIt(new MarkdownIt(), deps)

    const single = md.render('```likec4-view browser=false\nindex\n```\n')
    const both = md.render(
      ['```likec4-view browser=false', 'index', '```', '', '```likec4-view browser=false', 'checkout', '```'].join(
        '\n',
      ),
    )

    const singleMatch = single.match(/"hash":"(h1:v:[^"]+)"/)
    const bothMatch = both.match(/"hash":"(h1:v:[^"]+)"/)
    expect(singleMatch?.[1]).toBeDefined()
    expect(bothMatch?.[1]).toBeDefined()
    expect(singleMatch![1]).not.toBe(bothMatch![1])
    expect(both.match(/class="likec4-model"/g)).toHaveLength(1)

    const project = makeProject('shop', 'file:///ws/shop')
    const bigSnap = makeSnapshot('shop', ['index', 'checkout', 'unused'], 'big', 2000)
    const trimmedDeps: RenderDeps = {
      enabled: () => true,
      maxModelBytes: () => 500,
      maxHeight: () => 500,
      colorScheme: () => 'auto',
      panZoom: () => false,
      resolve: () => ({ ok: true, project }),
      snapshot: () => bigSnap,
      recordReferences: vi.fn<(docKey: string, projects: ReadonlyArray<ResolvedProject>) => void>(),
    }
    const trimmedMd = likec4MarkdownIt(new MarkdownIt(), trimmedDeps)
    const trimmedOne = trimmedMd.render('```likec4-view\nindex\n```\n')
    const trimmedTwo = trimmedMd.render('```likec4-view\nindex\n```\n\n```likec4-view\ncheckout\n```\n')
    const trimmedOneHash = trimmedOne.match(/"hash":"(big:t:[^"]+)"/)?.[1]
    const trimmedTwoHash = trimmedTwo.match(/"hash":"(big:t:[^"]+)"/)?.[1]
    expect(trimmedOneHash).toBeDefined()
    expect(trimmedTwoHash).toBeDefined()
    expect(trimmedOneHash).not.toBe(trimmedTwoHash)
  })

  it('skips all work when a document has no likec4-view fences or when disabled', () => {
    const resolve = vi.fn<RenderDeps['resolve']>()
    const clearDocument = vi.fn<(docKey: string) => void>()
    const beginRender = vi.fn<() => void>()
    const endRender = vi.fn<() => void>()
    const { deps, recordReferences } = createDeps({
      resolve,
      clearDocument,
      beginRender,
      endRender,
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/README.md' } }

    const plainHtml = md.render('# Hello\n\n```ts\nconst x = 1\n```\n', env)
    expect(plainHtml).toContain('<h1>Hello</h1>')
    expect(resolve).not.toHaveBeenCalled()
    expect(recordReferences).not.toHaveBeenCalled()
    expect(beginRender).not.toHaveBeenCalled()
    expect(endRender).not.toHaveBeenCalled()
    expect(clearDocument).toHaveBeenCalledWith('file:///ws/README.md')

    clearDocument.mockClear()
    const disabledDeps = createDeps({
      enabled: () => false,
      resolve,
      clearDocument,
      beginRender,
      endRender,
    })
    const disabledMd = likec4MarkdownIt(new MarkdownIt(), disabledDeps.deps)
    const disabledHtml = disabledMd.render('```likec4-view\nindex\n```\n', env)
    expect(disabledHtml).toContain('<pre><code class="language-likec4-view">')
    expect(resolve).not.toHaveBeenCalled()
    expect(clearDocument).not.toHaveBeenCalled()
    expect(beginRender).not.toHaveBeenCalled()
    expect(endRender).not.toHaveBeenCalled()
  })

  it('brackets fence renders with beginRender/endRender and catches unexpected errors visibly', () => {
    const events: string[] = []
    const onError = vi.fn<(err: unknown, docKey: string | undefined) => void>()
    const { deps } = createDeps({
      beginRender: () => events.push('begin'),
      endRender: () => events.push('end'),
      renderHostBody: () => {
        events.push('body')
        throw new Error('boom during snapshot')
      },
      onError,
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }

    const html = md.render('```likec4-view\nindex\n```\n', env)
    expect(events).toEqual(['begin', 'body', 'end'])
    expect(onError).toHaveBeenCalledTimes(1)
    expect(html).toContain('<div class="likec4-notice likec4-notice-error" role="alert">boom during snapshot</div>')
  })

  it('resets per-render docStates when markdown-it reuses cached tokens across renders', () => {
    const renderedCounts: number[] = []
    const { deps } = createDeps({
      onRendered: (_docKey, blocks) => renderedCounts.push(blocks),
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }
    const tokens = md.parse('```likec4-view\nindex\n```\n', env)

    const first = md.renderer.render(tokens, md.options, env)
    const second = md.renderer.render(tokens, md.options, env)

    expect(first).toContain('class="likec4-model"')
    expect(first).toContain('-index-1"')
    expect(second).toContain('class="likec4-model"')
    expect(second).toContain('-index-1"')
    expect(second).not.toContain('-index-2"')
    expect(renderedCounts).toEqual([1, 1])
  })

  it('keeps shared model unemitted when an earlier fence throws during body rendering', () => {
    let calls = 0
    const { deps } = createDeps({
      renderHostBody: () => {
        calls++
        if (calls === 1) {
          throw new Error('first fence boom')
        }
        return '<svg class="ok"/>'
      },
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }
    const html = md.render('```likec4-view\nindex\n```\n\n```likec4-view\ncheckout\n```\n', env)

    expect(html).toContain('first fence boom')
    expect(html.match(/class="likec4-model"/g)?.length).toBe(1)
    expect(html).toContain('<svg class="ok"/>')
  })

  it('preserves data-line and code-line on visible hosts without adding them to the hidden model element', () => {
    const { deps } = createDeps()
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    md.core.ruler.push('test_source_line', (state) => {
      for (const token of state.tokens) {
        if (token.type === 'fence' && token.map) {
          token.attrPush(['class', 'code-line'])
          token.attrSet('data-line', String(token.map[0]))
        }
      }
    })
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }
    const html = md.render('Heading\n\n```likec4-view\nindex\n```\n\n```likec4-view\ncheckout\n```\n', env)

    expect(html).toContain('<div class="likec4-model" id="likec4-model-shop-')
    expect(html).not.toMatch(/<div class="likec4-model"[^>]*data-line=/)
    expect(html).toContain('class="likec4-view code-line" id="likec4-shop-')
    expect(html).toContain('data-line="2"')
    expect(html).toContain('data-line="6"')
  })

  it('changes host data.hash when stale error message changes on the same model and staleKind', () => {
    let currentMessage = 'model.c4:3: syntax error'
    const baseSnap: ProjectSnapshot = {
      hash: 'snap1',
      state: 'stale',
      staleKind: 'last-valid',
      viewIds: new Set(['index']),
      data: {
        project: { id: 'shop', name: 'shop' },
        views: { index: { id: 'index', hash: 'vh1' } },
      } as unknown as ProjectSnapshot['data'],
    }
    const { deps } = createDeps({
      snapshot: () => ({ ...baseSnap, message: currentMessage }),
    })
    const md = likec4MarkdownIt(new MarkdownIt(), deps)
    const env = { currentDocument: { scheme: 'file', authority: '', path: '/ws/shop/README.md' } }

    const first = md.render('```likec4-view\nindex\n```\n', env)
    currentMessage = 'LikeC4 language server is not ready.'
    const second = md.render('```likec4-view\nindex\n```\n', env)

    const firstHash = first.match(/"hash":"(snap1:stale:[^"]+)"/)?.[1]
    const secondHash = second.match(/"hash":"(snap1:stale:[^"]+)"/)?.[1]
    expect(firstHash).toBeDefined()
    expect(secondHash).toBeDefined()
    expect(firstHash).not.toBe(secondHash)
    expect(second).toContain('LikeC4 language server is not ready.')
  })
})
